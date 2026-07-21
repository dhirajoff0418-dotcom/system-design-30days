# Revision Notes - TinyURL

Ye file aapke 5-minute pre-interview revision ke liye hai.

### Core Architecture
```mermaid
flowchart LR
    WriteAPI <--> KGS --> DB
    ReadAPI <--> Redis --> DB
    ReadAPI -.-> Kafka_Analytics
```

### Magic Solution: KGS (Key Generation Service) 🏆
- **Problem:** Runtime par URL ko hash (MD5) karne se 2 link ke same code ban sakte hain (Collision).
- **Solution (KGS):** Ek offline service jo pehle se hi $62^7$ (3.5 Trillion) unique codes bana ke database me rakh leti hai.
- **Scale:** KGS server DB se ek sath 10,000 keys RAM me load kar leta hai taaki DB par load na pade. Agar server crash ho gaya, toh wo 10k keys waste ho jate hain (acceptable tradeoff).

### Storage & Cache
- **Database:** **NoSQL** (DynamoDB/Cassandra). Why? We only need simple `Key -> Value` lookups. SQL JOINs ki zaroorat nahi hai. Scale karna easy hai.
- **Cache:** **Redis**. 80/20 rule. Viral links Redis me rehte hain.
- **Data Cleanup:** Use NoSQL in-built **TTL (Time to Live)** to auto-delete 5-year-old links without heavy DB queries.

### Q&A Highlights
- **Redirect Code:** **HTTP 302 (Found/Temporary)**. Why? Taaki har baar browser server ko hit kare aur hum clicks track (Analytics) kar sakein. 301 use karte toh browser server par wapas nahi aata.
- **Analytics Queue:** Click hote hi Kafka me event daalo aur turant redirect karo. DB write ke liye user ko wait mat karao (Asynchronous).
- **Bloom Filters:** Use it to quickly check if a requested short link even exists before hitting the DB (Prevents malicious cache miss attacks).
