# Core Concepts (Building Blocks of System Design) 🧱

Ye concepts har bade System Design ka "base" (neev) hote hain. Aap koi bhi bada app banao (Facebook, Netflix, Amazon), unme ye sab use hota hi hai. Inko aasaan bhasha me samjho.

---

## 1. Caching (Yaadasht / Fast Memory)
- **Kya hai?** Ye ek temporary, super-fast memory hoti hai (jaise Redis ya Memcached).
- **Kyu chahiye?** Database se data nikalne me time lagta hai. Jo data log baar-baar mangte hain (jaise YouTube par trending video), use hum Cache me rakh dete hain taaki agla user aaye toh turant mil jaye.
- **Real-life example**: Har baar exam me formula derive karne se acha hai usko yaad (cache) kar lo.

## 2. Vertical vs Horizontal Scaling (App badi kaise karein?)
- **Vertical Scaling (Scale Up)**: Apne akele server (computer) me aur RAM/CPU laga dena. 
  - *Nuksaan*: Ek limit ke baad RAM badhana namumkin hota hai. Aur agar ye server crash hua, toh sab band.
- **Horizontal Scaling (Scale Out)**: Naye-naye saste servers jodte jana. Aage ek Load Balancer laga dete hain. 
  - *Fayda*: Iski koi limit nahi hoti, badi companies (Google, Facebook) yahi use karti hain. Ek server fail hua toh baaki kaam sambhal lenge.

## 3. SQL vs NoSQL (Kaunsa Database chunein?)
- **SQL (Relational)**: Jaise MySQL ya PostgreSQL. Data tables aur columns me hota hai. Inme data ka "relation" (jaise User aur Order) set hota hai.
  - *Kab use karein?*: Banking, Payment, ya aisi jagah jahan data ka ekdum **accurate** hona zaruri hai (ACID properties).
- **NoSQL (Non-Relational)**: Jaise MongoDB ya DynamoDB. Data free-form JSON/Documents me hota hai. 
  - *Kab use karein?*: Social media feeds, Chat history, jahan schema fix nahi hai aur data bohot jaldi padhna/likhna hai.

## 4. Indexing (B-Tree Basics)
- **Kya hai?** Kitaab ke pichhe wale 'Index' panno ki tarah. Agar ek naam dhundna hai toh puri kitaab (Table scan) nahi chhani padti.
- **Kaise kaam karta hai?** Database background me ek **B-Tree** (Balanced Tree) banata hai, jisse karodo rows ke beech kisi ek row ko dhundne ki speed $O(\log N)$ ho jati hai. Bina index ke dhundne me $O(N)$ time lagta.

## 5. Sharding (Database ko tukdo me baatna)
- **Kya hai?** Jab ek database me itna data bhar jaye ki usme aur na aaye, toh hum data ko 2 ya 4 alag databases (Shards) me baant dete hain. 
- **Example**: Users jinka naam A-M se shuru hota hai wo "Database 1" me, aur N-Z wale "Database 2" me.

## 6. Replication (Master-Slave / Leader-Follower)
- **Kya hai?** Data ki multiple copies alag-alag machines par rakhna.
- **Kyu chahiye?** Agar ek DB crash ho jaye, toh data loose na ho (High Availability).
- **Kaise kaam karta hai?** Ek **Master** (Leader) DB hota hai jisme naya data likha (Write) jata hai. Uske peeche **Slaves** (Followers) hote hain jo us data ki copy rakhte hain aur users sirf unse padh (Read) sakte hain. Isse read karne ki speed badh jati hai.

## 7. CAP Theorem (Bohot Important)
Ek distributed system me (jahan ek se zyada servers ho), aap in 3 me se ek baar me sirf **2 cheezein** hi de sakte ho:
- **C (Consistency)**: Sabko hamesha ekdum naya aur sahi data dikhega.
- **A (Availability)**: System hamesha chalu rahega aur reply dega, bhale hi data thoda purana ho.
- **P (Partition Tolerance)**: Agar 2 servers ke beech internet toot jaye, toh bhi system chalega. (P toh humesha chahiye hi hota hai).

*Toh aapko chun-na padta hai:*
- **CP (Consistency + Partition Tolerance)**: Data ekdum sahi milega, bhale hi thodi der wait karna pade. (Jaise Banking system).
- **AP (Availability + Partition Tolerance)**: System turant reply dega, bhale hi ek server pe like aya ho aur dusre par na aya ho. (Jaise Facebook Likes).

## 8. Consistency (Strong vs Eventual)
- **Strong Consistency**: Agar maine post update kiya, toh puri duniya me koi bhi use padhega, sabko ekdum naya wala post hi dikhega. (Jaise Bank Balance check karna).
- **Eventual Consistency**: Maine post update kiya, kisi ko turant dikh jayega, kisi ko thodi der baad. Par "akhir me" (eventually) sabko naya wala mil jayega. (Jaise YouTube ke Views, ekdum exact zaruri nahi hain).

## 9. ACID vs BASE
- **ACID**: (Atomicity, Consistency, Isolation, Durability) -> SQL follow karte hain. Data ekdum strict hona chahiye. (Koi galti allowed nahi).
- **BASE**: (Basically Available, Soft state, Eventual consistency) -> NoSQL follow karte hain. System fast aur hamesha available hona chahiye, data thoda delay hoke sync ho jaye toh chalega.

## 10. Idempotency (Jadoo ki chadi)
- **Kya hai?** Agar ek hi API request galti se 2 ya 10 baar chali jaye, toh result change nahi hona chahiye (Pehli baar jaisa hi aana chahiye).
- **Kyu zaroori hai?** Socho aapne "Pay Now" button dabaya, aur network fail ho gaya. Aapne wapas button daba diya. 
  - Agar system Idempotent **NAHI** hai, toh bank se 2 baar paise kat jayenge. 
  - Agar Idempotent **HAI**, toh system pehchan lega ki ye wahi purani request hai (ek unique Transaction ID ki wajah se), aur paise sirf ek hi baar katenge. Har Payment API ko Idempotent hona zaruri hai!
