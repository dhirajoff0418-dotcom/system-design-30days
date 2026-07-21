# System Design Interview Guide: Load Balancer

Ek Load Balancer hazaro servers ke beech traffic batata (distribute) karta hai taaki koi ek server crash na ho. Ye Highly Available systems ki neev (foundation) hai.

---

## 1. Problem Statement

### What problem are we solving?
Jab traffic badhta hai toh ek akele server par CPU/RAM full ho jata hai. Agar wo server crash hua, toh puri website down (downtime). Hume ek traffic police chahiye jo aane wali requests ko alag-alag zinda servers par route kare.

### Why does this problem exist?
- Users ki ginti har saal badhti hai.
- Servers hardware fail ho sakte hain.
- App deployment ke time zero-downtime chahiye.

### Real-world examples
- **Amazon.com**: Sale ke time par 10x traffic increase handle karna.
- **Netflix**: Video streaming ka heavy bandwidth distribute karna.

---

## 2. Requirement Gathering

**Interviewer:** "Design a highly available Load Balancer."

**Candidate:** "Kaunse layer ka traffic handle karna hai? Layer 4 (TCP/UDP) ya Layer 7 (HTTP/HTTPS)?"
**Interviewer:** "Dono ka combo chahiye."

**Candidate:** "SSL termination kahan hogi? LB pe ya backend server pe?"
**Interviewer:** "LB par, taaki backend servers pe CPU load na pade."

**Candidate:** "Traffic scale kitna hoga?"
**Interviewer:** "Amazon AWS jaisa, 1 Million QPS."

---

## 3. Capacity Estimation

- **Traffic:** 1 Million QPS.
- **Ingress (Aane wala data):** Request size ~2KB $\times$ 1M = 2 GB/sec = **16 Gbps**.
- **Egress (Jaane wala data):** Response hamesha bada hota hai. Video/HTML size ~10KB $\times$ 1M = 10 GB/sec = **80 Gbps**.
- **Concurrent Connections:** Agar ek connection 10 seconds tak khula rehta hai, toh $10 \times 1M$ = 10 Million active TCP connections.
- **Memory (RAM):** 1 TCP connection ka metadata ~64 bytes. 10M $\times$ 64 = ~640 MB RAM (Bohot kam hai).

*Why it matters?* Egress bandwidth bohot zyada hai (80 Gbps). Ek aam Network Interface Card (NIC) itna data handle nahi kar payega. Isse hume baad me DSR (Direct Server Return) jaisa concept sochna padega.

---

## 4. High Level Design

```mermaid
flowchart TD
    Client[User] --> DNS[Anycast DNS / BGP Router]
    
    subgraph Edge
    DNS --> L4[Layer 4 Load Balancer]
    L4 --> L7[Layer 7 Load Balancer]
    end
    
    subgraph Data Center
    L7 --> Web1[Web Server 1]
    L7 --> Web2[Web Server 2]
    L7 -.-> Web3[Dead Server]
    end
```

### Component Breakdown:
1. **Anycast DNS / BGP:** Ek IP par traffic ko nearest data center ke LB tak pahunchata hai.
2. **Layer 4 LB:** IPs aur ports dekhta hai (super fast).
3. **Layer 7 LB:** URL paths `/video` aur cookies padhta hai (smart routing).

---

## 5. Request Flow

```mermaid
sequenceDiagram
    participant Client
    participant LB
    participant Backend
    participant HealthCheck

    loop Every 5s
        HealthCheck->>Backend: GET /health
        Backend-->>HealthCheck: HTTP 200 OK
    end

    Client->>LB: GET /api/data (TCP Handshake)
    LB->>LB: Decrypt SSL (SSL Termination)
    LB->>LB: Run Algorithm (e.g. Least Conn)
    LB->>Backend: Forward Request (X-Forwarded-For)
    Backend-->>LB: Return Data
    LB-->>Client: HTTP 200 OK
```

---

## 6. Data Model (Routing Table)

Load balancer ka apna koi database nahi hota, but uski memory me ek Hash Table (Routing table) banti hai.

| Client IP : Port | Backend IP : Port | State | Time |
| :--- | :--- | :--- | :--- |
| 104.22.x.x:5432 | 192.168.1.10:80 | Established | 12:00:00 |

