# TinyURL - Notes (20-Step Format)

*Full detail ke liye [README.md](file:///c:/Users/dhiraj.singh/Desktop/system-design-30days/03-tinyurl/README.md) dekhein.*

1. **Understand Req:** Lamba URL do, 7-character chhota URL lo.
2. **Functional Req:** URL shortening aur 301/302 redirection.
3. **Non-Functional:** Highly available, fast redirect.
4. **Capacity:** 100M writes/month. Storage = 3.6 TB (5 years).
5. **HLD:** Client -> Web Server -> KGS/Redis -> DB.
6. **Data Model:** NoSQL (Partition Key: short_code).
7. **API:** `POST /shorten`, `GET /{short_code}`.
8. **Core:** Web Server, KGS, Cache, NoSQL DB.
9. **Deep Dive:** KGS (Key Generation Service) offline karodo keys bana ke rakhta hai, isse run-time pe koi collision (takkar) nahi hoti aur speed fast rehti hai.
10. **Database:** NoSQL (DynamoDB) kyunki SQL ki complexity ki zaroorat nahi.
11. **Cache:** Redis 80/20 rule ke hisaab se viral links ko memory me rakhta hai (33 GB).
12. **Message Queue:** Kafka - click analytics handle karne ke liye (redirection speed ko slow kiye bina).
14. **Bottlenecks:** Storage limit. Solve: TTL on NoSQL.
15. **Failure:** Agar KGS fail ho, toh load balancer dusre zinda KGS par bhej dega (Har KGS ke memory me pre-loaded keys hote hain).
16. **Trade-offs:** 302 Redirect (humne chuna) vs 301. 302 se analytics aur tracking milti hai. KGS vs MD5 (KGS me zero collision hai).
18. **Monitor:** Rate limit for spam URLs.
20. **Summary:** KGS + NoSQL + Redis + Kafka banaate hain ek super-fast aur scalable TinyURL system.
