# System Design Interview Guide: TinyURL / URL Shortener

Ek badi aur gandi link ko chhote 7-character code me badalna (Jaise Bitly ya TinyURL). Ye padhne me aasan lagta hai par jab scale ki baat aati hai (billions of links), toh ye ek ultimate Database aur Hashing interview ban jata hai.

---

## 1. Problem Statement

### What problem are we solving?
Lambe URLs social media (Twitter limit) ya SMS me share karne me bekar lagte hain. URL shortener ek lamba link leta hai aur ek chhota (unique) alias bana kar deta hai.

### Why does this problem exist?
- Readability improve karna.
- Click tracking aur analytics (Kis desh se click aaya, etc.).

### Real-world examples
- **Bit.ly**
- **TinyURL**
- **t.co (Twitter)**

---

## 2. Requirement Gathering

**Interviewer:** "Design a URL Shortening service like TinyURL."

**Candidate:** "Write (link banane) aur Read (link kholne) ka ratio kya hoga?"
**Interviewer:** "Reads 100x zyada honge writes se."

**Candidate:** "Link kitna lamba hona chahiye?"
**Interviewer:** "Maximum 7 characters (Alphanumeric)."

**Candidate:** "Kaha tak save rakhna hai (Data retention)?"
**Interviewer:** "5 saal."

**Candidate:** "Custom links support karne hain (e.g., `bit.ly/my-name`)?"
**Interviewer:** "Haan."

---

## 3. Capacity Estimation

- **Writes (Naye Links):** 100 Million per month $\approx$ **40 RPS (Writes)**.
- **Reads (Clicks):** $100 \text{ Million} \times 100 = 10 \text{ Billion}$ per month $\approx$ **4,000 RPS (Reads)** (Peak 8k RPS).
- **Storage:** 5 saal me = $100 \text{M} \times 12 \text{ months} \times 5 \text{ years} = 6 \text{ Billion}$ URLs.
- **DB Size:** 1 URL record $\approx$ 600 bytes. Total storage = $6 \text{ Billion} \times 600 \text{ bytes} \approx$ **3.6 TB**.
- **Cache (80/20 Rule):** Roz 330 Million requests. 20% links 80% traffic generate karte hain. 330M $\times$ 20% $\times$ 600 bytes = **~33 GB RAM** (Redis).

*Why it matters?* Storage 3.6 TB hai aur traffic heavily Read-heavy hai. Isliye Relational DB (SQL) me dikkat aayegi, aur hume heavy Caching ki zarurat hogi.

---

## 4. High Level Design

```mermaid
flowchart TD
    Client --> API_Gateway[API Gateway]
    
    subgraph Write Flow (Create Link)
        API_Gateway --> WriteAPI[Write Service]
        WriteAPI <--> KGS[KGS - Key Generation Service]
        WriteAPI --> DB[(NoSQL Database)]
    end
    
    subgraph Read Flow (Redirect)
        API_Gateway --> ReadAPI[Read Service]
        ReadAPI <--> Cache[(Redis Cache)]
        Cache -.-> |Miss| DB
        ReadAPI -.-> |Analytics| Kafka[Kafka Queue]
    end
```

### Component Breakdown:
1. **Write Service:** KGS se ek unique key mangta hai aur DB me save karta hai.
2. **Read Service:** Key dekhta hai, Redis me dhundta hai, aur HTTP 302 bhejta hai.
3. **KGS (Key Generation Service):** Ye offline unique keys banata hai taaki collision (takkar) na ho.

---

## 5. Request Flow

```mermaid
sequenceDiagram
    participant User
    participant ReadService
    participant Redis
    participant DynamoDB

    User->>ReadService: GET bit.ly/aB3x9Zk
    ReadService->>Redis: Check 'aB3x9Zk'
    
    alt Cache Hit
        Redis-->>ReadService: Return long URL
    else Cache Miss
        ReadService->>DynamoDB: Fetch 'aB3x9Zk'
        DynamoDB-->>ReadService: Return long URL
        ReadService->>Redis: Update Cache
    end
    
    ReadService-->>User: HTTP 302 Redirect (Location: long URL)
```

---

## 6. Data Model

Hum **NoSQL (DynamoDB / Cassandra)** use karenge. Yahan tables ko join karne ki zarurat nahi hai, just ek simple key-value type query hai.

**Table: `UrlMapping`**
| Partition Key | Type | Example |
| :--- | :--- | :--- |
| `short_code` (PK) | String | `aB3x9Zk` |
| `long_url` | String | `https://amazon.com/product/1234` |
| `user_id` | String | `U9912` |
| `created_at` | Timestamp | `1690000000` |
| `expires_at` (TTL) | Timestamp | `1840000000` |

