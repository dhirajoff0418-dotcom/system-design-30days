# System Design: Distributed Rate Limiter

## 1. Problem & Requirements

### What it does
A Rate Limiter throttles incoming network traffic to protect services from abuse, cascading failures, denial-of-service (DoS) attacks, resource starvation, and unexpected billing spikes. It evaluates each request against predefined limit rules and either allows it to proceed or rejects it with an HTTP `429 Too Many Requests` status code.

### Scale & Scope
- **Traffic Volume**: 100 Million Daily Active Users (DAU), 5 Billion requests/day (~120k Peak QPS).
- **Deployment**: Distributed architecture across multiple API Gateway instances and multi-region data centers.
- **Scope**: Serves as a centralized API Gateway middleware protecting downstream microservices.

### Functional Requirements
1. **Accurate Throttling**: Limit requests per user ID, IP address, API Key, or endpoint based on defined time windows (e.g., 100 requests per minute).
2. **Standard Error Responses**: Return HTTP `429 Too Many Requests` with metadata headers (`Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`).
3. **Dynamic Rule Configuration**: Support multi-tier limits (Free, Premium, Enterprise) and configurable rules per endpoint without restarting gateway services.
4. **Configurable Key Scope**: Support rate limiting by IP (unauthenticated requests), User ID (authenticated users), or API Key (B2B integrations).

### Non-Functional Requirements
1. **Low Latency**: Overhead introduced must be minimal (< 2-3 milliseconds) to avoid degrading API response times.
2. **High Availability & Reliability**: The rate limiter itself must be highly available and tolerate node failures.
3. **Fault Tolerance (Graceful Degradation / Fail-Open)**: If the rate limiter service or cache cluster goes down, traffic should default to "Fail-Open" to keep critical services accessible.
4. **Distributed Accuracy**: Rate tracking must be consistent across multiple gateway nodes without severe race conditions.

---

## 2. Back-of-Envelope Numbers

### Traffic Calculations
- **Daily Active Users (DAU)**: $100\text{ Million}$
- **Average Requests per User**: $50\text{ requests/day}$
- **Total Requests / Day**: $100\text{M} \times 50 = 5\text{ Billion requests/day}$
- **Average QPS**: $\frac{5,000,000,000}{86,400\text{ seconds}} \approx 57,870\text{ QPS} \approx 58\text{k QPS}$
- **Peak QPS**: $2 \times \text{Average QPS} \approx 116,000 \approx 120\text{k QPS}$

### Memory Calculations
Assuming a **Sliding Window Counter** or **Token Bucket** stored in an in-memory cache like **Redis**:

- **Key Format**: `rate_limit:<user_id>:<endpoint>`
  - Key size: $\sim 40\text{ bytes}$
- **Value Fields**:
  - `tokens` / `count`: Integer ($8\text{ bytes}$)
  - `last_updated` / `window_start`: Timestamp ($8\text{ bytes}$)
  - Redis metadata overhead per key: $\sim 150\text{ bytes}$
- **Total Memory per active key**: $\sim 200\text{ bytes}$
- **Active User Keys in Memory**: Assuming $20\%$ of DAU are active in any 1-minute window ($20\text{M users}$):
  $$\text{Memory Required} = 20,000,000 \text{ keys} \times 200 \text{ bytes} \approx 4,000,000,000 \text{ bytes} \approx 4 \text{ GB}$$
- Adding $100\%$ buffer for overhead, replication, and peak spikes $\implies$ **$\sim 8\text{ GB to } 10\text{ GB}$ Redis cluster memory** is sufficient.

### Bandwidth Calculations
- **Header Overhead**: $\sim 100\text{ bytes}$ added to HTTP response headers.
- **Cache Read/Write Traffic**: $120\text{k QPS} \times 200\text{ bytes per payload} \approx 24\text{ MB/s}$ internal Redis bandwidth. Highly manageable on modern standard cloud infrastructure.

---

## 3. API Design