*Tradeoff:* Ye stateful hai. Agar LB restart ho gaya, toh sab connections toot jayenge. 

---

## 7. Configuration Design

Nginx ya HAProxy me API nahi hoti, config files hoti hain:

```nginx
upstream backend_servers {
    least_conn;               # Algorithm
    server 10.0.0.1:80 weight=3;
    server 10.0.0.2:80;
}
```

---

## 8. Deep Dive (Algorithms)

Load Balancer ke main algorithms:

### Option 1: Round Robin
Baari-baari sabko request do (S1, S2, S3, S1...).
- **Pros:** Simple.
- **Cons:** Agar S1 slow hai, tab bhi usko request milti rahegi jab tak crash na ho jaye.

### Option 2: Least Connections (The Winner 🏆)
Us server ko request do jiske paas abhi sabse kam active users hain.
- **Why?** Ye perfectly load balance karta hai, chahe ek server slow ho ya fast.

### Option 3: IP Hash
Client ke IP address ka hash nikalo, aur us hash ke hisaab se server chuno.
- **Why?** Isse ek user humesha same server par jata hai (Sticky Sessions).

### Option 4: Consistent Hashing
Agar hum caching servers use kar rahe hain, toh Consistent hashing use karte hain taaki naya server add hone par pura system rebalance na ho.

---

## 9. Design Decisions

- **Why Hardware vs Software LB?** Hardware (F5 Networks) mehnga hota hai. Software (Nginx/HAProxy) sasta, scalable, aur cloud-native hai.
- **Why Layer 4 + Layer 7 together?** L4 speed deta hai. L7 intelligence deta hai (jaise `/images` URL ko Image server par bhejna). Ek badi company dono layer ko mix karti hai.
- **Why Health Checks?** Bina health check ke LB andha (blind) hota hai aur mare hue server par request bhej kar user ko error de sakta hai.

---

## 10. Alternatives Comparison

| Feature | Layer 4 LB | Layer 7 LB | DNS Load Balancing |
| :--- | :--- | :--- | :--- |
| **Speed** | Extremely Fast (Microseconds) | Slow (Milliseconds) | Fastest (Done locally) |
| **Routing** | Blind (IP/Port only) | Smart (URLs, Headers, Cookies) | Round-robin IPs |
| **SSL Termination** | No (Pass-through) | Yes | No |
| **When to use?** | Gaming servers, DB scaling | APIs, Web Apps, Microservices | Global traffic routing |

---

## 11. Scaling Journey

1. **DNS Load Balancing:** Sabse sasta. Godaddy me 2 IPs daal do.
2. **Single Nginx:** Traffic badha, Reverse proxy lagaya. (SPOF ban gaya).
3. **Active-Passive (Keepalived):** 2 Nginx lagaye. Agar 1st fail hua, toh IP shift ho kar 2nd par chala gaya.
4. **Anycast BGP + ECMP:** Google level. Ek hi IP duniya me har jagah publish kardi. Router (Hardware) usko 100s of LBs par baant raha hai.

---

## 12. Failure Analysis

| Problem | Detection | Recovery | Tradeoff |
| :--- | :--- | :--- | :--- |
| **LB Crash (SPOF)** | Keepalived VRRP fails | Backup LB immediately takes over the Virtual IP (VIP). | All active TCP connections will break momentarily. |
| **Backend Server Crash** | Health Check returns 500 or Timeouts | Remove server from the active pool. | Ongoing requests to that server will fail. |
| **Egress Network Choke** | NIC hits 100 Gbps limit | Use **DSR (Direct Server Return)**. | DSR makes architecture complex. SSL termination has to happen at the backend. |

---

## 13. Security

- **SSL Termination:** Encryption keys LB par secure rehti hain, backend par nahi.
- **DDoS / SYN Flood:** Hackers aadhi-adhuri TCP request bhej kar RAM bhar dete hain. LB iske liye **SYN Cookies** use karta hai jisme bina RAM use kiye connection verify hota hai.
- **WAF:** Layer 7 LB WAF (Web App Firewall) ki tarah act karke SQL Injection block karta hai.

