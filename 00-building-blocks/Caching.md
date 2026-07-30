# Caching (End-to-End)

Caching ko system design mein samajhne ka easiest tareeka hai: **frequently accessed data ko fast storage mein temporarily rakhna**, taaki har request ke liye slow/expensive database ko hit na karna pade.

---

## 1. Cache Kya Hota Hai?

Simple definition:

> **Cache ek fast storage hoti hai jahan frequently accessed data temporarily store karte hain, taaki next time database/system ko hit na karna pade.**

Basic flow:

```text
First Request:

User
 ↓
API
 ↓
Cache ❌
 ↓
Database
 ↓
Cache ← Store data
 ↓
User
```

Next request:

```text
User
 ↓
API
 ↓
Cache ✅
 ↓
User
```

Database hit hi nahi hua.

### Example

Suppose:

```text
Product 123 = iPhone 17
Price = $999
```

First request:

```text
GET /products/123

Cache → MISS

DB → iPhone 17, $999

Cache:
product:123 → {name:"iPhone 17", price:999}
```

Second request:

```text
GET /products/123

Cache → HIT

Return immediately
```

---

# 2. Cache Ki Zarurat Kyun Hoti Hai?

Main 4 reasons yaad rakho:

1. **Latency kam karna**
2. **Database load kam karna**
3. **Scalability improve karna**
4. **Availability improve karna**

---

## 2.1 Latency Kam

Database relatively slow hota hai.

Memory-based cache bahut fast hoti hai.

Conceptually:

```text
RAM / Cache → very fast
Database    → slower
Disk        → much slower
Network     → additional latency
```

Without cache:

```text
User
 ↓
API
 ↓
DB
 ↓
Response
```

With cache:

```text
User
 ↓
API
 ↓
Cache
 ↓
Response
```

---

## 2.2 Database Load Kam

Suppose:

```text
1 million requests
```

Aur 80% requests same popular data ke liye hain.

Without cache:

```text
1,000,000 DB requests
```

With cache:

```text
200,000 DB requests
```

Approximately 80% DB load reduce ho sakta hai.

---

## 2.3 Scalability Improve

Database bottleneck ban sakta hai.

Cache frequently requested data ko absorb kar leti hai.

```text
             ┌── Cache
Users → API ─┤
             └── DB
```

---

## 2.4 Availability Improve

Agar cached data available hai aur DB temporarily unavailable hai, kuch systems stale cached data serve kar sakte hain.

Important:

> **Cache database ka replacement nahi hai.**

Cache generally temporary copy hoti hai.

---

# 3. Cache Kahan Hoti Hai?

System design mein cache different places par ho sakti hai.

Important types:

```text
1. Browser Cache
2. CDN Cache
3. Application / Local Cache
4. Distributed Cache
5. Database Cache
```

---

# 4. Browser Cache

User ke browser mein data cache ho sakta hai.

Example:

```text
Chrome
 ├── logo.png
 ├── CSS
 ├── JS
 └── some API response
```

First time website visit:

```text
Browser → Server
```

Next time:

```text
Browser → Browser Cache
```

Server tak request jaane ki zarurat bhi nahi ho sakti.

Example:

```text
GET /logo.png
```

Browser already file store kar chuka hai.

---

# 5. CDN Cache

CDN = **Content Delivery Network**

Suppose server India mein hai aur user USA se request karta hai.

Without CDN:

```text
USA User
   ↓
India Server
   ↓
Response
```

Latency high ho sakti hai.

CDN use karoge:

```text
USA User
   ↓
Nearby CDN Edge
   ↓
Response
```

CDN commonly cache karta hai:

```text
Images
CSS
JavaScript
Videos
Static HTML
Sometimes API responses
```

Example:

```text
User
 ↓
CDN
 ↓
Origin Server
```

---

# 6. Application-Level Cache

Application ke andar cache:

```text
User
 ↓
Application
 ↓
Cache
 ↓
Database
```

Example:

```csharp
var product = cache.Get("product:123");

if (product == null)
{
    product = database.GetProduct(123);

    cache.Set("product:123", product);
}

return product;
```

Logic:

