# SC-StoryTimes — Official Character & World Bible

> **Purpose:** Single source of visual and narrative truth for every weekly SC-StoryTimes Computer Science / Software Engineering / AI manga issue.  
> **Machine-Readable Companion:** [`character-canon.json`](character-canon.json)  
> **Art Direction Companion:** [`ART_STYLE_GUIDE.md`](ART_STYLE_GUIDE.md)

---

## 1. Story Universe & Core Promise

Every SC-StoryTimes issue transforms one dense university CS / SE / AI syllabus module into a vivid, exam-accurate **Clean Shonen-Tech Colored Manga** adventure.

- **Two Permanent Main Characters:** **Nima** (curious university student) + **Gimi 2.0** (sleek floating obsidian/cyan AI companion drone).
- **1–2 Rotating Guest NPCs per Module:** Domain specialists (e.g., *Dr. Data Audit*, *Captain Mutex*, *Router Rex*, *Professor Big-O*) who run the real-world systems Nima and Gimi visit.
- **Zero Fluff, 100% Exam Truth:** Story metaphors make concepts unforgettable, while every definition, formula, keyword, and diagram stays strictly faithful to uploaded university lecture slides, tutorials, and past papers.

---

## 2. Main Character #1 — NIMA (Locked Face & Body, Swappable Outfits)