### 1. Internal Middleware Interface
The Rate Limiter middleware evaluates incoming HTTP requests before routing them downstream.

```typescript
interface RateLimitRequest {
  key: string;            // e.g., "user_12345" or "ip_192.168.1.1"
  endpoint: string;       // e.g., "/api/v1/checkout"
  cost?: number;          // Default is 1 request unit
}

interface RateLimitResult {
  allowed: boolean;       // true if request passes, false if throttled
  limit: number;          // Total requests allowed in window
  remaining: number;      // Remaining requests in current window
  resetInSeconds: number; // Seconds until window resets
  retryAfterSeconds?: number; // Seconds user must wait if blocked
}

function isAllowed(req: RateLimitRequest): RateLimitResult;
```

### 2. External HTTP Headers Response
When a client sends a request to the API Gateway:

#### Allowed Request (HTTP Status `200 OK`)
```http
HTTP/1.1 200 OK
Content-Type: application/json
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 42
X-RateLimit-Reset: 1672531200
```

#### Rate Limited Request (HTTP Status `429 Too Many Requests`)
```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json
Retry-After: 18
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1672531200

{
  "error": "Too Many Requests",
  "message": "Rate limit exceeded. Try again in 18 seconds.",
  "retry_after": 18
}
```

---

## 4. High-Level Architecture

```mermaid
flowchart TD
    Client[Client / Mobile App / Web] -->|HTTP Request| LB[Load Balancer / Ingress]
    LB --> GW1[API Gateway Node 1]
    LB --> GW2[API Gateway Node 2]
    
    subgraph Rate Limiter Middleware
        GW1 --> RL1[Rate Limiter Library]
        GW2 --> RL2[Rate Limiter Library]
        
        RL1 <-->|Local L1 Cache| Mem1[In-Memory Cache]
        RL2 <-->|Local L1 Cache| Mem2[In-Memory Cache]
    end

    subgraph Centralized Storage Layer
        RL1 <-->|Atomic Lua Scripts| Redis[(Redis Cluster Master/Replica)]
        RL2 <-->|Atomic Lua Scripts| Redis
    end

    subgraph Configuration Management
        CS[Config Service / S3] -->|Push Rules Updates| GW1
        CS -->|Push Rules Updates| GW2
    end

    GW1 -->|Request Allowed| ServiceA[Downstream Microservice A]
    GW2 -->|Request Allowed| ServiceB[Downstream Microservice B]
    
    GW1 -.->|Request Blocked 429| Client
    GW2 -.->|Request Blocked 429| Client
```

### Component Roles

1. **Client**: Mobile/Web apps or 3rd-party services sending API calls.
2. **Load Balancer (ALB / Nginx)**: Distributes incoming HTTP traffic evenly across API Gateway instances.
3. **API Gateway Nodes (Envoy / Custom Go Services)**: Intercepts all traffic. Houses the Rate Limiter middleware component.
4. **Local L1 Cache (Memory/LRU)**: Caches active rate limiting rules and token bucket pre-allocations to reduce Redis network round-trips.
5. **Centralized Redis Cluster (L2 Cache)**: High-performance, distributed key-value store holding counter/timestamp data across nodes using Redis Cluster with Master-Replica replication.
6. **Rules Configuration Service**: Manages rate limit configurations (e.g., dynamic JSON files in S3/Etcd with CDC/webhooks to push rule updates to Gateways).
7. **Downstream Microservices**: Protected backend services that receive valid traffic only after passing the rate limiter.

---

## 5. Data Model

### Redis In-Memory Data Structures

#### Option A: Token Bucket Data Model (Redis Hash)
- **Key**: `rl:token_bucket:<user_id>:<endpoint>`
- **Fields**:
  - `tokens`: Current token count (float/int)
  - `last_updated`: Unix timestamp of last request (milliseconds)

```json
Key: "rl:token_bucket:usr_99812:/api/v1/search"
Hash Fields: {
  "tokens": "78.5",
  "last_updated": "1721560000123"
}
```