```text
Cache mein hai?
     ↓
   YES → return
     ↓
    NO
     ↓
DB se lao
     ↓
Cache mein store karo
     ↓
Return
```

---

# 7. Local Cache vs Distributed Cache

Ye system design interview mein **bahut important** hai.

## 7.1 Local Cache

Har application server ke paas apni cache.

```text
          Load Balancer
          /     |     \
         /      |      \
       API1    API2    API3
        ↓       ↓       ↓
      Cache1  Cache2  Cache3
```

API1 ke paas:

```text
product:123
```

API2 ke paas nahi ho sakta.

API2 ko request mili:

```text
Cache2 → MISS
DB → fetch
```

### Problems

#### Data Duplication

```text
Cache1 → product123
Cache2 → product123
Cache3 → product123
```

#### Cache Inconsistency

DB:

```text
$999 → $899
```

Cache1:

```text
$999
```

Cache2:

```text
$999
```

Cache3:

```text
$899
```

Different users ko different data mil sakta hai.

---

# 8. Distributed Cache

Instead of each server having separate cache:

```text
          Load Balancer
          /     |     \
        API1   API2   API3
          \      |     /
           \     |    /
          Distributed Cache
                 |
                DB
```

Common technology:

```text
Redis
```

Example:

```text
API1 ─┐
API2 ─┼──→ Redis
API3 ─┘
```

Ab teeno servers same cache access karte hain.

---

# 9. Redis Kya Hai?

Redis ek **in-memory data store** hai jo caching ke liye bahut commonly use hota hai.

Example:

```text
Key                 Value

product:123         {...}
user:456            {...}
session:789         {...}
```

Redis memory mein data rakhta hai, isliye very fast access possible hota hai.

Important:

> **Redis sirf cache nahi hai.**

Redis ka use:

```text
Caching
Sessions
Counters
Distributed Locks
Pub/Sub
Rate Limiting
Queues / Streams
```

jaise use cases mein bhi ho sakta hai.

---

# 10. Cache Hit vs Cache Miss

## 10.1 Cache Hit

Data cache mein mil gaya.

```text
Request
 ↓
Cache
 ↓
FOUND ✅
 ↓
Return
```

Example:

```text
GET product:123

Redis:
product:123 exists

→ HIT
```

---

## 10.2 Cache Miss

Data cache mein nahi mila.

```text
Request
 ↓
Cache
 ↓
NOT FOUND ❌
 ↓
DB
 ↓
Cache
 ↓
Return
```

Example:

```text
GET product:123

Redis:
product:123 doesn't exist

→ MISS
```

---

# 11. Cache Hit Ratio

Important metric:

```text
Cache Hit Ratio
= Cache Hits / Total Requests
```

Example:

```text
Total requests = 1000
Cache hits = 900

Hit ratio = 900 / 1000
          = 90%
```

Matlab:

```text
90% requests cache se serve hui
10% requests DB tak gayi
```

High hit ratio generally good hota hai, lekin blindly maximize karna goal nahi hai.

Freshness, memory cost, eviction aur correctness bhi matter karte hain.

---

# 12. TTL — Time To Live

Cache mein data kitne time tak rakhen?

Uske liye:

> **TTL = Time To Live**

Example:

```text
TTL = 60 seconds
```

Matlab cache entry 60 seconds ke baad expire ho jayegi.

```text
10:00:00 → cache created

10:00:30 → valid

10:00:59 → valid

10:01:00 → expired
```

Next request:

```text
Cache MISS
 ↓
DB
 ↓
New cache entry
```

---

# 13. TTL Kyun Important Hai?

Suppose:

```text
DB = $100
Cache = $100
```

Price update hua:

```text
DB = $80
Cache = $100
```

Cache stale ho gayi.

Agar:

```text
TTL = 5 minutes
```

toh 5 minutes ke baad cache expire ho jayegi.

Next request:

```text
Cache MISS
 ↓
DB → $80
 ↓
Cache → $80
```

---

# 14. Cache Eviction

Memory limited hai.

Suppose Redis capacity:

```text
10 GB
```

Already full.

Ab new data aaya.

Question:

> Kisko remove karein?

