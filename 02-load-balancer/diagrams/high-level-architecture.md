# High Level Architecture - Load Balancer

Ye diagram dikhata hai ki ek highly available Load Balancer architecture kaise kaam karta hai.

```mermaid
flowchart TD
    Client[User Request] --> DNS[DNS / BGP Router]
    
    subgraph Layer 4 (Fast Packet Routing)
        DNS --> L4_1[L4 Load Balancer 1]
        DNS --> L4_2[L4 Load Balancer 2]
    end
    
    subgraph Layer 7 (Smart Application Routing)
        L4_1 --> L7_1[L7 Load Balancer 1]
        L4_2 --> L7_2[L7 Load Balancer 2]
    end
    
    subgraph App Servers (Backend)
        L7_1 --> S1[Server 1]
        L7_1 --> S2[Server 2]
        L7_2 --> S3[Server 3]
        L7_2 --> S4[Server 4]
    end
    
    Health[Health Checker] -.->|Ping| S1
    Health -.->|Ping| S2
    Health -.->|Ping| S3
```

**Flow Explanation (Simple Hinglish):**
1. User ki request pehle BGP Router (ya DNS) ke paas aati hai, jo use kisi zinda **Layer 4** LB ke paas bhejta hai.
2. Layer 4 LB bohot fast hota hai, wo traffic ko **Layer 7** LB par dhakel deta hai.
3. Layer 7 LB URL aur message padh kar decide karta hai ki ye request kis **Backend Server** (S1, S2, etc.) par jani chahiye.
4. Background me ek **Health Checker** hamesha servers ko ping (Hello) karta rehta hai taaki agar koi server crash ho, toh uspar traffic na bheja jaye.
