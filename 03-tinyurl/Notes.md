# TinyURL - Quick Revision (Hinglish)

*Pura detail padhne ke liye [README.md](file:///c:/Users/dhiraj.singh/Desktop/system-design-30days/03-tinyurl/README.md) check karein.*

## Short Notes

- **Kya hai?** Lamba URL daalo, chhota 7 character ka URL (jaise `tiny.url/aB3x9Zk`) le lo.
- **Kyu chahiye?** Lamba link share karne me ajeeb lagta hai aur characters ki limit kha jata hai (jaise Twitter par).
- **Trick (KGS):** Hum user ke aane ka wait nahi karte. Humara KGS (Key Generation Service) pehle se hi bucket bhar ke 7-letter ke random code bana ke rakh leta hai aur fat-fat baant-ta hai.
- **Database:** NoSQL (DynamoDB ya Cassandra) use karte hain, kyunki sirf Simple Key-Value read/write karna hota hai.
- **Redirect (301 vs 302):** Hum **HTTP 302 (Temporary)** use karte hain taaki har click par hum click count (analytics) track kar sakein.
- **Cache:** Viral links ko hum Redis me save rakhte hain taaki speed fast mile.