That's **eviction**.

Common policies:

---

## 14.1 LRU — Least Recently Used

Jo data sabse long time se use nahi hua, usko remove karo.

```text
A → used recently
B → used recently
C → unused for long time
D → used recently
```

Remove:

```text
C
```

---

## 14.2 LFU — Least Frequently Used

Jo least number of times use hua hai usko remove karo.

```text
A → 100 requests
B → 80 requests
C → 2 requests
```

Remove:

```text
C
```

---

## 14.3 FIFO — First In First Out

Jo pehle aaya tha, pehle remove.

```text
A → first
B
C → latest
```

Remove:

```text
A
```

---

# 15. Cache Invalidation

Caching ka **sabse famous problem**:

> **Cache invalidation**

Suppose:

```text
DB = $80
Cache = $100
```

DB update hua, lekin cache update nahi hui.

Ab cache stale data de rahi hai.

Cache ko update/delete karna padega.

This is **cache invalidation**.

Famous quote:

> "There are only two hard things in Computer Science: cache invalidation and naming things."

---

# 16. Cache Update Strategies

Important strategies:

```text
1. Cache Aside
2. Write Through
3. Write Around
4. Write Back / Write Behind
```

---

# 17. Cache Aside Pattern

Most commonly used pattern.

Application khud cache manage karti hai.

Read:

```text
Application
    ↓
 Check Cache
    ↓
 ┌──YES──→ Return
 │
 NO
 ↓
DB
 ↓
Cache
 ↓
Return
```

Example:

```csharp
var product = cache.Get(key);

if (product == null)
{
    product = db.GetProduct(id);

    cache.Set(key, product);
}

return product;
```

### Update

```text
DB update
   ↓
Delete cache
```

Example:

```csharp
db.Update(product);

cache.Remove($"product:{product.Id}");
```

Next request:

```text
Cache MISS
 ↓
DB
 ↓
New data
 ↓
Cache
```

### Advantage

Simple and flexible.

### Disadvantage

First request after invalidation gets cache miss.

---

# 18. Write Through Cache

Application cache ke through write karti hai.

```text
Application
    ↓
Cache
    ↓
DB
```

Write:

```text
App
 ↓
Cache update
 ↓
DB update
```

Both cache and DB updated.

### Advantage

Cache relatively fresh rehti hai.

### Disadvantage

Every write mein cache + DB work hota hai.

---

# 19. Write Around Cache

Write directly DB mein.

```text
App
 ↓
DB
```

Cache update nahi hoti.

Later read:

```text
Cache MISS
 ↓
DB
 ↓
Cache
```

Useful when data frequently write hota hai but rarely read hota hai.

---

# 20. Write Back / Write Behind

Application cache ko update karti hai.

DB update later asynchronously hota hai.

```text
App
 ↓
Cache
 ↓
Return immediately

      ↓ async

DB
```

### Benefit

Very fast writes.

### Risk

Agar cache fail ho gayi before DB persistence:

```text
Potential data loss
```

Isliye carefully use karna padta hai.

---

# 21. Read / Write Strategy Comparison

| Strategy | Read | Write |
|---|---|---|
| Cache Aside | Cache → DB on miss | DB + invalidate cache |
| Write Through | Cache | Cache → DB |
| Write Around | Cache → DB on miss | Direct DB |
| Write Back | Cache | Cache → DB later |

Interview mein **Cache Aside** default answer ke liye usually strong starting point hai.

---

# 22. Cache Stampede

Suppose:

```text
product:123
TTL = 60 sec
```

Exactly same time cache expire ho gayi.

Ab simultaneously:

```text
10,000 users
```

same product request karte hain.

All see:

```text
CACHE MISS
```

Then:

```text
10,000 requests
      ↓
Database
```

Database overload ho sakta hai.

This is:

> **Cache Stampede**

---

# 23. Cache Stampede Solutions

## 23.1 Lock

Only one request DB se data fetch kare.

```text
Request 1 → Cache MISS → Lock → DB
Request 2 → Cache MISS → Wait
Request 3 → Cache MISS → Wait
Request 4 → Cache MISS → Wait
```

Request 1:

```text
DB → Cache
```

