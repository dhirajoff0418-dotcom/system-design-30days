# System Design: Load Balancer

## 1. Problem & Requirements

### What it does
A Load Balancer (LB) acts as a single reverse proxy entry point that accepts incoming network traffic and distributes it efficiently across a pool of backend application servers. It prevents any single server from becoming a bottleneck, optimizes resource utilization, minimizes request latency, and guarantees high availability by automatically bypassing unhealthy servers.

```
                  ┌───> Backend Server 1 (Healthy)
                  │
Client ───> Load Balancer ───> Backend Server 2 (Healthy)
                  │
                  └───x Backend Server 3 (UNHEALTHY - Bypassed)
```

### Scale & Scope
- **Traffic Volume**: 1 Million Requests Per Second (QPS) / 10 Gbps to 100 Gbps network bandwidth.
- **Backend Scale**: Distributes traffic across 1,000+ backend application instances across multiple Availability Zones (AZs).

### Functional Requirements
1. **Multi-Layer Load Balancing**:
   - **Layer 4 (L4 - Transport)**: Fast packet-level routing based on IP addresses and TCP/UDP ports.
   - **Layer 7 (L7 - Application)**: Smart content-aware routing based on HTTP headers, URIs, cookies, and SSL/TLS SNI.
2. **Routing Algorithms**: Support Round Robin, Weighted Round Robin, Least Connections, IP Hash, and Consistent Hashing.
3. **Health Checking**: Continuously monitor backend health via active ping/HTTP probes and remove failed nodes automatically.
4. **SSL/TLS Termination**: Offload cryptographic SSL/TLS handshake processing from backend application servers.
5. **Session Stickiness**: Support binding a client's requests to a specific backend server via cookies or client IP.

### Non-Functional Requirements
1. **Ultra-Low Latency**: Latency overhead must be under **$< 0.5\text{ms}$ for L4** and **$< 2\text{ms}$ for L7**.
2. **High Availability (99.999% uptime)**: No Single Point of Failure (SPOF) using active-active infrastructure.
3. **Throughput & Scalability**: Scale horizontally to handle millions of active concurrent TCP connections.

---

## 2. Back-of-Envelope Numbers

### Traffic & Throughput Calculations
- **Total Request Volume**: $1,000,000\text{ requests/second (1M QPS)}$
- **Average Request Payload Size**: $2\text{ KB}$ (HTTP Headers + Body)
- **Average Response Payload Size**: $10\text{ KB}$

$$\text{Ingress Bandwidth (Incoming)} = 1,000,000 \times 2\text{ KB} = 2\text{ GB/sec} = 16\text{ Gbps}$$

$$\text{Egress Bandwidth (Outgoing)} = 1,000,000 \times 10\text{ KB} = 10\text{ GB/sec} = 80\text{ Gbps}$$

> **Key Insight**: Response traffic (Egress) is **5x heavier** than incoming traffic (Ingress). This is why techniques like **Direct Server Return (DSR)** are used at Layer 4!

### Memory Estimation (L4 Stateful Connection Table)
- **Active Concurrent TCP Connections**: $10\text{ Million connections}$
- **Stateful Connection Entry Size**: Source IP, Source Port, Destination IP, Destination Port, Protocol, Assigned Backend IP $\approx 64\text{ bytes}$
- **Total Memory Required**:
  $$10,000,000 \text{ connections} \times 64 \text{ bytes} \approx 640 \text{ MB}$$

*Extremely low memory usage per load balancer node! CPU and Network I/O are the primary bottlenecks, not RAM.*

---

## 3. API & Configuration Design

### Administrative Management API

#### 1. Create a Backend Server Pool
```http
POST /v1/pools
Content-Type: application/json

{
  "name": "payment-service-pool",
  "algorithm": "least_connections",
  "health_check": {
    "protocol": "HTTP",
    "path": "/health",
    "interval_seconds": 5,
    "timeout_seconds": 2,
    "unhealthy_threshold": 3
  }
}
```

#### 2. Register Target Servers to a Pool
```http
POST /v1/pools/pool_123/targets
Content-Type: application/json

{
  "targets": [
    { "ip": "10.0.1.50", "port": 8080, "weight": 5 },
    { "ip": "10.0.1.51", "port": 8080, "weight": 10 }
  ]
}
```

