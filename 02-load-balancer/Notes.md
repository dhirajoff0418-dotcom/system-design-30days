# Load Balancer - Notes (20-Step Format)

*Full detail ke liye [README.md](file:///c:/Users/dhiraj.singh/Desktop/system-design-30days/02-load-balancer/README.md) dekhein.*

1. **Understand Req:** Traffic ko servers me distribute karna.
2. **Functional Req:** L4/L7 support, Health Checks, SSL termination.
3. **Non-Functional:** Ultra-low latency, High Availability.
4. **Capacity:** 1M QPS. 16 Gbps Ingress, 80 Gbps Egress.
5. **HLD:** DNS -> L4 LB -> L7 LB -> App Servers.
6. **Data Model:** Routing Table (Client IP -> Backend IP).
8. **Core:** BGP Router, L4 LB, L7 LB.
9. **Deep Dive:** DSR (Direct Server Return) - Egress bandwidth LB se bypass karna taaki LB network fatne se bache.
13. **Scaling:** Multiple LBs with Anycast IP & ECMP.
14. **Bottlenecks:** SSL decryption is CPU heavy, Egress data.
15. **Failure:** BGP automatically redirects traffic if 1 LB fails.
16. **Trade-offs:** L4 (Fast but dumb) vs L7 (Smart but slow).
17. **Security:** SYN Cookies for DDoS protection.
18. **Monitor:** X-Forwarded-For headers.
20. **Summary:** DSR and L4/L7 combo creates a highly available load balancer.
