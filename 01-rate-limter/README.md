# System Design Interview Guide: Rate Limiter

Ek Rate Limiter API requests ki baadh (flood) ko rokti hai taaki system crash na ho. Ye Google/Meta/Uber ka sabse popular System Design interview question hai.

---

## 1. Problem Statement

### What problem are we solving?
Servers ki ek limit hoti hai. Agar koi malicious hacker ya broken script ek hi second me 1 lakh requests bhej de, toh server crash ho jayega (DDoS attack). Rate Limiter is traffic ko control karke server ko bachata hai.

### Why does this problem exist?
- APIs par duniya bhar se internet traffic aata hai.
- Bots aur scrapers server resources (CPU/RAM) ko consume kar lete hain.

### Real-world examples
- **Stripe API**: Ek IP address se 100 requests per second allowed.
- **Twitter/X**: Har 15 minute me sirf 50 naye tweets allowed.

---

## 2. Requirement Gathering

**Interviewer:** "Design an API Rate Limiter for a globally distributed system."

**Candidate:** "Client-side banana hai ya Server-side?"
**Interviewer:** "Server-side."

**Candidate:** "Kya rules lagane hain? IP base, User ID base, ya API endpoint base?"
**Interviewer:** "Flexible hona chahiye. Sab options hone chahiye."

**Candidate:** "Limit cross hone par kya action lein?"
**Interviewer:** "Drop the request and return HTTP 429 Too Many Requests."

**Candidate:** "Scale kitna bada hai?"
**Interviewer:** "Amazon/Meta scale. 100 Million daily active users."

---

## 3. Capacity Estimation

- **Users:** 100 Million Active Users.
- **Requests:** Har user din ki 50 API hit karega = 5 Billion requests/day.
- **RPS (Requests Per Second):** $5B / 86400 \approx 60,000 \text{ RPS}$
- **Peak RPS:** ~120,000 RPS.
- **Memory (Cache):** 1 record = 20 bytes (Hash: `userId`, `count`, `timestamp`). 100M users = ~2 GB RAM. 

*Why it matters?* Kyunki 2 GB RAM ek akele Redis instance me aaram se fit ho jati hai, but 120,000 RPS ke liye hume Redis Cluster chahiye hoga (sharding required).

---

## 4. High Level Design

```mermaid
flowchart TD
    Client[Mobile/Web Client] --> LB[Load Balancer]
    LB --> Gateway[API Gateway / Rate Limiter]
    
    Gateway <--> Redis[(Redis Cache - Counters)]
    Gateway <--> RulesCache[Local In-Memory Cache - Rules]
    
    Gateway --> |If Allowed| Workers[Backend App Servers]
    Gateway -.-> |If Blocked| Err[HTTP 429 Error]
```

### Component Breakdown:
1. **API Gateway:** Rate limiting hamesha actual server pe jaane se *pehle* (Gateway/Middleware me) ki jati hai, taaki app server par load na pade.
2. **Redis Cache:** Count ko fast track karne ke liye (memory me).
3. **Local Cache:** Rate limit rules (json files) ko baar-baar DB se fetch na karna pade isliye L1 cache.

---

## 5. Request Flow

```mermaid
sequenceDiagram
    participant Client
    participant APIGateway
    participant Redis
    participant Backend

    Client->>APIGateway: GET /api/v1/data (User: X)
    APIGateway->>Redis: Fetch count for User X
    Redis-->>APIGateway: Return count = 5
    
    alt Limit Not Exceeded
        APIGateway->>Redis: INCR count
        APIGateway->>Backend: Forward Request
        Backend-->>Client: HTTP 200 OK
    else Limit Exceeded
        APIGateway-->>Client: HTTP 429 (Retry-After: 30)
    end
```

---

## 6. Data Model

Hum SQL use nahi kar sakte kyu ki wo bohot slow hoga (Disk I/O). Hum **Redis Key-Value** use karenge.

- **Key:** `rate_limit:api_type:user_id` (e.g. `lim:login:U123`)
- **Value:** `{ "tokens": 8, "last_refill": 1690000000 }` (Hashmap in Redis)

*Tradeoff:* JSON object store karne se memory zyada lagti hai, par string par parse karna me CPU lagta hai. Redis Hashes (`HGET`, `HSET`) best memory optimization dete hain.

---

## 7. API Design

Hume apne app servers aur rate limiter ke beech ek internal gRPC/API banani hogi:

`isAllowed(user_id: string, api_endpoint: string, ip: string) -> boolean`

