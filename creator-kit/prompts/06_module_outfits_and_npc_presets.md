# 06 — Module Outfits & Guest NPC Presets (CS / SE / AI University Roadmap)

> **How to use:** Pick the module you are turning into this week's comic, copy the **Nima Outfit** and **Guest NPC** strings straight into `new_issue_kit.py` (or paste into the NotebookLM prompt templates).  
> Every Guest NPC preset enforces the **Visual Contrast Rule** (distinct warm/emerald/gold/white silhouettes that never clash with Gimi 2.0's obsidian `#0B0D12` / sea-blue `#0D2B52` / dark-purple `#2E1A47` / cyan `#00F0FF` palette).

---

| University Module | Nima's Swappable Outfit (Face & Body LOCKED) | Guest NPC Preset (Contrasting Silhouette & Palette) | Signature Story World |
| :--- | :--- | :--- | :--- |
| **Data Warehousing & BI** *(Issue #1 Canon)* | Teal-slate zip-up tech hoodie over charcoal tee, slim dark jeans, grey sneakers, campus backpack | **Dr. Data Audit** — crisp white clinic coat, emerald diagnostic clipboard, amber-tinted spectacles | MegaMart Checkout, ETL Factory, Dirty Data Clinic, 3D OLAP Cube |
| **Operating Systems** | Charcoal tactical zip-up tech jacket over crisp white tee, slate utility trousers, minimalist sneakers | **Captain Mutex** — sturdy emerald-green (`#059669`) & brushed-steel Kernel Traffic Warden armor with glowing amber semaphore baton | Kernel CPU Scheduler Station, Deadlock Crossroads, Virtual Memory Paging Vault |
| **Computer Networks & Security** | Dark navy cyber-bomber jacket with subtle silver trim over heather-grey tee, dark cargo joggers, clean trainers | **Router Rex** — energetic warm-amber (`#D97706`) & copper Packet Dispatch Controller vest with golden routing goggles; **Shield-Scribe Maya** (white-and-gold TLS Cipher Guardian) | 7-Layer OSI Skyscraper, TCP 3-Way Handshake Bridge, Subnetting Mail Hub, Firewall Gate |
| **Data Structures & Algorithms** | Clean layered streetwear — olive overshirt over cream tee, tapered dark denim, white low-top sneakers | **Professor Big-O** — tall eccentric mentor in silver-gold (`#CA8A04`) scholarly coat with glowing golden complexity spectacles and a floating brass stopwatch | Recursion Mirror Hall, Graph Subway Map (BFS/DFS/Dijkstra), Balanced AVL Tree Conservatory |
| **Artificial Intelligence & Machine Learning** | Modern dark-slate varsity/lab zip jacket with subtle gold cuff trim over black tee, dark chinos, athletic sneakers | **Coach Gradient** — vibrant coral-amber (`#EA580C`) & white Neural Training Coach tracksuit carrying a luminous Loss-Landscape topographic tablet | Perceptron Dojo, Gradient Descent Valley, Overfitting Funhouse, Attention Matrix Arena |
| **Database Systems & SQL** | Cobalt-blue casual button-up overshirt rolled at sleeves over white tee, dark jeans, clean sneakers | **Archivist B-Tree** — warm bronze-and-ivory (`#B45309`) Master Librarian coat with brass index keys and glowing golden ACID seal stamp | Normalization Workshop (1NF->BCNF), B+ Tree Fast-Track Library, Transaction Isolation Vault |
| **Software Engineering & System Design** | Warm terracotta-and-charcoal windbreaker over off-white tee, slim dark trousers, everyday campus sneakers | **Architect Pattern** — crisp ivory-and-forest-green (`#15803D`) Master Blueprint jacket with rolled glowing architectural scrolls | Clean Architecture Blueprint Studio, Design Pattern Foundry, Microservices Load-Balancer Harbor |
| **Web, Cloud & Distributed Systems** | Matte sand-beige technical overshirt over charcoal tee, tapered black trousers, sporty Campus sneakers | **Captain Quorum** — brass-and-crimson (`#B91C1C`) Harbor Master uniform guiding consensus ships across partitioned nodes | CDN Edge Relay Towers, CAP Theorem Triangle Bay, Event-Loop Express Station |

---

## Quick CLI Copy-Paste Examples (`new_issue_kit.py`)

### Operating Systems Example
```powershell
python creator-kit/scripts/new_issue_kit.py `
  --module "Operating Systems" `
  --title "Trapped in the Kernel Deadlock" `
  --outfit "charcoal tactical zip-up tech jacket over crisp white tee, slate utility trousers, minimalist sneakers" `
  --npc "Captain Mutex — sturdy emerald-green and brushed-steel Kernel Traffic Warden with an amber semaphore baton" `
  --chapters "Process States & PCB,CPU Scheduling (FCFS/SJF/RR),Critical Section & Mutex/Semaphores,Deadlock Conditions & Banker's Algorithm,Paging & Virtual Memory"
```

### Computer Networks Example
```powershell
python creator-kit/scripts/new_issue_kit.py `
  --module "Computer Networks & Security" `
  --title "Lost Packets in the 7-Layer Skyscraper" `
  --outfit "dark navy cyber-bomber jacket with subtle silver trim over heather-grey tee, dark cargo joggers" `
  --npc "Router Rex — energetic warm-amber and copper Packet Dispatch Controller wearing golden routing goggles" `
  --chapters "OSI vs TCP/IP Layers,IPv4 Subnetting & CIDR,TCP 3-Way Handshake vs UDP,DNS Resolution & HTTP/HTTPS,Firewalls & TLS Encryption"
```
