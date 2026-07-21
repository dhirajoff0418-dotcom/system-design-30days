# Rate Limiter - Notes (20-Step Format)

*Full detail ke liye [README.md](file:///c:/Users/dhiraj.singh/Desktop/system-design-30days/01-rate-limter/README.md) dekhein.*

1. **Understand Req:** API requests ko specific limit tak rokna.
2. **Functional Req:** Limit hone par HTTP 429 error bhejba.
3. **Non-Functional:** Low Latency, High Availability.
4. **Capacity:** 60,000 QPS. Storage = 20 GB (Redis ke liye kafi hai).
5. **HLD:** User -> API Gateway -> Redis.
6. **Data Model:** Key: User ID -> Value: Token aur Timestamp.
7. **API:** `isAllowed(user_id)`.
8. **Core:** API Gateway, Redis Cache.
9. **Deep Dive:** Token Bucket algorithm (Balti me sikke, bursts easily handle hote hain).
10. **Database:** Redis (Super fast, in-memory).
11. **Cache:** Local cache me Rate limit rules.
13. **Scaling:** Redis Cluster via Consistent Hashing.
14. **Bottlenecks:** Race conditions ko rokne ke liye Lua Scripts in Redis.
15. **Failure:** Fail-open policy (agar Redis crash ho jaye, sabko aane do).
16. **Trade-offs:** Token Bucket vs Leaky Bucket (Token Bucket fast aur memory-efficient hai).
17. **Security:** Proxy IP spoofing handle karna (`X-Forwarded-For`).
18. **Monitor:** Grafana dashboards for 429 metrics.
20. **Summary:** Redis aur Token Bucket ka use karke 60k+ QPS handle kiya.