---

## 14. Monitoring

- **Metrics:** `5xx` error rates, Backend Latency, Active connections per server.
- **Logging:** `X-Forwarded-For` header me client ka asli IP daalkar backend ko bhejte hain (Warna backend ko lagega saari requests LB se hi aa rahi hain).

---

## 15. Production Optimizations

- **DSR (Direct Server Return):** LB sirf request leta hai (16 Gbps). Backend apna heavy response (80 Gbps) direct user ko deta hai (bina LB par wapas aaye).
- **Connection Keep-Alive:** LB backend ke sath connections open rakhta hai (TCP handshake ka time bachta hai).
- **HTTP/2 Multiplexing:** Ek connection ke andar hazaro parallel requests.

---

## 16. Interview Follow-up Questions (30 Q&A)

**Q1: What happens if the Load Balancer dies?**
> We use Active-Passive setups with VRRP (Keepalived). If the active LB dies, the backup LB takes over the Virtual IP in milliseconds.

**Q2: What if 1 million users are on the LB, and it crashes. Does the Backup LB know about them?**
> No. The connection state table is lost. All 1 million users will experience a broken connection and their browsers will automatically retry and connect to the new LB.

**Q3: How do we prevent losing connection state?**
> We can sync the state table between the Active and Passive LBs (e.g., pfSync in HAProxy), but it adds network overhead.

**Q4: Why not just use DNS Load Balancing?**
> DNS caching! If a server dies, we remove its IP from DNS, but users' ISPs and browsers cache DNS for hours. They will keep hitting the dead IP.

**Q5: What is Anycast?**
> Anycast allows multiple machines across the world to share the exact same IP address. BGP routes the user to the physically closest machine.

**Q6: What is ECMP?**
> Equal-Cost Multi-Path. A network router trick to distribute packets across multiple paths (multiple LBs) equally.

**Q7: Explain Direct Server Return (DSR).**
> Normally, request: Client -> LB -> Server, response: Server -> LB -> Client. In DSR, response: Server -> Client. It saves the LB's outbound bandwidth from choking.

**Q8: Can we do SSL termination on the LB if we use DSR?**
> No! Because to encrypt the response, the LB needs to see the response. In DSR, the response bypasses the LB. So SSL must be handled by the backend servers.

**Q9: What are Sticky Sessions (Session Affinity)?**
> When the LB ensures that User A always gets routed to Server 1. 

**Q10: Why are Sticky Sessions bad?**
> They create uneven load (hotspots). If a "whale" user (doing heavy work) stays on Server 1, Server 1 dies. Also, if Server 1 dies, the user loses their session.

**Q11: What's the alternative to Sticky Sessions?**
> Store session data in a centralized Redis cluster. The LB routes requests to ANY server, and the server fetches the user's session from Redis.

**Q12: Layer 4 vs Layer 7?**
> L4 (Transport - TCP/UDP) is fast, blind routing. L7 (Application - HTTP) is slower but can route based on URLs, cookies, and headers.

**Q13: How does a Layer 7 LB know what's inside an HTTPS packet?**
> It performs SSL Termination. It holds the SSL certificate, decrypts the packet, reads the URL, and forwards it to the backend (usually over plain HTTP inside the private VPC).

**Q14: How does the backend know the user's real IP address?**
> The LB modifies the request and adds the `X-Forwarded-For: <Client IP>` HTTP header.

**Q15: What is Active vs Passive Health Check?**
> Active: LB periodically sends a ping/GET request to the server. Passive: LB just watches normal traffic; if it sees too many 500 errors from a server, it marks it dead.

**Q16: How do you add a new server without downtime?**
> Add the server to the pool but give it a weight of 0 initially. Then slowly increase the weight (warm-up) so its caches can fill up before taking full traffic.

**Q17: What is connection draining?**
> When removing a server, the LB stops sending *new* requests to it, but lets the *existing* requests finish. Once zero active connections remain, the server is safely removed.

**Q18: What is a SYN Flood attack?**
> Hackers send millions of TCP SYN packets but never complete the handshake, filling up the server's RAM with half-open connections.

