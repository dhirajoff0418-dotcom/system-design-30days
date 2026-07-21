# Day 3: TinyURL (Bade Link ko Chhota Karne Wala)

## 1. Understand Requirements
Hume ek aisi service banani hai jahan user lamba URL daale, aur usko badle me ekdum chhota 7-character ka link mile. Jab koi us chhote link par click kare, toh wo wapas lambe URL par pahunch jaye.

## 2. Functional Requirements
- Bada URL dene par chhota (7 letter) alias banna chahiye.
- Chhote alias par click karne par HTTP redirect hona chahiye (Asli page par jana chahiye).
- Custom alias (jaise `tiny.url/my-name`) ka option bhi hona chahiye.

## 3. Non Functional Requirements
- **Low Latency:** Redirect goli ki tarah fast hona chahiye (<10ms).
- **High Availability:** Redirection kabhi fail nahi hona chahiye.
- **Uniqueness:** 2 alag links ka ek chhota code nahi banna chahiye.

## 4. Capacity Estimation (Maths)
- **Scale:** 100 Million naye links har mahine.
- **Reads (Clicks):** Write ka 100 guna zyada (10 Billion clicks/mahina).
- **QPS:** Write QPS ~40, Read QPS ~4,000 (Peak ~8,000).
- **Storage:** 5 saal ke data ke liye lagbhag 6 Billion records honge. 6 Billion * 600 bytes = ~3.6 TB storage chahiye.

## 5. High Level Design
```mermaid
flowchart TD
    subgraph Read Flow (Jab click karein)
        User[User Click] --> API[Web Server]
        API --> Cache[(Redis Cache)]
        Cache -.-> DB[(Database)]
    end
    subgraph Write Flow (Naya link banayein)
        UserW[User] --> APIW[Web Server]
        APIW --> KGS[Key Generation Service]
        APIW --> DB
    end
```

## 6. Data Model
Hum Key-Value (NoSQL) structure use karenge:
- **Partition Key:** `short_code` (e.g. `aB3x9Zk`)
- **Attributes:** `long_url`, `created_at`, `expires_at`

## 7. API Design
1. `POST /api/v1/shorten` -> Returns `{"short_url": "tiny.url/aB3x9Zk"}`
2. `GET /{short_code}` -> Returns `HTTP 302 Found` with `Location` header.

## 8. Core Components
1. **API Servers:** Jo requests handle karte hain.
2. **KGS (Key Generator Service):** Jo background me karodo unique keys bana kar ready rakhta hai.
3. **Database & Cache:** Link save rakhne ke liye.

## 9. Deep Dive into Important Component (Key Generator Service - KGS)
Hum run-time par hash (MD5) nahi nikalte kyunki usme 2 link ka same code (collision) banne ka darr hota hai. Iski jagah KGS akele background me $62^7$ = 3.5 Trillion unique combinations bana kar DB me rakh leta hai. Jab bhi user aata hai, KGS memory me rakha hua 1 fresh code de deta hai. Isse collision ka chance 0% ho jata hai.

## 10. Database Choice
Hum **NoSQL (DynamoDB / Cassandra)** use karenge. Is application me table me relation banane ki zarurat nahi hai. Sirf `Key` dekar `Value` nikalni hai, jo NoSQL me sabse fast aur scale karne me aasan hota hai.

## 11. Caching Strategy
Hum 80/20 rule par chalenge. 80% traffic viral links par hota hai. Hum aisi hot links ko **Redis** me cache kar lenge taaki DB par load na pade. Redis ke liye ~33 GB RAM chahiye hogi jo easily ho jayega.

## 12. Message Queue
Jab koi user link par click karta hai, hume uska analytics (kis desh se aaya, PC ya mobile etc.) save karna hota hai. Par isse redirection slow ho sakti hai. Isliye hum click data turant ek **Kafka (Message Queue)** me daal dete hain aur user ko redirect kar dete hain. Analytics engine baad me aaram se Kafka se data padhta rehta hai.

## 14. Bottlenecks
Storage jaldi bhar sakti hai. Hum iske liye Lazy Deletion ya NoSQL DB ka **TTL (Time to live)** feature lagayenge jisse expire hue links DB apne aap hata dega.

## 15. Failure Handling
Agar ek KGS server down ho jata hai toh naye link banna nahi rukte kyunki KGS multiple servers par chalta hai aur har server ke paas apne 10,000 unique keys pehle se loaded hote hain.

## 16. Trade-offs
**HTTP 301 vs 302:** Humne 302 (Temporary Redirect) chuna. 301 browser ko bolta hai ki link humesha ke liye yahi hai, toh agli baar wo humare server par aata hi nahi. Par 302 use karne se browser har baar server se puchta hai jisse hum click analytics / tracking aaram se kar pate hain.

## 18. Monitoring & Logging
Malicious log bot lagakar fake links bana sakte hain, isliye rate limiter use karna zaroori hai. Sath me Google Safe Browsing API use karke spam links ko block kiya jayega.

## 20. Final Summary
Hume ek Highly Available TinyURL service banayi jo NoSQL DB se scale hoti hai. KGS ki madad se humne collision ka issue hamesha ke liye khatam kar diya. Redis cache aur Kafka message queue se humne system ko itna fast kar diya hai ki user ko pata bhi nahi chalega ki wo redirect ho raha hai.