*Tradeoff:* NoSQL me scaling (sharding by `short_code`) automatically ho jati hai aur latency <5ms hoti hai. SQL use karte toh 3.6 TB data ko shard karna manually bohot mushkil hota.

---

## 7. API Design

`POST /api/v1/shorten`
**Request Body:** `{"long_url": "https://xyz.com", "custom_alias": "my-name"}`
**Response (201):** `{"short_url": "tiny.url/aB3x9Zk"}`

`GET /{short_code}`
**Response:** `HTTP 302 Found` with Header `Location: https://xyz.com`

---

## 8. Deep Dive (Algorithms)

Sabse bada problem: **7 character ki unique string kaise banayein?**
$62^7 \approx 3.5 \text{ Trillion}$ combinations hain (a-z, A-Z, 0-9).

### Option 1: MD5 Hash at Runtime
User lamba link dega. Hum usko MD5 (Hash) karenge aur shuru ke 7 character le lenge.
- **Cons (Why Not?):** Hash karne par 2 alag links ka same 7-character prefix aa sakta hai (Collision). Phir hume DB check karke retry karna padega. Ye bohot slow hai.

### Option 2: Base62 Conversion (Counter)
Ek Global Counter chalao (1, 2, 3...). Number 1000 ko Base62 me badlo -> `gA`.
- **Cons (Why Not?):** Distributed system me ek Global Counter (Single point) ko scale karna mushkil hai (ZooKeeper lagana padega). Aur link guessable hote hain (e.g. `gA` ke baad `gB` aayega).

### Option 3: Key Generation Service (KGS) - The Winner 🏆
KGS ek alag background service hai. Ye pehle se hi karodo unique random strings banata hai aur 2 tables me rakhta hai: `Unused_Keys` aur `Used_Keys`.

```mermaid
flowchart LR
    KGS_Engine[KGS Workers] --> |Generate Strings| DB_Unused[(Unused Keys DB)]
    WriteService[Write API] --> |Fetch 1 Key| DB_Unused
    WriteService --> |Move to Used| DB_Used[(Used Keys DB)]
```
- **Pros:** Run-time par koi math/hashing nahi. Koi collision ka dar nahi. Speed is lightning fast.
- **Cons:** Extra database aur KGS servers maintain karne padenge.

---

## 9. Design Decisions

- **Why HTTP 302 instead of 301?** 
  - `301 (Permanent)` browser ko batata hai ki agli baar seedha website pe jao. Hum tracking/analytics nahi kar payenge.
  - `302 (Temporary)` browser ko bolta hai humesha pehle humse aake pucho. Isse hum har click track kar sakte hain.
- **Why Redis?** 80/20 rule. Bohot saare links koi nahi kholta, sirf kuch viral links (e.g. celebrity tweets) baar-baar khulte hain. Redis is perfect for hot links.
- **Why KGS over Base62?** KGS strings ko random aur un-guessable rakhta hai. (Security by obscurity).

---

## 10. Alternatives Comparison

| Feature | Base62 Counter | MD5 Hashing | KGS (Pre-generation) |
| :--- | :--- | :--- | :--- |
| **Speed** | Fast | Slow (Retries needed) | Fastest |
| **Collisions** | None | High chance | None |
| **Security** | Guessable (Sequential) | Un-guessable | Un-guessable |

---

## 11. Scaling Journey

1. **Start (Single DB):** MySQL me Auto-Increment ID ko Base62 karke chala liya.
2. **Growth (10M links):** MySQL read-heavy traffic handle nahi kar pa raha. Redis cache lagaya.
3. **High Scale (1B+ links):** MySQL bhar gaya. Migrated to NoSQL (DynamoDB) aur collision rokne ke liye KGS lagaya.
4. **Analytics (Current):** Clicks badh gaye, redirection slow hone lagi. Analytics ko synchronous DB likhne ke bajaye Kafka message queue me asynchronous kar diya.

---

## 12. Failure Analysis