Then others:

```text
Cache HIT
```

---

## 23.2 Randomized TTL / TTL Jitter

Instead of:

```text
TTL = 60 sec
```

use:

```text
TTL = 60 + random(0,10)
```

So entries exact same moment expire nahi karti.

---

## 23.3 Background Refresh

Expiry se pehle data refresh kar do.

```text
Cache
 ↓
Still serving old data
 ↓
Background refresh
 ↓
New data
```

---

# 24. Cache Penetration

Suppose attacker repeatedly requests:

```text
product:999999999
```

jo exist hi nahi karta.

Flow:

```text
Cache MISS
 ↓
DB
 ↓
NOT FOUND
```

Next request:

```text
Cache MISS
 ↓
DB
 ↓
NOT FOUND
```

Again and again.

Database unnecessarily hit ho raha hai.

This is:

> **Cache Penetration**

---

# 25. Cache Penetration Solution — Negative Caching

Agar product exist nahi karta:

```text
product:999999 → NOT_FOUND
```

cache mein temporarily store kar sakte ho.

```text
Cache:
product:999999 → NOT_FOUND
TTL = 30 sec
```

Next request:

```text
Cache HIT
→ NOT_FOUND
```

DB hit nahi hoga.

---

# 26. Bloom Filter

Large-scale systems mein Bloom Filter bhi use ho sakta hai.

Conceptually:

```text
Request
 ↓
Bloom Filter
 ↓
Definitely doesn't exist?
 ↓
YES → Don't query DB
NO  → Check Cache / DB
```

Important property:

> Bloom filter false positives de sakta hai, lekin standard Bloom filter false negatives nahi deta.

Meaning:

```text
"Definitely not present" → trust
"Maybe present" → actual storage check karo
```

---

# 27. Cache Avalanche

Suppose 1 million cache entries hain:

```text
TTL = 1 hour
```

Aur accidentally sab same time populate hui.

1 hour later:

```text
1 million keys expire together
```

Then:

```text
1 million requests
 ↓
DB
```

DB crash ho sakta hai.

This is:

> **Cache Avalanche**

Solutions:

```text
Random TTL
Cache warming
Rate limiting
Multiple cache nodes
Graceful degradation
```

---

# 28. Stampede vs Penetration vs Avalanche

| Problem | Meaning |
|---|---|
| Cache Miss | Data cache mein nahi |
| Cache Stampede | Same hot key expire → many requests DB |
| Cache Penetration | Non-existing data repeatedly hits DB |
| Cache Avalanche | Large number of keys expire/fail together |

---

# 29. Hot Key Problem

Suppose:

```text
product:iphone
```

bahut popular hai.

Millions of requests:

```text
           ┌→ API1
Users ────→├→ API2
           ├→ API3
           └→ API4
                ↓
              Redis
                ↓
          product:iphone
```

One key receives massive traffic.

That's a:

> **Hot Key**

Problem:

One cache node can become overloaded even if overall Redis cluster looks healthy.

Solutions:

```text
Replicate hot key
Local cache
CDN
Request coalescing
Careful sharding
```

---

# 30. Cache Consistency

Question:

> Cache aur DB ko consistent kaise rakhen?

Suppose:

```text
DB = $100
Cache = $100
```

Update:

```text
DB = $80
```

Cache:

```text
$100
```

Temporary inconsistency.

Possible solutions:

### Approach 1

```text
Update DB
Delete Cache
```

Simple.

### Approach 2

```text
Update DB
Update Cache
```

Potentially more complicated under concurrent requests.

### Approach 3 — Event Driven

```text
DB
 ↓
Event
 ↓
Kafka
 ↓
Cache Invalidation Consumer
 ↓
Redis
```

Large systems mein asynchronous invalidation/event patterns useful ho sakte hain.

---

# 31. Race Condition in Cache Invalidation

Suppose:

```text
Initial:

DB = 100
Cache = 100
```

Request A updates DB:

```text
DB = 200
```

Request B read karta hai.

Distributed systems mein ordering tricky ho sakti hai.

Example:

```text
A: DB = 200
A: delete cache

B: read old value = 100 due to replica lag
B: cache = 100
```