| Attribute | Locked Specification (Derived Directly from Issue #1 Canon Frames) |
| :--- | :--- |
| **Role** | Permanent protagonist — University Software Engineering / CS / AI student |
| **Age & Build** | Early-20s South Asian / Sri Lankan male student; lean, agile, average-height build (~7-head clean manga proportions), clean-shaven, no glasses |
| **Face Structure** | Clean oval-tapered jawline, gentle youthful chin, straight medium nose, expressive open smile or focused furrowed brow |
| **Skin Tone** | Warm medium-brown / golden-tan complexion (`#B87A52` base, `#965D3B` shadow, `#D2986F` highlight) |
| **Hairstyle & Color** | Short-to-medium wavy, slightly tousled dark espresso-brown hair (`#2C1E18` base, `#4A3429` soft warm highlight tufts) with natural parted bangs curving softly across the forehead and flicked-out tips at the sides and nape |
| **Eyebrows** | Thick, expressive, well-defined dark-brown eyebrows (`#231712`) |
| **Eyes** | Medium-large, expressive dark-brown manga eyes (`#2B1A12` iris, crisp white sclera & catchlights) |
| **Personality & Voice** | Warm, observant, relatable, enthusiastic; asks the exact "Wait—why does that happen?" questions university students think during lectures |
| **Reference Crops** | [`../references/nima-locked-face.png`](../references/nima-locked-face.png) & [`../references/nima-locked-body.png`](../references/nima-locked-body.png) |

### STRICT IMMUTABLE LOCK RULE
> **NEVER change Nima's face, hairstyle, hair color, eyebrows, eye color, skin tone, age, clean-shaven look, or lean body build across panels or weekly issues.**

### SWAPPABLE OUTFIT SLOT (Changes Every Module Arc)
To keep each weekly comic fresh and themed to its CS subject, **only Nima's clothes change** between modules:
- **Issue #1 Baseline (Data Warehousing):** Teal-slate zip-up hoodie over dark charcoal crew-neck tee, backpack, blue jeans, grey sneakers.
- **Operating Systems:** Charcoal tactical zip-up tech jacket over white tee, slate utility trousers.
- **Computer Networks & Security:** Dark navy cyber-bomber jacket with subtle silver trim over heather-grey tee, dark cargo joggers.
- **Algorithms & Data Structures:** Clean layered olive overshirt over cream tee, tapered dark denim.
- **AI & Machine Learning:** Modern dark-slate varsity/lab jacket with subtle gold trim over black tee, dark chinos.

*(Full outfit catalog in [`../prompts/06_module_outfits_and_npc_presets.md`](../prompts/06_module_outfits_and_npc_presets.md).)*

---

## 3. Main Character #2 — GIMI 2.0 (Permanent AI Companion — Redesigned)

> **Evolution Note:** Issue #1 introduced Gimi as a bright white/sky-blue helper robot. Starting from Issue #2 onward, **Gimi 2.0** is permanently upgraded to a sleek, iconic, high-contrast **obsidian-and-cyan floating companion drone** designed to look unmistakable in Clean Shonen-Tech Colored Manga and pop cleanly against bright lecture-hall and sci-fi panels.

| Attribute | Permanent Immutable Specification |
| :--- | :--- |
| **Role** | Permanent co-protagonist — Intelligent, warm, expressive, slightly playful AI guide and study partner |
| **Form & Scale** | Compact floating spherical AI companion drone — roughly **basketball-sized**, hovering effortlessly beside Nima's shoulder |
| **Ear-Fins** | Smooth articulated side ear-fins angled expressively like an alert owl/cat (perk upright when excited, tilt sideways when curious, flatten slightly when warning about an exam trap) |
| **Visor & Expressions** | Curved glossy dark-glass visor displaying bright animated electric-cyan manga eyes (`^_^`, `O_O`, `>_<`, smug half-lids, starry eyes `*_*`). **STRICTLY NO robotic mouth and NO nose.** Emotion comes purely from visor eyes, tilting ear-fins, and lively floating posture |
| **Forehead Core** | Small glowing **Crimson** diamond power-core gem (`#DC143C`) centered above the visor |
| **Signature Action** | Thin glowing **Electric-Cyan halo ring** (`#00F0FF`) hovering above Gimi's head that projects crisp, glowing **3D holographic HUD diagrams, formulas, tables, and mini-worlds** into mid-air |
| **Reference Art** | [`../references/gimi-v2-concept.png`](../references/gimi-v2-concept.png) & [`../references/cast-and-style-board.png`](../references/cast-and-style-board.png) |

### Gimi 2.0 Official 5-Color Hex Palette
| Swatch | Color Name | Hex Code | Placement |
| :---: | :--- | :---: | :--- |
| ⬛ | **Matte Obsidian Carbon Shell** | `#0B0D12` | Primary spherical chassis & dark visor frame |
| 🟦 | **Deep Sea-Blue Trim** | `#0D2B52` | Structural seam trim, bevel rings, lower contour accents |
| 🟪 | **Dark Purple Accent Panels** | `#2E1A47` | Side armor plates & articulated ear-fin bases |
| 🟥 | **Crimson Forehead Power Core Gem** | `#DC143C` | Centered forehead diamond core gem |
| 💠 | **Electric-Cyan Visor & Halo Ring** | `#00F0FF` | Animated manga visor eyes, floating halo ring, projected 3D HUD holograms |

---

## 4. Guest NPCs (Module-Specific Specialists)

Each weekly issue introduces **1–2 memorable Guest NPCs** who embody the technical system Nima and Gimi are exploring (e.g., *Dr. Data Audit*, *Captain Mutex*, *Router Rex*, *Professor Big-O*).

### Visual Contrast Rule (Mandatory)
- Guest NPCs **must** use contrasting silhouettes (tall mentor, sturdy warden, energetic engineer, eccentric professor) and warm or distinct palettes (**amber `#D97706`**, **emerald `#059669`**, **silver-gold `#CA8A04`**, **crisp white clinic coats**) so they **never** visually blend into Nima's casual campus tones or Gimi 2.0's obsidian/deep-blue/purple/cyan tech shell.
- Keep Guest NPC dialogue punchy and distinct so the SC-StoryTimes **Comic Cast** Read-Aloud voice engine can give them a memorable speaker tag (`Captain Mutex:`, `Dr. Data Audit:`, etc.).

---

## 5. Character Chemistry & Dialogue Rhythm

1. **Nima triggers curiosity:** Notices a real-world failure (checkout freeze, deadlocked threads, dropped packets, overfitting model) and asks a clear student question.
2. **Gimi 2.0 projects the clarity:** Tilts ear-fins, flashes expressive cyan visor eyes, and projects a glowing 3D HUD diagram/formula from the halo ring.
3. **Guest NPC brings domain authority:** Demonstrates the exact mechanism, edge case, or exam calculation step by step.
4. **Nima locks the memory hook:** Summarizes the takeaway in plain student English (*"Goal first, warehouse second!"*, *"Type 2 adds a new row—history stays safe!"*) right before moving to the next concept.