**Q19: How does the LB survive a SYN Flood?**
> Using **SYN Cookies**. Instead of allocating RAM for the half-open connection, the LB mathematically encodes the state into the SYN-ACK sequence number and waits for the client to prove they are real.

**Q20: Why do we need Weighted Round Robin?**
> Not all servers are equal. A server with 64GB RAM should receive more traffic than a server with 16GB RAM. We assign a higher weight to the bigger server.

**Q21: How do you handle WebSocket connections?**
> WebSockets are long-lived TCP connections. The LB must not timeout these connections and must ensure it doesn't try to load-balance a single open WebSocket across different servers.

**Q22: Is HAProxy Layer 4 or Layer 7?**
> It can do both, depending on how you configure it (TCP mode vs HTTP mode).

**Q23: What is the "Thundering Herd" problem on LB restart?**
> When an LB restarts, thousands of idle keep-alive connections drop simultaneously, causing clients to reconnect instantly, creating a massive spike on the LB and backend. Jitter/Backoff helps.

**Q24: Can the LB cache responses?**
> Yes. Varnish or Nginx can cache HTTP GET responses. If 100 users ask for the same image, the LB serves 99 from cache, saving the backend.

**Q25: What happens if the Health Check fails but the server is actually fine?**
> (False positive). This can happen if the health check API is complex (e.g., it checks the DB). The LB will mark it dead, reducing capacity. Keep health checks simple and fast.

**Q26: What is Consistent Hashing in LB?**
> Used for caching servers. If you add or remove a server, only $1/N$ of the cache keys are remapped, instead of all keys (which happens in normal modulo hashing).

**Q27: How does AWS ELB (Elastic Load Balancer) scale infinitely?**
> Under the hood, AWS ELB is not one server. It is an auto-scaling group of LBs. DNS dynamically returns more IP addresses as the load increases.

**Q28: Why do microservices use internal Load Balancers?**
> So Service A can talk to multiple instances of Service B without hardcoding IPs. (Service Mesh like Istio / Envoy does this).

**Q29: How do you rate limit at the Load Balancer?**
> Nginx has `limit_req` modules. It can use algorithms like Token Bucket per IP address.

**Q30: How much CPU does SSL Termination take?**
> A lot. Doing cryptographic math is expensive. Some hardware LBs use dedicated SSL offload ASIC chips to do this instantly without touching the main CPU.

---

## 17. Trade-offs Summarized

- **L4 vs L7:** L4 is blazing fast but lacks routing logic. L7 can route via URL but uses more CPU for decryption.
- **Hardware vs Software LB:** Hardware is faster and has ASICs for SSL, but is super expensive and rigid. Software is flexible, cloud-ready, and cheap.
- **DNS vs LB:** DNS is free and geographically smart but has caching issues (slow failover). LBs have instant failover but act as a bottleneck.

---

## 18. Final Architecture

```mermaid
flowchart TD
    Client --> DNS[Anycast DNS / Route53]
    DNS --> ECMP[Hardware ECMP Router]
    
    subgraph L4 LB Tier (Nginx/HAProxy)
        ECMP --> L4_1[L4 LB Node 1]
        ECMP --> L4_2[L4 LB Node 2]
    end
    
    subgraph L7 LB Tier (Envoy)
        L4_1 --> L7_1[L7 LB Node 1]
        L4_2 --> L7_2[L7 LB Node 2]
    end
    
    subgraph App Tier & Caching
        L7_1 --> S1[App Server 1]
        L7_1 --> Redis[(Shared Redis State)]
        L7_2 --> S2[App Server 2]
    end
    
    S1 -.-> |DSR Bypass| Client
```

---

## 19. Revision Notes (Cheat Sheet)

Check the [notes.md](./notes.md) file for a 1-page quick revision before interviews.

---

## 20. Key Learnings

- **Interview Trap:** Don't just say "Load Balancer". Specify whether it's L4 or L7 and *why*.
- **Scale Mindset:** Always remember that a single LB is a Single Point of Failure (SPOF). You must mention Active-Passive or Anycast BGP.
- **DSR is the secret sauce:** Mentioning Direct Server Return (DSR) to solve Egress bottlenecks will instantly impress a Senior Engineer.