### Data Flow (L7 Header Injection)
When forwarding HTTP requests downstream, the Load Balancer appends standard proxy headers:

```http
X-Forwarded-For: 203.0.113.195
X-Forwarded-Proto: https
X-Forwarded-Port: 443
```

---

## 4. High-Level Architecture

### Simple Overview Diagram

```mermaid
flowchart LR
    Client[Clients] --> DNS[Anycast DNS / BGP Router]
    DNS --> L4[L4 Load Balancers\nFast Packet Router]
    L4 --> L7A[L7 Load Balancer A\nHTTP/SSL Gateway]
    L4 --> L7B[L7 Load Balancer B\nHTTP/SSL Gateway]
    L7A --> App1[Server 1]
    L7A --> App2[Server 2]
    L7B --> App3[Server 3]
```

### Detailed Component Roles

```mermaid
flowchart TD
    Client[Clients] --> Router[BGP Router / ECMP]
    
    subgraph L4 Layer - Packet Dispatcher
        Router --> L4_1[L4 Node 1 IPVS/DPDK]
        Router --> L4_2[L4 Node 2 IPVS/DPDK]
    end

    subgraph L7 Layer - Application Gateway
        L4_1 --> L7_1[L7 Node Envoy/Nginx]
        L4_2 --> L7_2[L7 Node Envoy/Nginx]
    end

    subgraph Monitoring & Health
        Health[Health Checker Daemon] -.->|Probe /health| AppPool
    end

    subgraph App Server Pool
        AppPool[Backend Application Servers]
        L7_1 --> AppPool
        L7_2 --> AppPool
    end
```

1. **BGP Router with ECMP (Equal-Cost Multi-Path)**: Spreads incoming packets across multiple L4 load balancer nodes using hardware routers.
2. **L4 Load Balancers (e.g., Maglev / IPVS / DPDK)**: Decodes layer 4 (IP & Port) TCP packets ultra-fast without parsing HTTP payloads. Routes packets to L7 nodes.
3. **L7 Load Balancers (e.g., Envoy / Nginx)**: Handles TLS termination, URL path-based routing, cookie session stickiness, and HTTP request rewriting.
4. **Health Checker Daemon**: Periodically probes backend servers. If a server fails 3 consecutive health checks, it updates the routing table to exclude it.
5. **Backend Application Servers**: Statutory stateless application containers/VMs processing application logic.

---

## 5. Data Model & Routing Tables

### 1. Connection Tracking Table (L4 State Memory)
An in-memory hash table mapping incoming 5-tuple client connections to assigned backend server IPs:

| Client IP : Port | Protocol | Virtual VIP : Port | Assigned Backend IP | Timestamp |
| :--- | :---: | :--- | :--- | :--- |
| `198.51.100.4:52110` | TCP | `104.18.2.1:443` | `10.0.1.42:8080` | `1721560000` |
| `198.51.100.9:49122` | TCP | `104.18.2.1:443` | `10.0.1.43:8080` | `1721560005` |

### 2. Consistent Hashing Ring (for Statefulness)

```mermaid
flowchart TD
    Ring(("Hash Ring (0 to 2^32 - 1)"))
    Ring --- NodeA["Server A (Hash 1000)"]
    Ring --- NodeB["Server B (Hash 5000)"]
    Ring --- NodeC["Server C (Hash 9000)"]
```

- When adding or removing a backend server, consistent hashing ensures only $\frac{1}{N}$ of active keys are re-mapped, preventing massive session loss.

---

## 6. Deep Dive on Hardest Problems & Bottlenecks

### 1. The Egress Bandwidth Bottleneck & Direct Server Return (DSR)
In traditional proxy mode, both request traffic ($2\text{ GB/s}$) and response traffic ($10\text{ GB/s}$) pass through the Load Balancer. The outgoing response traffic saturates the LB's network interface cards (NICs).

```mermaid
flowchart LR
    Client[Client] -->|1. Request| LB[L4 Load Balancer]
    LB -->|2. Forward Request| Backend[Backend Server]
    Backend -->|3. Direct Response Bypasses LB| Client
```