Ab stale data cache mein wapas aa gaya.

Isliye distributed cache mein consistency simple problem nahi hai.

Possible solutions:

```text
Strong consistency where needed
Versioning
Write ordering
Primary reads after writes
Event-driven invalidation
Short TTL where acceptable
```

---

# 32. Database Read Replica + Cache

Imagine:

```text
Primary DB
    ↓ replication
Read Replica
```

Application:

```text
Write → Primary
Read  → Replica
```

Replica lag ho sakta hai.

Example:

```text
Primary = $200
Replica = $100
```

Cache miss:

```text
Cache MISS
 ↓
Replica
 ↓
$100
 ↓
Cache
```

Even though primary has `$200`.

So cache consistency sirf cache-vs-DB issue nahi hai.

**Replication lag** bhi matter karta hai.

---

# 33. Cache Key Design

Cache key bahut important hai.

Bad:

```text
123
```

Better:

```text
product:123
```

Even better:

```text
product:v1:123
```

User:

```text
user:456
```

Customer-specific product:

```text
customer:123:product:456
```

Search:

```text
products:search:laptop:page:1
```

Good key design:

```text
entity:identifier
```

---

# 34. Cache Key Collision

Suppose:

```text
user:123
product:123
```

Agar simply:

```text
123
```

use karoge toh collision ho sakti hai.

Isliye namespace:

```text
user:123
product:123
```

use karo.

---

# 35. Cache Serialization

Redis ko C# object directly C# object ki tarah samajh nahi aata.

Usually:

```text
C# Object
   ↓
JSON / MessagePack / etc.
   ↓
Redis
```

Example:

```json
{
  "id": 123,
  "name": "iPhone",
  "price": 999
}
```

Read:

```text
Redis
 ↓
Deserialize
 ↓
C# Object
```

Serialization/deserialization cost bhi consider karna padta hai.

---

# 36. What Should We Cache?

Generally cache:

```text
Frequently read
Rarely changed
Expensive to calculate
Expensive DB query
Popular data
```

Examples:

```text
Product catalog
User profile
Configuration
Country list
Exchange rates
Popular posts
```

---

# 37. What Should We Be Careful About Caching?

Highly volatile / correctness-sensitive data:

```text
Bank balance
Stock inventory
Real-time trading price
Payment status
```

Not impossible, but caching strategy much more carefully design karni padti hai.

---

# 38. Cache Kya Solve Nahi Karti?

Important:

> **Cache ≠ scalability magic**

Agar application:

```text
100 million unique requests
```

receive kar rahi hai and almost every request unique hai:

```text
Cache hit ratio ≈ very low
```

Then cache ka benefit limited hai.

---

# 39. Cache Size

Suppose:

```text
DB = 1 TB
Cache = 10 GB
```

Tum everything cache nahi kar sakte.

Cache should contain:

```text
HOT DATA
```

Conceptually:

```text
DB
1 TB
 ↓
Cache
10 GB
 ↓
Most frequently accessed data
```

---

# 40. Cache Warming

Application restart hui.

Cache empty:

```text
Cache = empty
```

Suddenly users aaye:

```text
100k requests
```

Many cache misses ho sakte hain.

So startup se pehle popular data cache mein load kar sakte ho.

That's:

> **Cache Warming**

Example:

```text
Application startup
 ↓
Load top 10k products
 ↓
Cache
 ↓
Traffic starts
```

---

# 41. Full Cache-Aside Example

Suppose B2B product application hai.

Request:

```text
GET /products/123
```

Architecture:

```text
                 ┌──────────────┐
                 │    Client    │
                 └──────┬───────┘
                        ↓
                 ┌──────────────┐
                 │Load Balancer │
                 └──────┬───────┘
                        ↓
                 ┌──────────────┐
                 │ API Servers  │
                 └──────┬───────┘
                        ↓
                 ┌──────────────┐
                 │    Redis     │
                 └──────┬───────┘
                        ↓
                 ┌──────────────┐
                 │  SQL / DB    │
                 └──────────────┘
```

Request:

```text
GET /products/123
```

API:

```text
Redis GET product:123
```