**HTTP Headers in Response:**
- `X-Ratelimit-Remaining`: Kitni bachi hain.
- `X-Ratelimit-Limit`: Total limit kitni hai.
- `X-Ratelimit-Retry-After`: Agar limit khatam, toh kitne second baad aana hai.

---

## 8. Deep Dive (Algorithms)

Rate Limiter ke 5 main algorithms hote hain.

### Option 1: Token Bucket (The Winner 🏆)
Ek balti hai. Uski capacity 10 tokens hai. Har second 1 token dalta hai. Request aane par 1 token nikalta hai.

```mermaid
flowchart LR
    TokenRefiller[Refiller (1 token/sec)] --> Bucket[(Bucket: 10 Tokens)]
    Request[API Request] --> |Take 1 token| Bucket
    Bucket --> |Success| Pass[Allow]
    Bucket -.-> |Empty| Block[Drop - 429]
```

- **Pros:** Sudden traffic burst (spikes) ko easily pass kar deta hai. Memory efficient.
- **Cons:** 2 parameters (Bucket size aur Refill rate) tune karne padte hain.
- **Real-world usage:** Amazon, Stripe.

### Option 2: Leaky Bucket
Request queue me aati hain aur ek fixed rate par aage jati hain (jaise hole wali balti se paani tapakta hai).

- **Pros:** Output flow ekdum constant hota hai.
- **Cons:** Agar achanak 100 valid requests aayein (burst), toh purani requests queue block kar dengi, naye users time-out ho jayenge.
- **Real-world usage:** Shopify.

### Option 3: Fixed Window
12:00:00 se 12:01:00 tak 100 requests. 

- **Pros:** Bohot simple to implement (Redis `INCR`).
- **Cons:** Boundary issue! 12:00:59 pe 100 log aaye, aur 12:01:01 pe naye 100 log aaye. 2 second ke andar server pe 200 requests gir gayi. System fail.

### Option 4: Sliding Window Log
Har request ka timestamp array me save karo. 

- **Pros:** 100% accurate. Koi boundary problem nahi.
- **Cons:** Memory killer. Har request ka timestamp save karne me bohot RAM lagti hai.

---

## 9. Design Decisions

- **Why Redis?** RAM me chalta hai. 60k+ RPS SQL/Disk based DBs par crash ho jayega. Redis me TTL (expire) feature hota hai jo rate-limiting ke liye perfect hai.
- **Why not Memcached?** Memcached me Lua scripting support nahi hota, jo Race conditions (Concurrency) rokne ke liye chahiye.
- **Why at API Gateway?** Agar request app server tak pahunch gayi, toh resource waste ho gaye. Hume traffic network boundary (edge) par hi rokna hai.

---

## 10. Alternatives Comparison

| Feature | Token Bucket | Leaky Bucket | Fixed Window | Sliding Window Log |
| :--- | :--- | :--- | :--- | :--- |
| **Memory Efficiency** | High | High | High | Very Low |
| **Handles Bursts?** | Yes | No (Delays them) | Yes (Causes spikes) | Yes |
| **Accuracy** | High | High | Low (Edge problem) | Highest |
| **When to use?** | Standard APIs (Stripe) | Asynchronous task queues | Low traffic endpoints | Highly strict financial APIs |

---

## 11. Scaling Journey

1. **Single Node (1000 RPS):** Memory me dictionary/hashmap se kaam chal gaya.
2. **Distributed App (10k RPS):** Central Redis server lagaya. App servers Redis check karte hain.
3. **High Scale (100k RPS - Current):** Redis cluster with sharding (Consistent hashing). Multiple API Gateways.
4. **Global Scale (1M+ RPS):** Multi-region. US traffic ke liye US Redis, India ke liye India Redis. Synchronization ke liye eventual consistency (CRDTs).

---

## 12. Failure Analysis

| Problem | Detection | Recovery | Tradeoff |
| :--- | :--- | :--- | :--- |
| **Redis Crashes** | LB timeout, monitoring alerts | **Fail-open policy:** Drop limit checks and allow all traffic temporarily. | System might overload, but users won't face fake 429s. |
| **Race Conditions** | 2 concurrent requests steal the same token | Use **Lua Scripts** in Redis to make read-write atomic. | Lua scripts slightly decrease Redis throughput. |
| **Hot Keys (Celebrity issue)** | Redis CPU spikes on one shard | Add random jitter or add local memory caching (L1) at Gateway. | L1 cache causes slight inaccuracy in count across gateways. |
| **Network Partition** | Gateways can't reach Redis | Local token bucket fallback (circuit breaker). | Local limits are per-server, so global limit will be breached. |