#### Option B: Sliding Window Counter Data Model (Redis Hash / String Counters)
Uses two window counters (previous window and current window) to compute sliding weighted averages.

- **Current Window Key**: `rl:sw:<user_id>:<endpoint>:<current_minute_epoch>`
- **Previous Window Key**: `rl:sw:<user_id>:<endpoint>:<prev_minute_epoch>`
- **Value**: Integer count (TTL set to $2 \times \text{window size}$)

### Rules Engine Data Schema (JSON)

```json
{
  "domain": "api.example.com",
  "rules": [
    {
      "rule_id": "rule_free_tier_global",
      "scope": "user_id",
      "tier": "free",
      "endpoint": "*",
      "limit": 100,
      "window_seconds": 60
    },
    {
      "rule_id": "rule_search_endpoint",
      "scope": "user_id",
      "tier": "free",
      "endpoint": "/api/v1/search",
      "limit": 10,
      "window_seconds": 60
    },
    {
      "rule_id": "rule_ip_unauthenticated",
      "scope": "ip",
      "tier": "anonymous",
      "endpoint": "/api/v1/auth/login",
      "limit": 5,
      "window_seconds": 60
    }
  ]
}
```

---

## 6. Deep Dive on Hardest Problems & Bottlenecks

### 1. Race Conditions in Distributed Environments
When multiple gateway nodes concurrently check and increment counters in Redis for the same key, a standard **Read-Then-Write** pattern leads to race conditions:

```
Node A reads count = 99 (limit = 100)
Node B reads count = 99 (limit = 100)
Node A increments count = 100, allows request
Node B increments count = 100, allows request  <-- BOTH ALLOWED (Rate limit exceeded!)
```

#### Solution: Atomic Execution via Redis Lua Scripts
Executing counter checks and updates inside an atomic Redis Lua script ensures execution single-threaded isolation:

```lua
-- KEYS[1]: rate limit key
-- ARGV[1]: max_tokens
-- ARGV[2]: refill_rate (tokens/sec)
-- ARGV[3]: current_timestamp (sec)
-- ARGV[4]: requested_tokens

local key = KEYS[1]
local max_tokens = tonumber(ARGV[1])
local refill_rate = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local requested = tonumber(ARGV[4])

local data = redis.call("HMGET", key, "tokens", "last_updated")
local tokens = tonumber(data[1])
local last_updated = tonumber(data[2])

if not tokens then
    tokens = max_tokens
    last_updated = now
else
    local delta = math.max(0, now - last_updated)
    tokens = math.min(max_tokens, tokens + delta * refill_rate)
    last_updated = now
end

if tokens >= requested then
    tokens = tokens - requested
    redis.call("HMSET", key, "tokens", tokens, "last_updated", last_updated)
    redis.call("EXPIRE", key, math.ceil(max_tokens / refill_rate))
    return {1, math.floor(tokens)} -- Allowed
else
    return {0, math.floor(tokens)} -- Throttled
end
```

---

### 2. Multi-Region Geo-Distributed Synchronization & Latency
If API Gateways operate across US-East, EU-Central, and AP-South, sending network calls to a single centralized Redis cluster adds $100-200\text{ms}$ cross-region latency.

#### Solution Options:
1. **Local Batch Pre-allocation (Token Batching)**:
   - Each API Gateway instance requests a batch of tokens (e.g., 20 tokens at a time) from central Redis.
   - The Gateway checks requests locally against its batch. When local tokens run low, it fetches another batch.
   - *Trade-off*: Slightly less granular accuracy if a node dies with unspent tokens, but reduces Redis network QPS by $90\%+$ and eliminates cross-region latency.
2. **Eventual Consistency / Asynchronous Sync**:
   - Count locally in regional Redis, sync counters asynchronously across regions using CRDTs or stream batch updates.

---

### 3. Hotspot Keys (Stampede Effect on Popular Endpoints/Users)
A sudden viral spike (or DDoS on a specific target) causes high throughput concentrated on a single Redis key/shard.