### Case 1: HIT

```text
Redis
 ↓
Product
 ↓
API
 ↓
User
```

### Case 2: MISS

```text
Redis MISS
 ↓
SQL DB
 ↓
Product
 ↓
Redis SET product:123 TTL=300
 ↓
User
```

---

# 42. Real System Design Question

Interviewer:

> "Design a product API that receives 100K requests/sec."

A good high-level answer:

```text
Client
 ↓
CDN (for cacheable static content)
 ↓
Load Balancer
 ↓
Multiple API Servers
 ↓
Redis Cluster
 ↓
Database
```

Then explain:

### Read Strategy

```text
Cache Aside
```

### Cache Hit

```text
Redis → Response
```

### Cache Miss

```text
Redis → DB → Redis → Response
```

### TTL

TTL based on freshness requirements.

### Eviction

LRU/LFU depending on access pattern.

### Stampede

Lock / request coalescing + TTL jitter.

### Penetration

Negative caching / Bloom filter.

### Hot Key

Replication / local cache / CDN.

### Failure

Cache unavailable → fallback to DB where acceptable, with protection against DB overload.

---

# 43. Cache Architecture

A common architecture:

```text
                         ┌─────────────┐
                         │    CDN      │
                         └──────┬──────┘
                                │
                                ↓
Users → Load Balancer → API Servers
                           │
                           ↓
                    ┌─────────────┐
                    │ Redis Cache │
                    └──────┬──────┘
                           │
                       Cache Miss
                           │
                           ↓
                    ┌─────────────┐
                    │   Database  │
                    └─────────────┘
```

Read flow:

```text
REQUEST
   ↓
CACHE?
   │
   ├── HIT ───────→ RETURN
   │
   └── MISS
          ↓
         DB
          ↓
       CACHE
          ↓
       RETURN
```

---

# 44. Important Interview Checklist

Agar interviewer bole:

> "How will you use caching?"

Sirf ye mat bolna:

> "I'll use Redis."

Instead cover:

### 1. What data?

```text
Frequently read / relatively stable data
```

### 2. Where?

```text
Redis distributed cache
```

### 3. Pattern?

```text
Cache Aside
```

### 4. TTL?

```text
Business/data freshness requirement ke according
```

### 5. Eviction?

```text
LRU / LFU depending on access pattern
```

### 6. Invalidation?

```text
DB update → cache invalidation
```

### 7. Stampede?

```text
Lock / request coalescing + TTL jitter
```

### 8. Penetration?

```text
Negative caching / Bloom filter
```

### 9. Hot Key?

```text
Replication / local cache / CDN
```

### 10. Failure?

```text
Cache unavailable → controlled fallback to DB
```

---

# 45. Performance vs Freshness Trade-off

Caching introduces a trade-off:

```text
Performance ↑
       vs
Freshness ↓
```

More aggressive caching:

```text
Performance ↑
DB Load ↓
But stale-data risk ↑
```

Example:

```text
TTL = 1 second
```

Freshness:

```text
HIGH
```

Cache hit:

```text
LOWER
```

Whereas:

```text
TTL = 1 hour
```

Cache hit:

```text
HIGH
```

Freshness:

```text
LOWER
```

Therefore:

> **TTL should be based on business requirements, not a random number.**

---

# 46. Complete Mental Model

Caching ko is sequence mein socho:

```text
Caching
│
├── Why Cache?
│
├── Cache Hit / Miss
│
├── Hit Ratio
│
├── TTL
│
├── Eviction
│   ├── LRU
│   ├── LFU
│   └── FIFO
│
├── Local vs Distributed Cache
│
├── Redis
│
├── Cache Aside ⭐
├── Write Through
├── Write Around
├── Write Back
│
├── Cache Invalidation ⭐
│
├── Cache Stampede ⭐
├── Cache Penetration ⭐
├── Cache Avalanche ⭐
├── Hot Keys
├── Cache Warming
├── Negative Caching
├── Bloom Filter
└── Cache Consistency
```

---

# 47. One Complete Diagram to Remember