---

## 13. Security

- **IP Spoofing:** Hackers fake IP bhej sakte hain. Hamesha LB ka `X-Forwarded-For` padhein, user ka bheja header nahi.
- **DDoS Attacks:** L7 rate limiter sab kuch block nahi kar sakta. TCP/UDP floods rokne ke liye L4 (Cloudflare/AWS Shield) lagana padega.

---

## 14. Monitoring

- **Metrics:** Total blocked requests (429s), Redis latency, Cache hit ratio.
- **Alerts:** Agar 429s 5% se zyada badh jayein, toh security team ko alert bhejo (under attack).
- **Tracing:** Har blocked request ka log ELK stack me save hona chahiye with IP.

---

## 15. Production Optimizations

- **Lua Scripts:** Atomicity ke liye 2 calls (`GET` then `SET`) ki jagah ek Lua script bhejte hain (Network latency 50% kam).
- **Pipelining:** Redis me pipelining use karke bulk requests bhejte hain.
- **Local In-Memory Cache (L1):** Agar koi IP lagatar spam kar raha hai, toh Redis tak jane ki zarurat nahi. Gateway apni RAM me hi use 5 second ke liye block kar dega (Saves Redis CPU).

---

## 16. Interview Follow-up Questions (30 Q&A)

**Q1: Why Redis and not MySQL?**
> Redis is in-memory (RAM) providing microsecond latency. MySQL writes to disk (ms latency) and will crash under 100k RPS.

**Q2: What happens if Redis goes down?**
> We use a "Fail-Open" strategy. The rate limiter stops checking limits and forwards traffic to the backend so availability isn't compromised.

**Q3: What if we use a "Fail-Closed" strategy?**
> It means if Redis is down, all requests return 500/429. Good for highly sensitive endpoints (like login brute force) but terrible for general APIs.

**Q4: How do you solve Race Conditions?**
> By using Redis Lua Scripts. Lua executes completely on the Redis server atomically, preventing two concurrent requests from stealing the same token.

**Q5: What is the downside of Lua Scripts?**
> They block the Redis single thread. If the script is complex, it drops Redis throughput.

**Q6: Why Token Bucket over Leaky Bucket?**
> Token bucket allows bursts of traffic instantly. Leaky bucket processes requests at a constant rate, which queues and delays bursty traffic, leading to bad UX.

**Q7: Can we rate limit by IP?**
> Yes, but IP can be shared (e.g., Starbucks WiFi). One bad actor can block the whole cafe. Better to limit by User ID or API Key if authenticated.

**Q8: How do you handle IP Spoofing?**
> We don't trust the client's `X-Forwarded-For` header. We only trust the header appended by our own Load Balancers.

**Q9: How do you handle a globally distributed system (Multi-region)?**
> We use local Redis clusters per region. Syncing them globally per request adds too much latency. We use Eventual Consistency or CRDTs (Conflict-free Replicated Data Types) to sync counts asynchronously.

**Q10: What if the Redis shard gets a "Hot Key" (e.g., a viral API key)?**
> We introduce an L1 Cache (Local memory on the API Gateway). The gateway caches the 429 status for that hot key for 5 seconds, shielding Redis.

**Q11: Why is Fixed Window algorithm bad?**
> Boundary spikes. If limit is 10/min. A user sends 10 requests at 00:59, and 10 at 01:01. The server handles 20 requests in 2 seconds, destroying the purpose of a 10/min limit.

**Q12: How do you configure limits for different users (Free vs Premium)?**
> We store rate limiting rules in a JSON configuration file. The API gateway caches this config in its local memory (L1) and pulls updates from a central Config Service.

**Q13: Should the client know they are being rate limited?**
> Yes, return HTTP 429. Also return headers like `X-Ratelimit-Remaining` and `X-Ratelimit-Retry-After` so the client knows when to back off.

**Q14: How does the client implement Backoff?**
> Exponential Backoff with Jitter. If they fail, they wait 1s, then 2s, then 4s, adding a random decimal (jitter) so millions of clients don't retry at the exact same millisecond.

**Q15: Does the Rate Limiter check every single request?**
> Yes, but static assets (images/CSS) are offloaded to CDNs, so the rate limiter only sees actual backend API calls.

**Q16: How do you handle 1 Million RPS?**
> Shard the Redis cluster using Consistent Hashing. Put multiple API Gateways behind a Layer 4 Load Balancer.

**Q17: What if the API Gateway becomes the bottleneck?**
> Scale horizontally. API Gateways are stateless (state is in Redis), so we can just add more gateway nodes.