#### Solution:
- **Two-tier Caching (L1 Local Memory + L2 Redis Cluster)**:
  - Cache blocked users locally in the API Gateway instance memory (e.g., for 5 seconds). Subsequent blocked requests fail fast locally without hitting Redis.
- **Consistent Hashing & Redis Sharding**: Distribute keys evenly across Redis cluster nodes.

---

## 7. Trade-offs & Algorithm Analysis

### Algorithm Comparison Matrix

| Algorithm | Pros | Cons | Best Use Case |
| :--- | :--- | :--- | :--- |
| **Token Bucket** | Handles bursts well, memory efficient, simple to parameterize. | Race conditions without Lua; hard to adjust burst parameters for all APIs. | General API Gateways, Microservice protection (Chosen). |
| **Leaky Bucket** | Smooths out traffic rate (constant output flow), predictable backend load. | Bursts of valid traffic are delayed/queued; high memory if queues fill. | E-commerce checkout, payment processors. |
| **Fixed Window** | Extremely simple, low memory footprint (integer counter). | Edge-of-window traffic spikes (2x quota allowed around boundary). | Simple rate limits where strict precision isn't critical. |
| **Sliding Window Log**| 100% accurate, no boundary issues. | Heavy memory consumption (stores timestamp log for every single request). | Low-volume, high-security APIs (e.g., login attempts). |
| **Sliding Window Counter**| Smooths boundary spikes, highly memory efficient. | Approximates window overlap (assumes uniform distribution over previous window). | High-scale APIs requiring smooth throttling. |

### Architectural Decisions Chosen

1. **Token Bucket + Lua Scripts over Sliding Window Log**:
   - **Why**: Extremely low memory consumption ($\sim 200\text{ bytes}$ vs megabytes for logs under high QPS) while maintaining high accuracy and burst handling capability.
2. **Centralized Redis with Fail-Open Strategy**:
   - **Why**: High availability of backend services is prioritized over $100\%$ strict throttling enforcement. If Redis experiences partial outages, rate limit failure defaults to letting traffic pass while triggering high-severity alerts.

---

## 8. Follow-Up Interview Questions & Answers

### Q1: How do you handle multi-tier rate limiting (e.g., IP limit AND User ID limit AND Endpoint limit)?
> **Answer**: Evaluate limits hierarchically using a short-circuit chain:
> 1. Check IP-level global limit (blocks brute force attacks before authentication).
> 2. Check User-ID/API Key limit (enforces tier boundaries).
> 3. Check Endpoint-specific limit (protects expensive database routes like `/search` or `/export`).
> If any rule fails, the request is immediately rejected with `429`.

---

### Q2: How do you prevent clients from spoofing IP addresses via `X-Forwarded-For` headers?
> **Answer**: Never trust client-supplied HTTP headers directly. Only read `X-Forwarded-For` headers stripped and appended by untrusted external load balancers. Restrict header inspection to trusted ingress Proxies/Load Balancers that explicitly override or append real client IP addresses.

---

### Q3: What happens if a client bursts millions of requests in a single second?
> **Answer**: Token Bucket natively absorbs bursts up to the defined bucket capacity $B$. If the burst exceeds $B$, excess tokens are immediately rejected. Additionally, L1 local gateway cache traps repeat blocked calls for $N$ seconds to prevent Redis CPU saturation.

---

### Q4: How would you notify users/developers when they hit rate limits?
> **Answer**: Return `429 Too Many Requests` status code with `Retry-After` (seconds until token availability) and standard headers `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset`. Provide developer dashboard metrics and optional webhooks when $80\%$ and $100\%$ of quota is reached.

---

### Q5: How do you roll out dynamic rule updates without zero-downtime restarts?
> **Answer**: Store rules in a central dynamic repository (e.g., Etcd, Consul, or S3). API Gateways subscribe to rule change notifications (via Pub/Sub or polling with ETag). Gateways reload the dynamic rules in-memory atomically using dynamic pointer swaps without dropping active HTTP connections.
