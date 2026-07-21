# Load Balancer System Design Notes

*Note: The complete, structured System Design document for Load Balancer is available in [README.md](file:///c:/Users/dhiraj.singh/Desktop/system-design-30days/02-load-balancer/README.md).*

## Quick Summary Checklist

| Section | Key Takeaways |
| :--- | :--- |
| **Requirements** | 1M QPS, 16 Gbps Ingress / 80 Gbps Egress, L4/L7 routing, SSL termination, < 0.5ms (L4) latency |
| **Back-of-Envelope** | 10M concurrent TCP connections requires only ~640 MB RAM for state tables |
| **API & Headers** | Management REST API for pools/targets; injects `X-Forwarded-For`, `X-Forwarded-Proto` |
| **Architecture** | BGP/ECMP Router -> L4 LB (DPDK/IPVS) -> L7 LB (Envoy/Nginx) -> Backend Server Pool |
| **Hardest Problems** | Egress bandwidth bottleneck (solved via Direct Server Return DSR), High Availability (Anycast IP + BGP) |
| **Trade-offs** | L4 (Ultra fast, IP-only) vs L7 (Content-aware, TLS termination, higher CPU) |
| **Follow-up Qs** | Active vs Passive health checks, SSL Termination vs Passthrough, SYN Flood protection (SYN Cookies) |
