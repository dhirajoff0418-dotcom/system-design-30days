# Interview Questions: TinyURL

**Q1: HTTP 301 aur HTTP 302 Redirect me kya farak hai? Aur aap kaunsa use karenge?**
> **Ans:** 301 permanent hota hai (browser cache kar leta hai), 302 temporary hota hai (browser hamesha server se puchta hai). Hum **302** use karenge taaki hum clicks ki ginti (analytics track) kar sakein.

**Q2: Agar database me 3.6 TB data bhar gaya, purane links ko delete kaise karoge?**
> **Ans:** Hum background me job chala kar check nahi karenge kyu ki wo slow hota hai. Hum NoSQL database ka in-built feature **TTL (Time to Live)** use karenge. Database khud 5 saal purane records background me bina cost ke delete kar dega.

**Q3: KGS (Key Generation Service) ka kya fayda hai over MD5 Hashing?**
> **Ans:** Agar hum run-time par MD5 hash banayenge, toh 2 links ka same chhota code aa sakta hai (collision). Use fix karne me time lagta hai. KGS pehle se hi offline unique codes bana ke ready rakhta hai, jisse collision ka chance 0% ho jata hai aur speed goli jaisi milti hai.

**Q4: Tumhara KGS agar khud crash ho gaya toh kya naye link banna band ho jayenge?**
> **Ans:** Nahi. KGS server hamesha 10,000 keys apne memory (RAM) me pre-load rakhta hai. Agar ek KGS mar bhi jaye, toh load balancer dusre active KGS server par bhej dega jiske paas apne alag 10,000 keys ready honge.

**Q5: Analytics (Clicks track karna) kaise handle karenge taaki redirection slow na ho?**
> **Ans:** Redirect ko rok kar database update nahi karenge. Hum click ka data turant ek message queue (**Kafka**) me daal denge aur user ko redirect kar denge. Analytics engine aaram se piche Kafka se data padh kar dashboard update karta rahega.
