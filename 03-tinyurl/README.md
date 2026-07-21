# Day 3: TinyURL (Bade Link ko Chhota Karne Wala)

## 1. Kya hai ye? (What is it?)
Kabhi apne dost ko koi YouTube ya Amazon ka link bheja hai jo 5 line lamba hota hai? Bohot ajeeb lagta hai na? 
**TinyURL** ya **Bit.ly** ek aisi machine hai jisme aap apna bohot bada link dalo, aur wo aapko ekdum chota sa (sirf 7 characters ka) link de dega. Jaise `https://tiny.url/aB3x9Zk`. Jab bhi koi us chote link par click karega, toh wo apne aap wapas us bade wale asali page par pahunch jayega.

---

## 2. Kyu chahiye ye? (Why do we need it?)
- **Posh lagta hai**: Share karne mein aasaan aur saaf dikhta hai.
- **Character Limit**: Twitter (X) jaise apps me words ki limit hoti hai, lamba link daloge toh kuch aur likh hi nahi paoge.
- **Tracking (Jasoosi)**: Chote link se hum ye gin sakte hain ki kitne logo ne is link par click kiya hai.

---

## 3. Kaise kaam karta hai? (How does it work?)

System me 2 kaam hote hain: Ek naya chhota link banana (Write), aur dusra jab koi click kare toh usko asli page par le jana (Read).

### A. Naya Link Banana (Shorten)
```mermaid
flowchart TD
    User[User (Bada Link deta hai)] --> Web[Web Server]
    Web --> |Bada link save karo| DB[(Database)]
    Web --> |Chota link return karo| User
```

### B. Link par click karne par (Redirect)
```mermaid
flowchart TD
    Click[Koi chote link par click karta hai] --> Web[Web Server]
    Web --> |Fast check karo| Redis[(Redis / Cache)]
    Web --> |Redis me nahi mila toh DB me dekho| DB[(Database)]
    Web --> |Asli Bada Link mil gaya| Redirect[User ko asli page par le jao]
```

**Step-by-step process:**
1. Aap lamba link dete ho.
2. System ek naya 7 letters ka random code (jaise `aB3x9Zk`) banata hai.
3. Database me ek entry banata hai: `aB3x9Zk` = `bada_link.com/photo/123`.
4. Jab koi user us chote link par click karta hai, system database me check karta hai ki `aB3x9Zk` ka asli roop kya hai, aur user ko wahan bhej (redirect kar) deta hai.

---

## 4. Badi Problem aur uska Jugaad (Interview Focus)

**Problem**: Hum chota 7-character ka link kaise banayein jo **kabhi bhi same na ho (collide na kare)**? 
Agar 2 logo ne alag-alag link dale aur dono ko same chota code mil gaya toh kalesh (confusion) ho jayega!

**Jugaad (Solution): Key Generation Service (KGS)**
Hum run-time (jab user aata hai) par naya code nahi banate. Humara ek alag system hota hai (KGS) jo pehle se hi akele baith kar karodo-arbo 7-letter ke random codes bana kar ek bucket me bhar leta hai.
Jab bhi user naya link mangta hai, KGS chup-chap bucket se ek fresh code utha kar de deta hai. Isse kabhi koi code duplicate nahi hota aur system goli ki tarah fast chalta hai.

---

## 5. Trade-offs (Kise chune aur kyu?)
Har system design me fayde aur nuksaan (trade-offs) hote hain. TinyURL me options hain:
1. **Key Generation (KGS) vs Hashing (MD5)**: Run-time par link ko chhota karne (MD5 hashing) se kabhi-kabhi 2 link ka same code ban sakta hai (collision). KGS pehle se hi unique codes bana ke rakhta hai, isliye **KGS best hai** (koi takkar nahi, goli jaisi speed).
2. **NoSQL vs SQL Database**: SQL me tables ko aapas me jodna (join) padta hai jo is app me zaruri nahi hai. Humne **NoSQL** chuna kyunki hume sirf ek simple Key (`aB3x9Zk`) aur Value (`bada_link.com`) store karni hai, jo NoSQL me fastest hota hai.
3. **HTTP 301 vs 302 Redirect**: 301 aapke server ka load bachata hai (kyunki browser yaad kar leta hai). Par humne **302 chuna** taaki hum har click ko gin sakein (Analytics track kar sakein).

---

## 6. System Design (Numbers)
- **Maths**: 62 characters hote hain (a-z, A-Z, 0-9). Agar 7 length ka code banayein toh $62^7$ = 3.5 Trillion (arab) unique codes ban sakte hain. Ye next 3000 saal tak khatam nahi honge!
- **Database kaunsa?**: Hum **NoSQL Database** (jaise DynamoDB) use karte hain. Kyunki hume sirf ek simple cheez dhundni hoti hai: "Is code ka lamba link kya hai?". SQL wali table/relation ki zaroorat hi nahi.

---

## 7. Interview Q&A (Simple language me)

**Q1: HTTP 301 aur HTTP 302 Redirect me kya farak hai?**
> **Ans:** 
> - **301 (Permanent)**: Browser ko bolta hai "Bhai, lamba link humesha ke liye yehi hai, yaad kar le". Agli baar user click karega toh humare server par nahi aayega, direct chala jayega. Isse humara server bach jata hai.
> - **302 (Temporary)**: Browser ko bolta hai "Abhi ke liye ye link hai". Agli baar click karne par browser wapas humare server se puchega. **Hum 302 use karte hain**, kyunki hume click count karna hota hai (Analytics) ki kitne logo ne link khola!

**Q2: Cache (Redis) kyu lagate hain?**
> **Ans:** Duniya ke 80% log kuch viral links par hi click karte hain (Jaise kisi celebrity ka link). Hum un viral links ko Redis memory me rakh lete hain taaki database par baar-baar na jana pade aur click karte hi micro-seconds me page khul jaye.
