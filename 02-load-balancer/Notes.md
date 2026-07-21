# Revision Notes - Load Balancer

Ye file aapke 5-minute pre-interview revision ke liye hai.

### Core Architecture
```mermaid
flowchart LR
    DNS --> L4_LB --> L7_LB --> Servers
```
- **L4 LB:** Fast, IP/Port routing (TCP).
- **L7 LB:** Smart, URL/Cookie routing, SSL Termination (HTTP).

### Crucial Concepts 🏆
- **SPOF Fix:** Use Active-Passive setup (Keepalived / VRRP) or BGP Anycast.
- **Algorithm:** Use **Least Connections** (not just Round Robin).
- **Sticky Sessions:** BAD (causes uneven load). Use central Redis for session state instead.
- **Health Checks:** LB pings servers every 5s to check if they are dead.

### The DSR Trick (Direct Server Return)
```mermaid
flowchart LR
    LB --> |Forward Request| Server
    Server --> |Bypass LB (Direct Response)| Client
```
- **Why:** Ingress traffic is small (16 Gbps), Egress response is huge (80 Gbps). DSR saves the LB from choking on Egress bandwidth.
- **Rule:** SSL Termination MUST happen on the backend if DSR is used.

### Security
- **SYN Cookies:** Protects against TCP SYN Flood DDoS attacks without using RAM.
- **X-Forwarded-For:** LB injects this header so backend knows the client's real IP.
