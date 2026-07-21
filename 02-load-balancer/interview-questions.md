# Interview Questions: Load Balancer

**Q1: Load Balancer ko kaise pata chalta hai ki koi server kharab (dead) ho gaya hai?**
> **Ans:** Load Balancer har thodi der me backend servers ko ek ping (health check) bhejta hai. Agar server 3 baar reply nahi deta, toh LB use dead maan kar traffic bhejna band kar deta hai.

**Q2: Layer 4 aur Layer 7 LB me kya farak hai?**
> **Ans:** Layer 4 fast hota hai kyunki wo sirf IP aur port dekhta hai. Layer 7 smart hota hai kyunki wo pure HTTP message (URL, cookie) ko padh kar route karta hai (par thoda CPU zyada leta hai).

**Q3: Agar Load Balancer khud crash ho jaye toh kya hoga (Single Point of Failure)?**
> **Ans:** Hum ek akela LB nahi lagate. Hum DNS (Anycast) aur BGP routing use karte hain jiske aage multiple LBs hote hain. Agar ek LB marta hai, toh router automatically traffic dusre active LB par bhej deta hai.

**Q4: Sticky Sessions kya hain aur inka nuksaan kya hai?**
> **Ans:** Sticky session ka matlab LB ek user ko hamesha ek hi server par bhejega. Nuksaan ye hai ki traffic ka load unequal (barabar nahi) hota. Ek server par heavy users aa sakte hain aur wo crash ho sakta hai.

**Q5: Direct Server Return (DSR) kyu zaroori hai?**
> **Ans:** Kyunki server ka response size aane wali request se bohot bada hota hai (e.g. 80 Gbps). Agar itna data LB se wapas jayega toh LB ka network block ho jayega. DSR se backend direct user ko reply karta hai aur LB ko bypass kar deta hai.
