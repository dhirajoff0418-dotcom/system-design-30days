# High Level Architecture - Rate Limiter

Ye diagram dikhata hai ki Rate Limiter kahan baitha hota hai aur request ko kaise handle karta hai.

```mermaid
flowchart TD
    User[User / Client] --> |1. API Request| API_Gateway[API Gateway / Rate Limiter]
    
    subgraph Rate Limiter Component
    API_Gateway --> |2. Check Counter| Redis[(Redis Cache)]
    Redis -.-> |Return Token Count| API_Gateway
    end
    
    API_Gateway --> |3a. Limit Ke Andar (Tokens Baki Hain)| Server[App Server]
    Server --> |4a. Success Response| User
    
    API_Gateway --> |3b. Limit Cross (0 Tokens)| Error[HTTP 429 Error]
    Error -.-> |4b. Blocked Response| User
```

**Flow Explanation (Simple Hinglish):**
1. User se API request seedha API Gateway par aati hai (Server tak nahi jati).
2. API Gateway turant Redis me check karta hai ki is user ki balti (bucket) me tokens bache hain ya nahi.
3. Agar tokens hain, toh request App Server tak jayegi aur kaam pura hoga.
4. Agar tokens nahi hain, toh Gateway wahi se request block karke `HTTP 429 Too Many Requests` wala error wapas phek dega.
