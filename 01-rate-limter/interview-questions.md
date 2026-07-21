# Interview Questions: Rate Limiter

**Q1: Hum user ko kaise pehchanenge?**
> **Ans:** Agar user login hai, toh uske *User ID* se (JWT token se). Agar login nahi hai, toh uske *IP Address* se limit lagayenge.

**Q2: Agar Rate Limiter khud down ho jaye toh kya hoga?**
> **Ans:** Hum "Fail-Open" policy lagate hain. Matlab agar Redis ya rate limiter crash ho jaye, toh traffic block karne ki jagah usko server par jaane denge. App slow hogi, par band nahi hogi.

**Q3: User ko kaise pata chalega ki use kab wapas try karna hai?**
> **Ans:** Hum HTTP 429 error ke saath ek header bhejte hain `X-RateLimit-Retry-After: 30`. Iska matlab user ka client (browser/app) 30 seconds wait karega.

**Q4: Race Conditions ko kaise handle karenge?**
> **Ans:** Redis me Lua scripts use karke. Lua script ensure karti hai ki read aur write atomic ho (ek sath ek hi operation ho) taaki 2 users ek sath same token na le lein.

**Q5: Token Bucket vs Leaky Bucket me kya farak hai?**
> **Ans:** Token bucket sudden burst (traffic spikes) ko aaram se handle kar leta hai kyunki tokens pehle se ikhatte hote hain. Leaky bucket requests ko queue me daal kar constant speed se bhejta hai, toh bursts ke time user ko delay/timeout face karna padta hai.
