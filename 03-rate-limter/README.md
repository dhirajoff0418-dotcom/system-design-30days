# Day 1: Rate Limiter (System ki Traffic Police)

## 1. Kya hai ye? (What is it?)
Socho ek toll plaza hai. Agar saari gaadiya ek saath aa jayein, toh bhayankar jam lag jayega. Isliye toll barrier lagaya jata hai jo ek baar mein ek limit mein hi gaadiyo ko jaane deta hai. 
**Rate Limiter** bilkul waisa hi hai. Ye humare server par aane wali requests ko control karta hai taaki server crash na ho.

*Example:* "Aap 1 minute me sirf 10 baar login try kar sakte ho."

---

## 2. Kyu chahiye ye? (Why do we need it?)
- **Spam/Hackers rokne ke liye**: Koi bot lagakar 1 second me 1 lakh baar password guess na kar paye. (Brute force attack).
- **Server ko bachane ke liye**: Agar achanak se bohot saare users aa jayein (jaise sale ke time), toh server down na ho jaye.
- **Paise bachane ke liye**: Agar aap paid API use kar rahe ho (jaise Google Maps), toh limit cross hone par extra bill na aaye.

---

## 3. Kaise kaam karta hai? (How does it work?)

```mermaid
flowchart TD
    User[User ka Mobile/Laptop] --> |1. API Request| RL[Rate Limiter]
    RL --> |2. Check Limit| Redis[(Redis Cache)]
    
    RL --> |Limit Ke Andar Hai| Server[Backend Server]
    Server --> |Success Response| User
    
    RL --> |Limit Cross Ho Gayi!| Error[Error 429: Too Many Requests]
    Error --> User
```

**Step-by-step process:**
1. User request bhejta hai.
2. Rate limiter check karta hai ki is user ne pichle 1 minute me kitni request bheji hain (Ye data Redis naam ke fast memory me store hota hai).
3. Agar limit cross nahi hui, toh request server tak jayegi.
4. Agar limit cross ho gayi, toh turant **"429 Too Many Requests"** error wapas bhej dega aur user ko wait karne bolega.

---

## 4. Kaunsa Logic (Algorithm) use hota hai?
Interview me ye zarur puchte hain. Sabse famous aur simple hai **Token Bucket**.

### Token Bucket (Ek balti aur sikke)
Socho ek balti (bucket) hai jisme maximum 10 sikke (tokens) aa sakte hain.
- Har 1 second mein, balti mein 1 naya sikka dalta hai.
- Jab bhi user request karta hai, 1 sikka balti se nikal liya jata hai.
- Agar balti khali hai (0 sikke), toh user ki request reject ho jayegi.

```mermaid
flowchart LR
    Bucket((Bucket\nMax: 10 Tokens))
    Timer[Har 1 sec me 1 token add hota hai] --> Bucket
    UserRequest[New Request] -->|Take 1 Token| Bucket
    
    Bucket -->|Token Mila| Allow[Request Allowed]
    Bucket -->|Token Nahi Mila| Drop[Request Dropped]
```

---

## 5. Trade-offs (Kise chune aur kyu?)
Har system design me fayde aur nuksaan (trade-offs) hote hain. Rate Limiter me options hain:
1. **Token Bucket (Humne ye chuna)**: Ye ek dum se aane wale traffic (bursts) ko handle kar leta hai aur isme memory bohot kam lagti hai. APIs ke liye best hai.
2. **Leaky Bucket**: Ye queue me requests ko ek constant speed se nikalta hai. Bursts handle nahi kar pata (requests delay ho jati hain).
3. **Fixed Window**: Bahot simple hai par "boundary" par problem deta hai (matlab 1 minute khatam hone par aur agle minute shuru hone par double traffic aa sakta hai).

Humne **Token Bucket** isliye chuna kyunki ye fast hai, memory kam khata hai aur achanak aane wale user traffic ko rokta nahi, smooth rakhta hai.

---

## 6. System Design (Interview Data)
Agar interview me numbers puchen toh:
- **Traffic**: Agar roj 10 Crore (100M) users hain, aur har user din me 50 request karta hai.
- **Maths**: 5 Billion requests daily = ~60,000 requests per second (QPS).
- **Storage**: Rate limiter data store karne ke liye **Redis** use karte hain kyunki wo RAM me chalta hai (Super fast!). Sirf kuch GB (approx 4-8 GB) memory me kaam ho jayega.

---

## 7. Interview Q&A (Simple language me)

**Q1: Hum user ko kaise pehchanenge?**
> **Ans:** Agar user login hai, toh uske *User ID* se. Agar login nahi hai, toh uske *IP Address* se limit lagayenge.

**Q2: Agar Rate Limiter khud down ho jaye toh kya hoga?**
> **Ans:** Hum "Fail-Open" system banate hain. Matlab agar traffic police wala behosh ho jaye, toh rasta block mat karo, logo ko jaane do. Server thoda load lega, par user ka kaam nahi rukega.

**Q3: User ko kaise pata chalega ki use kab wapas try karna hai?**
> **Ans:** Hum error ke saath ek header bhejte hain `Retry-After: 30`. Iska matlab user ka app 30 seconds wait karega.
