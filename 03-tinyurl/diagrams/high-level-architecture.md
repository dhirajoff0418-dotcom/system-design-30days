# High Level Architecture - TinyURL

Ye diagram dikhata hai ki naya chhota link banana (Write) aur link par click karke redirect hona (Read) kaise kaam karta hai.

```mermaid
flowchart TD
    subgraph Write Flow (Naya link banana)
        UserW[User (Lamba Link deta hai)] --> APIW[Web Server]
        APIW <--> |1. Fetch Unique Key| KGS[KGS - Key Generation Service]
        APIW --> |2. Save `Key: Lamba Link`| DB[(NoSQL Database)]
        APIW -.-> |3. Return Chhota Link| UserW
    end

    subgraph Read Flow (Click karke Redirect hona)
        UserR[User Click Karta hai] --> APIR[Web Server]
        APIR <--> |1. Fast Lookup| Cache[(Redis Cache)]
        Cache -.-> |Cache Miss| DB
        APIR -.-> |2. HTTP 302 Redirect| UserR
    end
```

**Flow Explanation (Simple Hinglish):**
- **Naya Link Banana (Write):** Jab user lamba link deta hai, Web Server **KGS (Key Generation Service)** se ek fresh, anokha (unique) 7-character code mangta hai. Us code aur lambe link ko jod kar Database me save kar leta hai.
- **Redirect Hona (Read):** Jab koi chote link par click karta hai, Web Server sabse pehle **Redis Cache** me dekhta hai (kyunki wo fast hai). Agar wahan nahi milta, toh Database se asli link nikal kar user ko HTTP 302 Redirect de deta hai.
