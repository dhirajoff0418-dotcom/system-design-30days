# Day 2: Load Balancer (System ka Traffic Manager)

## 1. Understand Requirements
Hume ek reverse-proxy Load Balancer banana hai jo aane wale hazaro users ke traffic ko piche baithe multiple application servers me baant de taaki koi ek server crash na ho.

## 2. Functional Requirements
- HTTP aur TCP/UDP dono traffic handle karna.
- Kharab (Dead) servers ko identify karna aur unpar traffic bhejna band karna.
- SSL/TLS connection ko LB par hi handle karna taaki backend servers ka load kam ho.

## 3. Non Functional Requirements
- **Low Latency:** Delay ekdum kam hona chahiye (Layer 4 ke liye <0.5ms, Layer 7 ke liye <2ms).
- **High Availability (99.999%):** LB khud kabhi band nahi hona chahiye. No Single Point of Failure.

## 4. Capacity Estimation (Maths)
- **Traffic:** 1 Million Requests Per Second (1M QPS).
- **Network Bandwidth:** Aane wala data (Ingress) = 16 Gbps. Jaane wala data (Egress) = 80 Gbps (Kyunki response hamesha bada hota hai).
- **Memory (RAM):** 10 Million active connections yaad rakhne ke liye sirf ~640 MB memory lagegi.

## 5. High Level Design
```mermaid
flowchart LR
    Client --> DNS[Anycast DNS / Router]
    DNS --> L4[Layer 4 Load Balancer]
    L4 --> L7[Layer 7 Load Balancer]
    L7 --> Servers[Backend App Servers]
```

## 6. Data Model (Routing Table)
In-memory ek hash table hoti hai jo Client ke connection ko Backend server se jodti hai.
`Client IP:Port -> Backend IP:Port`

## 8. Core Components
1. **Network Router (BGP/ECMP):** Jo traffic ko alag-alag LBs me baanta hai.
2. **Layer 4 LB:** Jo sirf IP/Port dekh kar fast route karta hai.
3. **Layer 7 LB:** Jo URL, cookie, headers padh kar smart routing karta hai.
4. **Health Checker Daemon:** Jo baar-baar servers ko ping karke unka health check karta hai.

## 9. Deep Dive into Important Component (Direct Server Return - DSR)
Kyunki Egress bandwidth bohot heavy hoti hai (80 Gbps), LB network fat sakta hai. Isey rokne ke liye hum **DSR (Direct Server Return)** use karte hain. 
Isme LB traffic backend ko bhej deta hai, par backend apna response wapas LB ko nahi deta, wo direct User ko apna response bhej deta hai! Isse LB ka load 80% kam ho jata hai.

## 13. Scaling
Hum sirf 1 LB nahi rakhte, hum multiple LBs rakhte hain aur ek "Anycast IP" aur hardware ECMP router ka use karte hain taaki traffic in saare LBs me barabar bat jaye.

## 14. Bottlenecks
Egress Bandwidth (Outbound data) hamesha LB network interface (NIC) ka bottleneck ban jata hai jise DSR theek karta hai. SSL decryption me CPU bohot zyada use hota hai.

## 15. Failure Handling (SPOF)
Agar ek LB crash ho jata hai, toh BGP protocol apne aap detect karke traffic dusre active LB par redirect kar deta hai. Client ko pata bhi nahi chalta. 

## 16. Trade-offs
**Layer 4 vs Layer 7:** Layer 4 goli jaisa fast hai par dumb hai (routing rules nahi laga sakte). Layer 7 smart hai par thoda slow hai. Badi companies dono ko line me lagati hain.

## 17. Security
LB SYN-Flood (DDoS) attack rokne ke liye OS level par **SYN Cookies** enable karta hai. Ye RAM allocate tab tak nahi karta jab tak user verify na ho jaye.

## 18. Monitoring & Logging
LB har request ke aage `X-Forwarded-For` header lagata hai taaki backend ko asli user ka IP address pata chal sake.

## 20. Final Summary
Hume ek highly available, ultra-fast Load Balancer banaya jo DSR aur L4/L7 architecture ka best combo use karta hai. Isme Health Checks hain jo system ko hamesha zinda rakhte hain aur ye DDoS attacks se bhi safe hai.