#### How Direct Server Return (DSR) Works:
1. The L4 Load Balancer receives the packet (Dest IP = Load Balancer Virtual IP `VIP`).
2. The Load Balancer modifies **only the Destination MAC Address** to point to the selected backend server, leaving the Destination IP as `VIP`.
3. The Backend server has a **Loopback Interface (`lo`) configured with the `VIP`**.
4. The Backend server processes the request and sends the HTTP response **directly to the Client's IP** using its own gateway, bypassing the Load Balancer entirely!
5. **Result**: Load Balancer egress bottleneck is completely eliminated!

---

### 2. High Availability without Single Point of Failure (SPOF)
How do you load balance the Load Balancers?

```mermaid
flowchart TD
    Client[Client Request] --> BGP[BGP / ECMP Network Router]
    BGP -->|Hash Split 50%| LB1[L4 LB Node 1 Virtual IP: 1.1.1.1]
    BGP -->|Hash Split 50%| LB2[L4 LB Node 2 Virtual IP: 1.1.1.1]
```

- **Anycast IP + BGP ECMP**: Multiple L4 load balancer nodes announce the exact same Virtual IP (`1.1.1.1`) to top-of-rack BGP routers.
- The router uses hardware-level **Equal-Cost Multi-Path (ECMP)** routing to split traffic equally across all active L4 nodes.
- If `LB Node 1` dies, BGP health checks trigger, and the router instantly routes 100% of traffic to `LB Node 2`.

---

## 7. Trade-offs

### Layer 4 vs Layer 7 Load Balancing

| Feature | Layer 4 (Transport / TCP) | Layer 7 (Application / HTTP) |
| :--- | :--- | :--- |
| **Inspection Level** | IP Address and TCP/UDP Port only. | Full HTTP Payload, Headers, Cookies, URIs. |
| **Performance** | Extremely Fast ($< 0.5\text{ms}$ overhead, millions QPS/node). | Slower ($1\text{--}5\text{ms}$ overhead due to parsing). |
| **TLS Offloading** | Pass-through only (cannot decrypt). | Full SSL/TLS Termination supported. |
| **Smart Routing** | Cannot route by URL path (e.g., `/images`). | Supports path-based & header-based routing. |
| **Resource Usage** | Very Low CPU & RAM footprint. | Higher CPU usage (SSL crypto + HTTP parsing). |
| **Decision** | **Used at Network Edge** for packet forwarding. | **Used behind L4** for microservice application routing. |

---

## 8. Follow-Up Interview Questions & Answers

### Q1: How does the load balancer know a backend server is down?
> **Answer**: Via **Active** and **Passive** health checks:
> - **Active Checks**: The LB sends periodic background probes (e.g., `GET /health` every 5 seconds). If a node fails 3 consecutive times, it is marked `UNHEALTHY`.
> - **Passive Checks**: The LB monitors real client traffic. If a backend returns consecutive `5xx Server Errors` or TCP connection timeouts, the LB temporarily removes it from rotation.

### Q2: What is SSL Termination vs SSL Passthrough?
> **Answer**:
> - **SSL Termination**: The Load Balancer decrypts HTTPS traffic at the edge and sends unencrypted HTTP to internal backend servers. *Pros*: Saves backend CPU; enables L7 header inspection.
> - **SSL Passthrough**: The Load Balancer forwards encrypted packets directly to the backend without decrypting. *Pros*: Maximum end-to-end security/compliance; LB cannot see sensitive data.

### Q3: What are Sticky Sessions (Session Affinity) and what are their drawbacks?
> **Answer**: Sticky sessions bind all requests from a client to the same backend server using a cookie or client IP hash.
> - *Drawback*: Causes uneven traffic distribution (if one user is very active, their assigned server gets overloaded) and breaks seamless auto-scaling (if a backend server crashes, its sticky users lose session state unless sessions are stored in Redis).

### Q4: How do you handle SYN Flood DDoS attacks at the Load Balancer?
> **Answer**: By enabling **SYN Cookies** at the L4 OS/kernel level. Instead of storing TCP connection state in memory upon receiving a `SYN` packet, the load balancer encodes the connection state inside the TCP sequence number of the `SYN-ACK` response. Memory is allocated only when the client sends back a valid `ACK`.