| Problem | Detection | Recovery | Tradeoff |
| :--- | :--- | :--- | :--- |
| **KGS Database Dies** | API timeouts on new links | KGS Server hamesha apni memory me 10,000 keys preload karke rakhta hai. | Memory me keys hain toh link bante rahenge. Agar KGS server bhi mar gaya toh wo 10,000 keys waste (leak) ho jayenge (It's fine!). |
| **Viral Link (Hot Key)** | Redis/DB node hits 100% CPU | Add API Gateway L1 local caching. | Cache invalidation is hard. |
| **Malicious DB Full** | Storage spikes suddenly | Put strict Rate Limits on IP/Users creating links. | Genuine heavy users might be throttled. |

---

## 13. Security

- **Spam/Malware Links:** Buri websites ko chota kar ke log spam karte hain. Background worker Google Safe Browsing API use karke bad links ko disable kar dega.
- **Private Links:** Links sequential nahi hone chahiye warna koi bhi loop lagakar private links scrape kar lega (Isliye KGS random keys deta hai).

---

## 14. Monitoring

- **Redirection Latency:** 99th percentile (p99) latency < 50ms honi chahiye.
- **Cache Hit Ratio:** Agar Redis Hit Ratio < 80% hai, toh Redis ka eviction policy (LRU) aur RAM check karna padega.

---

## 15. Production Optimizations

- **KGS Pre-loading:** KGS har baar DB nahi jata ek nayi key lene. Ek server ek sath 10,000 keys utha kar RAM me rakh leta hai. Run-time pe bas RAM se key di jati hai.
- **NoSQL TTL:** 5 saal baad purane links ko delete karne ke liye cron-job likhna bohot slow aur expensive hai. DynamoDB me in-built `TTL` feature set kar dete hain, AWS khud delete kar deta hai.
- **Kafka for Analytics:** Click aate hi turant HTTP 302 bhej do, DB mat update karo. Sirf click ka event Kafka me push kardo. Background service Kafka se uthakar "Click Count" DB me update karti rahegi (Asynchronous).

---

## 16. Interview Follow-up Questions (30 Q&A)

**Q1: Why DynamoDB and not MySQL?**
> We have 3.6TB of data with massive reads. We don't need complex JOINs. DynamoDB (NoSQL) gives single-digit millisecond latency at any scale and shards data automatically.

**Q2: What happens if a KGS server crashes with 10,000 pre-loaded keys in memory?**
> Those 10,000 keys are lost forever. But since we have 3.5 Trillion possible combinations, losing a few thousand keys is totally acceptable. We prefer speed over saving keys.

**Q3: How do you handle custom aliases? (e.g. `tiny.url/alex`)**
> The user sends the custom string. We check the DB. If it exists, return error. If not, save it. (No KGS needed for custom strings).

**Q4: How do you track clicks without slowing down redirection?**
> We push an event `{short_code, ip, timestamp, user_agent}` into Apache Kafka asynchronously and immediately return HTTP 302 to the user. A separate analytics service consumes Kafka and updates the data warehouse.

**Q5: Why 302 over 301?**
> 301 caches the redirect permanently in the browser. The user will never hit our server again, blinding our analytics. 302 forces the browser to hit our server every time.

**Q6: What if the Redis cache gets completely flushed/cleared?**
> A "Cache Stampede" happens. Millions of requests will hit DynamoDB simultaneously, crashing it. We use a Bloom Filter or add slight delays (Jitter) to cache repopulation.

**Q7: Can a user guess other shortened URLs?**
> If we use a Base62 sequential counter, yes (e.g. `aB1`, `aB2`). That's why we use KGS to randomly generate them, making them un-guessable.

**Q8: How big is the short URL?**
> 7 characters using Base62 (A-Z, a-z, 0-9). $62^7 = 3.5$ trillion combinations.

**Q9: What if two users submit the exact same long URL?**
> We can either give them the same short URL (saves space) or different ones (allows tracking which user got more clicks). Giving different ones is better for analytics.

**Q10: How do you scale the KGS?**
> KGS has multiple worker nodes. To prevent two nodes from reading the same keys from the DB, we use Distributed Locking (ZooKeeper) or the DB handles atomic block reservations.

**Q11: What if someone tries to shorten a URL that is already a TinyURL?**
> We must detect loops (e.g. `tiny.url/abc` -> `tiny.url/xyz`). We parse the domain before shortening and reject it if it belongs to us.

**Q12: How do you prevent bots from exhausting all 3.5 trillion keys?**
> Implement an API Gateway with an aggressive Rate Limiter (Token Bucket). Authenticated users get higher limits.

**Q13: How do you delete expired URLs?**
> We do NOT run a massive DELETE SQL query. We use NoSQL TTL (Time-to-Live). The DB engine natively drops expired rows in the background.

**Q14: Do we need a Load Balancer?**
> Yes, multiple LBs. A Layer 4 LB for speed, sending traffic to API Gateways, which route to the Read/Write microservices.

**Q15: How to handle viral links (e.g. Elon Musk tweets a link)?**
> The NoSQL DB partition holding that link will become a "Hot Partition" and throttle. Redis solves this by serving the link from memory before it hits the DB.

**Q16: What if a viral link isn't in Redis yet?**
> Use a Distributed Lock (Mutex). If 100k requests ask for a missing key, only the first request is allowed to hit the DB. The rest wait 10ms and then read from the newly populated Redis cache.

**Q17: What if the NoSQL DB goes down?**
> We use multi-region active-active replication (e.g. DynamoDB Global Tables). If US-East goes down, the API routes to US-West.

**Q18: What is a Bloom Filter and do we need it?**
> A Bloom Filter tells us if a key is "definitely not in the DB" without hitting the DB. Useful if hackers send millions of fake short codes to crash the DB.

**Q19: How do you ensure high availability for Read requests?**
> Reads are simple key lookups. We heavily replicate Redis (Master with many Read-Replicas) geographically close to users.

**Q20: Should we separate Read and Write databases?**
> Yes. CQRS pattern. Writes go to a Master DB. Reads can come from heavily replicated Read-only DBs or Caches.

**Q21: How do you handle User Authentication?**
> The API Gateway checks the JWT token. If valid, the `user_id` is passed to the Write Service and saved in the DB.

**Q22: Why not just use UUIDs instead of Base62?**
> A UUID is 36 characters long (e.g., `123e4567-e89b-12d3...`). It defeats the purpose of a "Tiny" URL. Base62 shrinks data significantly.

**Q23: How long does a KGS server take to start up?**
> Instantly. It just pings the DB, reserves a block of 10,000 keys, puts them in its local queue, and is ready to serve.

**Q24: Can the KGS DB become a bottleneck?**
> No. KGS only hits the DB once per 10,000 keys. So for 1 million links, the DB is only queried 100 times.

**Q25: What happens when 3.5 Trillion keys run out?**
> We just increase the length from 7 to 8 characters. $62^8$ is 218 Trillion combinations.

**Q26: Should we cache the KGS keys in Redis?**
> No need. The KGS service itself keeps them in memory (RAM). Caching keys introduces unnecessary network latency.

**Q27: How do you handle GDPR / User Privacy for analytics?**
> We anonymize or hash the user's IP address before sending it to Kafka. We only need aggregate data (Country, Device type) not personal tracking.

**Q28: How do we route users to the closest data center?**
> Use GeoDNS (Route53). If a user is in India, DNS resolves to the India Load Balancer IP, keeping latency under 20ms.

**Q29: Can we use Memcached instead of Redis?**
> Yes, since we only need simple string Key-Value caching, Memcached is extremely fast. But Redis gives us persistence and replication if we need it.

**Q30: How would you test this system at scale?**
> Load testing with JMeter or Locust. Simulate 10k reads/sec and monitor the Redis Cache Hit ratio and P99 latency.

---

## 17. Trade-offs Summarized

- **MD5 Hashing vs KGS:** Hashing at runtime causes collisions and CPU load. KGS pre-generates keys solving collisions, but adds architectural complexity (extra servers).
- **301 vs 302:** 301 saves server load (browser caches it). 302 puts load on the server but enables critical business analytics. (Analytics wins).
- **RDBMS vs NoSQL:** SQL provides ACID and relations, but fails at 3.6TB read-heavy load. NoSQL provides massive horizontal scale for flat Key-Value data.

---

## 18. Final Architecture

```mermaid
flowchart TD
    Client --> DNS[Geo-DNS]
    DNS --> LB[L4 Load Balancer]
    LB --> Gateway[API Gateway / Rate Limiter]
    
    subgraph Reads
    Gateway --> RAPI[Read API]
    RAPI <--> Redis[(Redis Cache)]
    RAPI -.-> Kafka[Kafka - Analytics]
    end
    
    subgraph Writes
    Gateway --> WAPI[Write API]
    WAPI <--> KGS[KGS Service]
    end
    
    RAPI -.-> DB[(DynamoDB - Global)]
    WAPI --> DB
```

---

## 19. Revision Notes (Cheat Sheet)

Check the [notes.md](./notes.md) file for a 1-page quick revision before interviews.

---

## 20. Key Learnings

- **Interview Trap:** Don't suggest run-time MD5 hashing or global counters without realizing the collision and scaling nightmares. Suggest **KGS (Key Generation Service)** to instantly wow the interviewer.
- **The 301/302 question is guaranteed:** Understand the difference between permanent caching and temporary redirects for analytics.
- **Asynchronous Processing:** Never block the user waiting for DB analytics. Push events to a Queue (Kafka) and return early.