**Q18: What is Sliding Window Log?**
> It stores the timestamp of every single request in a Redis Sorted Set. Perfectly accurate, but uses massive amounts of RAM. Too expensive for high scale.

**Q19: What is Sliding Window Counter?**
> A hybrid. It takes the previous minute's count and applies a weighted percentage based on current time. Saves memory and solves the boundary problem.

**Q20: Can we do rate limiting inside the App Server (e.g. Express/Spring)?**
> Bad idea. It wastes network bandwidth and server threads before dropping the request. Drop it at the edge (API Gateway).

**Q21: How to prevent DDos if Rate Limiter is L7?**
> Layer 7 rate limiter protects APIs. For volumetric DDoS (Layer 3/4), we need hardware firewalls or cloud solutions like AWS Shield/Cloudflare.

**Q22: How to test the rate limiter in staging?**
> Run shadow traffic. Do not drop requests, just log them (Dry-run mode) to see if legitimate users would be blocked by our rules.

**Q23: How do you expire old Redis keys?**
> Set a TTL (Time To Live) on the Redis key equal to the rate limit window. Redis will automatically clean it up, saving memory.

**Q24: What happens if clocks drift between servers?**
> Clocks drifting causes chaos in Fixed Window algorithms. Token bucket relies on time elapsed, which is less sensitive, but using a central Redis time or NTP sync is essential.

**Q25: What is a Soft Limit vs Hard Limit?**
> Soft Limit: You exceed the limit, we let you pass but charge you extra or throttle your speed. Hard Limit: Instant drop (HTTP 429).

**Q26: Can we use Memcached?**
> Memcached is fast but doesn't natively support Lua Scripts or atomic operations complex enough for Token Bucket without race conditions. Redis is preferred.

**Q27: How to handle bots scraping the site?**
> Rate limiting alone isn't enough. Combine with WAF (Web Application Firewall), IP reputation databases, and CAPTCHAs.

**Q28: How do we sync the Config Service updates to 100 API gateways?**
> Use a Pub/Sub model (like Redis Pub/Sub or ZooKeeper). When rules change, the config service broadcasts the change, and all gateways update their L1 cache instantly.

**Q29: How many tokens should we add in Token Bucket per second?**
> The "Refill Rate". It depends on the API cost. A heavy video processing API might get 1 token/minute. A simple GET profile API might get 50 tokens/second.

**Q30: What if the user creates multiple accounts to bypass limits?**
> Device fingerprinting, requiring phone verification, and limiting by IP subnet (/24) in addition to User ID.

---

## 17. Trade-offs Summarized

- **Accuracy vs Performance:** Sliding Window Log is 100% accurate but slow/memory heavy. Token Bucket is slightly less mathematically perfect but extremely fast and cheap.
- **Fail-Open vs Fail-Closed:** Fail-open keeps system alive but risks overload. Fail-closed protects backend but hurts availability.
- **Local vs Global Limiting:** Local memory limiting is instant but inaccurate across multiple servers. Global Redis limiting is accurate but adds network hop latency.

---

## 18. Final Architecture

```mermaid
flowchart TD
    Client --> WAF[WAF / Cloudflare]
    WAF --> L4_LB[L4 Load Balancer]
    
    subgraph Gateway Cluster
    L4_LB --> API_GW1[API Gateway 1]
    L4_LB --> API_GW2[API Gateway 2]
    end
    
    subgraph Redis Cluster
    API_GW1 <--> R1[(Redis Master 1)]
    API_GW2 <--> R2[(Redis Master 2)]
    R1 -.-> RS1[(Replica)]
    R2 -.-> RS2[(Replica)]
    end
    
    API_GW1 --> Backend[App Servers]
    API_GW2 --> Backend
```

---

## 19. Revision Notes (Cheat Sheet)

- **Algorithm:** Token Bucket (Fast, handles bursts, low memory).
- **Storage:** Redis (Hashes, Lua scripts for race conditions, TTL for cleanup).
- **Placement:** API Gateway (Edge).
- **Scale:** Redis Sharding + Consistent Hashing.
- **Failure:** Fail-open policy.
- **Status Code:** HTTP 429 Too Many Requests + Retry-After header.

---

## 20. Key Learnings

- **Interview Trap:** Don't start writing sorting algorithms. Rate limiter is an infrastructure problem.
- **Race conditions are critical:** If you don't mention Lua Scripts or distributed locks, you fail the concurrency test.
- **Scale mindset:** Always mention what happens when Redis crashes (Fail-open). It shows you have production experience.
