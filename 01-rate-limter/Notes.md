# Rate Limiter System Design Notes

*Note: The complete, structured System Design document for Distributed Rate Limiter is available in [README.md](file:///c:/Users/dhiraj.singh/Desktop/system-design-30days/01-rate-limter/README.md).*

## Quick Summary Checklist

| Section | Key Takeaways |
| :--- | :--- |
| **Requirements** | 100M DAU, ~120k Peak QPS, < 2-3ms latency, HTTP 429 response, Fail-Open fault tolerance |
| **Back-of-Envelope** | ~5B req/day, ~8-10 GB Redis cluster memory needed |
| **API Design** | `isAllowed(key, endpoint)` -> Returns allowed, limit, remaining, resetTime, retryAfter |
| **Architecture** | Load Balancer -> API Gateway (L1 Cache + Middleware) -> Redis Cluster (L2 Cache) |
| **Data Model** | Redis Hash for Token Bucket (`tokens`, `last_updated`), JSON dynamic rules schema |
| **Hardest Problems** | Concurrency race conditions (solved with Redis Lua), Multi-region latency (token batching) |
| **Trade-offs** | Token Bucket chosen for burst handling & low memory; Redis + Fail-Open for availability |
| **Follow-up Qs** | Multi-tier evaluation, `X-Forwarded-For` spoofing, Dynamic rule reloads |
