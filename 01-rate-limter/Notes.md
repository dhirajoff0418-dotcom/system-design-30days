# Revision Notes - Rate Limiter

Ye file aapke 5-minute pre-interview revision ke liye hai.

### Core Architecture
```mermaid
flowchart LR
    Client --> API_Gateway --> Redis_Cluster
```
- **Where:** Edge / API Gateway.
- **Why:** Protect backend from overload (DDoS, Scrapers).
- **Storage:** Redis (In-Memory, Microsecond latency).

### Algorithm: Token Bucket 🏆
```mermaid
flowchart LR
    Bucket[(Tokens)] --> |Request Takes 1| API
```
- **Why:** Fast, Memory-efficient, allows sudden bursts.
- **Why not Leaky Bucket:** Delays bursty traffic.
- **Why not Sliding Window Log:** Consumes too much RAM.

### Failure Handling
- **Redis Down:** Fail-Open Policy (Let traffic pass).
- **Race Conditions:** Use **Lua Scripts** in Redis to make INCR atomic.

### Scalability
- 60k+ RPS -> Use Redis Sharding with Consistent Hashing.

### Q&A Highlights
- **HTTP Code:** `429 Too Many Requests`.
- **Headers Sent:** `X-RateLimit-Retry-After`.
- **IP spoofing:** Read `X-Forwarded-For` from LB, not from client.
