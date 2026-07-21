# Day 1: Rate Limiter (System ki Traffic Police)

## 1. Understand Requirements
Hume ek server-side API Rate Limiter banana hai. Agar koi user ya hacker ek limit se zyada API call karta hai, toh usko block karna hai taaki humara server safe rahe.

## 2. Functional Requirements
- Har user ki ek API limit honi chahiye (e.g. 10 requests / second).
- Limit cross hone par user ko `HTTP 429 Too Many Requests` error milna chahiye.

## 3. Non Functional Requirements
- **Low Latency:** Rate limiter bohot fast hona chahiye (1-2 milliseconds me check kare).
- **High Availability:** Rate limiter hamesha chalna chahiye.
- **Accuracy:** Limit exact honi chahiye.

## 4. Capacity Estimation (Maths)
- **Traffic:** Agar 10 Crore (100 Million) users roz 50 request karte hain, toh Total = 5 Billion API calls daily.
- **QPS:** ~60,000 Queries Per Second.
- **Memory:** Har user ka data store karne me 200 bytes lagte hain. 10 Crore users = ~20 GB RAM. (Redis Cluster aaram se handle kar lega).

## 5. High Level Design
```mermaid
flowchart TD
    User --> |Request| API_Gateway[API Gateway / Rate Limiter]
    API_Gateway --> |Check Limit| Redis[(Redis Cache)]
    API_Gateway --> |Allowed| App[App Server]
    API_Gateway --> |Blocked| Error[Error 429]
```

## 6. Data Model
Hum Key-Value structure use karenge:
- **Key:** `rate_limit:user_id:12345`
- **Value:** `{ "tokens": 5, "last_updated": 1721560000 }`

## 7. API Design
System ka ek chota internal function hoga:
`isAllowed(user_id, api_endpoint)` -> Returns True or False.

## 8. Core Components
1. **API Gateway:** Jo saari traffic intercept karta hai.
2. **Rules Cache:** Rate limit ke rules (jaise free tier ke 10 req, premium ke 100 req) memory me save rakhta hai.
3. **Redis Counter:** Jo actual count track karta hai.

## 9. Deep Dive into Important Component (Token Bucket Algorithm)
Hum **Token Bucket** algorithm use karenge. 
Socho ek balti me 10 sikke (tokens) hain. Har second 1 sikka dalta hai. User ko jab bhi request karni hoti hai, wo 1 sikka nikalta hai. Agar balti khali hai, toh request block. Ye burst traffic ko aaram se sambhal leta hai.

## 10. Database Choice
Hum SQL use nahi karenge kyunki wo slow hai. Hum **Redis (In-Memory Database)** use karenge. Iski speed micro-seconds me hoti hai jo rate limiter ke liye perfect hai.

## 11. Caching Strategy
Rate limit ke rules (JSON configuration) ko bar bar database se mangne ki jagah hum unhe L1 (Local memory) cache me rakh lenge.

## 13. Scaling
Ek Redis server 60k QPS handle nahi kar payega. Isliye hum **Redis Cluster** banayenge jisme data ko alag-alag shards me baant diya jayega (Consistent Hashing ke through).

## 14. Bottlenecks
- Race Conditions: 2 request ek hi millisecond me aane par Redis me data corrupt ho sakta hai. Isey solve karne ke liye hum Redis me **Lua Scripts** lagate hain jo atomicity (ek baar me ek execution) ensure karti hai.

## 15. Failure Handling (Kharab hone par kya hoga?)
Hum **Fail-Open Policy** rakhenge. Agar Redis ya Rate Limiter server crash ho jata hai, toh hum traffic ko block nahi karenge, sabko jaane denge. App slow hogi but band nahi hogi.

## 16. Trade-offs
**Token Bucket vs Leaky Bucket:** Humne Token bucket chuna kyunki Leaky bucket achanak aane wale spikes (bursts) ko turant queue me delay kar deta hai. Token bucket bursts ko fast pass karta hai aur memory kam khata hai.

## 17. Security
Hackers IP spoofing (IP address badal ke aana) kar sakte hain. Isliye hum hamesha trusted Load Balancer dwara add kiye gaye `X-Forwarded-For` header pe hi bharosa karte hain.

## 18. Monitoring & Logging
Jab bhi 429 Error aaye, toh hum metrics Grafana me bhejenge. Agar kisi IP se bar-bar 429 aa raha hai, toh use permanently firewall se block kar denge.

## 19. Future Improvements
Client-side rate limiting (taaki user ka app apne aap request delay karde bina server tak aaye).

## 20. Final Summary
Hume ek highly available, low-latency Rate Limiter banaya. Humne Redis aur Token Bucket ka combination use kiya, aur race conditions ko Lua scripts se block kiya. Ye kisi bhi tech giant level traffic (60k+ QPS) ko sambhalne ke liye ready hai.
