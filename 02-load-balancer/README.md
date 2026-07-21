# Day 2: Load Balancer (System ka Traffic Manager)

## 1. Kya hai ye? (What is it?)
Socho ek bank me 4 cashier baithe hain. Agar ek badi line banegi aur guard har naye bande ko us counter par bhejega jo free hai, toh kaam fatagat hoga. 
**Load Balancer** ussi guard ki tarah kaam karta hai. Ye users ki request ko alag-alag servers me baat (distribute kar) deta hai.

---

## 2. Kyu chahiye ye? (Why do we need it?)
- **Crash se bachne ke liye**: Ek akele server par sara load daloge toh wo hang ho jayega.
- **Server down ho toh bhi app chalu rahe (High Availability)**: Agar 4 me se 1 server jal gaya, toh Load Balancer bache hue 3 servers ko kaam de dega. User ko pata bhi nahi chalega.
- **Speed badhane ke liye**: Kaam barabar bat-ta hai toh speed fast milti hai.

---

## 3. Kaise kaam karta hai? (How does it work?)

```mermaid
flowchart TD
    User1[User 1] --> LB[Load Balancer]
    User2[User 2] --> LB
    User3[User 3] --> LB
    
    subgraph Servers
    LB -->|Bhej diya| S1[Server 1 - Healthy]
    LB -->|Bhej diya| S2[Server 2 - Healthy]
    LB -.-x|Mat bhejo| S3[Server 3 - Kharab / Dead]
    end
```

**Step-by-step process:**
1. User se request seedha Load Balancer par aati hai (User ko nahi pata peeche kitne server hain).
2. Load Balancer check karta hai ki kaunsa server free hai ya kiski baari hai.
3. Wo request us server ko de deta hai.
4. Server result wapas Load Balancer ko deta hai, aur LB use User tak pahuncha deta hai.

---

## 4. Traffic baat-te kaise hain? (Algorithms)
Load Balancer kaunsa rule laga ke traffic baant-ta hai? Sabse famous 2 rules hain:
1. **Round Robin (Sabki Baari Aayegi)**: 1st request Server A ko, 2nd Server B ko, 3rd Server C ko, aur fir wapas Server A ko. Simple math!
2. **Least Connections (Jo Sabse Vella Hai)**: Jiska server abhi sabse kam logo ko handle kar raha hai, naya banda usi ko de do.

---

## 5. Trade-offs (Kise chune aur kyu?)
Har system design me fayde aur nuksaan (trade-offs) hote hain. Load Balancer me options hain:
1. **Hardware vs Software**: Pehle log badi badi hardware machines kharidte the (bahot mehngi). Aajkal **Software Load Balancers** (jaise Nginx, HAProxy, AWS ALB) use hote hain kyunki ye saste hain aur cloud par easily scale ho jate hain.
2. **Layer 4 vs Layer 7**: 
   - Agar aapko goli jaisi speed chahiye aur aapko message padhne ki zaroorat nahi hai, toh **Layer 4** chuno.
   - Agar aapko smart routing karni hai (jaise mobile users ko alag server par bhejna hai), toh **Layer 7** chuno. Isme thodi speed kam hoti hai kyunki ise message padhna padta hai.
   - *Best Practice*: Badi companies dono ka combo use karti hain (Aage Layer 4, peeche Layer 7).

---

## 6. System Design (Interview Data)
- **Traffic**: 1 Million requests har second (1M QPS).
- **Kitne Load Balancer?**: Ek akele Load Balancer par bhi load aa sakta hai, isliye hum multiple load balancers lagate hain, jinke aage **DNS** (jaise Google map par pin) traffic ko distribute karta hai.

---

## 7. Interview Q&A (Simple language me)

**Q1: Load Balancer ko kaise pata chalta hai ki koi server kharab (dead) ho gaya hai?**
> **Ans:** Load Balancer har 5 second me backend servers ko ek chotu sa ping/message bhejta hai (isey **Health Check** bolte hain). Agar server ne 3 baar fail/reply nahi kiya, toh LB use dead maan leta hai aur wahan traffic bhejba band kar deta hai.

**Q2: Layer 4 aur Layer 7 Load Balancer me kya farak hai?**
> **Ans:** 
> - **Layer 4**: Bahot fast hota hai. Ye sirf IP address aur Port dekh kar packet aage bhej deta hai (Andha traffic manager).
> - **Layer 7**: Thoda smart hota hai. Ye message ko padh sakta hai aur link/URL ke hisaab se traffic bhejta hai. Jaise agar URL `/images` hai toh Photo wale server pe bhejega, aur `/video` hai toh Video wale server pe.

**Q3: Sticky Session kya hota hai?**
> **Ans:** Socho aap ek e-commerce site par ho aur aapne Server A par login kiya. Agar agli request Server B par chali gayi, toh aap logout ho jaoge. Sticky Session matlab Load Balancer ek user ko hamesha ek hi server (jaise Server A) par bhejega.