```text
                         USER
                           │
                           ▼
                     ┌───────────┐
                     │   CDN     │
                     └─────┬─────┘
                           │
                           ▼
                    ┌──────────────┐
                    │Load Balancer │
                    └──────┬───────┘
                           │
                ┌──────────┼──────────┐
                ▼          ▼          ▼
              API-1      API-2      API-3
                │          │          │
                └──────────┼──────────┘
                           │
                           ▼
                    ┌──────────────┐
                    │    Redis     │
                    │    CACHE     │
                    └──────┬───────┘
                           │
                       Cache Miss
                           │
                           ▼
                    ┌──────────────┐
                    │   DATABASE   │
                    └──────────────┘
```

Read flow:

```text
REQUEST
   ↓
CACHE?
   │
   ├── HIT ───────→ RETURN
   │
   └── MISS
          ↓
         DB
          ↓
       CACHE
          ↓
       RETURN
```

---

# 48. Quick Revision — Interview Ke Liye

Agar tumhare paas sirf 5 minutes hain, ye revise karo:

### Cache

Frequently accessed data ko fast storage mein temporarily store karna.

### Cache Hit

Data cache mein mil gaya.

### Cache Miss

Data cache mein nahi mila.

### Hit Ratio

```text
Hits / Total Requests
```

### TTL

Cache entry kitne time tak valid rahegi.

### Eviction

Cache full hone par kya remove karna hai.

Common:

```text
LRU
LFU
FIFO
```

### Cache Aside

```text
Read:
Cache → DB on miss → Cache

Write:
DB → invalidate cache
```

### Write Through

```text
Cache → DB
```

### Write Around

```text
Write directly DB
```

### Write Back

```text
Write cache first
DB later
```

### Cache Stampede

Same popular key expire → many requests DB ko hit.

### Cache Penetration

Non-existing keys repeatedly DB ko hit karein.

### Cache Avalanche

Bahut saari cache entries ek saath expire/fail ho jayein.

### Hot Key

Ek key par extremely high traffic.

### Negative Cache

Not-found result bhi temporarily cache karna.

### Bloom Filter

Quickly identify karna ki item definitely absent hai ya potentially present.

### Cache Warming

Traffic aane se pehle popular data cache mein load karna.

### Distributed Cache

Multiple application servers ke liye shared cache.

### Redis

Popular in-memory data store, often used as distributed cache.

---

# 49. Final Interview Answer Template

Agar interviewer caching ke baare mein broad question pooche, tum roughly aise answer kar sakte ho:

```text
"Main caching use karunga frequently accessed aur relatively
stable data ke liye, taaki database load aur latency reduce ho.

Multiple application instances hone ki wajah se main distributed
cache, jaise Redis, prefer karunga instead of only local memory cache.

Read path mein Cache Aside pattern use karunga. Pehle cache check
hogi. Cache hit hone par directly response return hoga. Cache miss
hone par database se data fetch karke cache mein TTL ke saath store
karunga.

Writes ke time database update ke baad related cache key invalidate
karunga, depending on the consistency requirement.

Cache ke liye TTL aur suitable eviction policy jaise LRU/LFU use
karunga.

Cache stampede ko prevent karne ke liye locking/request coalescing
aur TTL jitter use kar sakte hain. Non-existent keys ke repeated
requests ke liye negative caching ya Bloom filter use kar sakte hain.

Hot keys ke liye replication, local cache ya CDN consider karunga.

Finally, cache failure ke case mein application ko controlled
fallback dena chahiye, lekin direct DB fallback se DB overload na ho,
iska protection bhi design karna padega."
```

---

# 50. Final Takeaway

Caching ka core idea simple hai:

```text
                FAST
                 ↑
                 │
User → API → CACHE → Response
                 │
              MISS
                 ↓
                DB
                 ↓
               CACHE
```

Lekin system design mein real challenge ye decide karna hai:

```text
What to cache?
      ↓
Where to cache?
      ↓
How long?
      ↓
When to invalidate?
      ↓
What if cache misses?
      ↓
What if cache fails?
      ↓
What if millions of requests hit one key?
      ↓
What if millions of keys expire together?
      ↓
How much stale data is acceptable?
```

**Yahi actual caching system design hai.**
