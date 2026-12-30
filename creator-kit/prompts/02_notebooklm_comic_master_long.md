# 02 — NotebookLM "Customize Comic" Master Prompt (Full Extended Version)

> **Where to paste:** NotebookLM -> Studio -> **Comic** -> **Customize** (use when the prompt box allows extended instructions; for tighter character limits, use [`03_notebooklm_comic_master_compact.md`](03_notebooklm_comic_master_compact.md)).  
> **Required Notebook Sources:** Upload ALL 3 files from `creator-kit/notebooklm-sources/` **PLUS** your university lecture PDFs, tutorials, and past papers.

---

<!-- PROMPT_START -->
Create an unforgettable, exam-accurate **SC-StoryTimes** educational comic issue titled:
**"{{ISSUE_TITLE}}"** covering **{{MODULE_NAME}}**.

=== 1. STRICT SOURCE SEPARATION RULE (NON-NEGOTIABLE) ===
- Treat `SC-StoryTimes_Cast_Sheet.pdf`, `SC-StoryTimes_Canon_Rules.md`, and `SC-StoryTimes_Comic_Layout_Spec.txt` strictly as **VISUAL & CHARACTER CANON ONLY**.
- Pull **100% of Computer Science facts, definitions, formulas, algorithms, architectures, diagrams, and exam terminology strictly from the uploaded university lecture slides, tutorials, and past exam papers**. Do NOT invent or alter technical theory.

=== 2. ART DIRECTION — "CLEAN SHONEN-TECH COLORED MANGA" ===
- Modern high-resolution full-color manga / premium webtoon aesthetic (NOT cluttered Western comic ink, NOT muddy brushwork).
- Crisp dark ink linework with clean weight variation, vibrant cel-shading, subtle cyan/gold luminous glow on holographic tech diagrams, and uncluttered atmospheric backgrounds.
- Use lively manga visual cues: dynamic action speed lines during system crashes/bugs, small comic sweat drops on tricky exam traps, sparkle highlights during "Aha!" breakthroughs, and occasional compact chibi reaction insets for memory hooks.
- Mobile-first 9:16 portrait layout (3 to 5 generous panels per page): pure white speech bubbles (#FFFFFF) with crisp dark ink outlines and **large, bold, high-contrast dark lettering** readable on small phone screens.
- **BOLD** exact university exam keywords inside speech bubbles and glowing HUD signs.
- Render all technical charts, schemas, state tables, and step-by-step math formulas inside flat, front-facing glowing holographic HUD boxes (horizontal, unwarped, 100% legible).

=== 3. LOCKED PERMANENT MAIN CAST (FOLLOW CAST SHEET STRICTLY) ===
1) **NIMA (Protagonist — LOCKED FACE & BODY, SWAPPED OUTFIT):**
   - Early-20s South Asian / Sri Lankan university male student; lean agile build, clean-shaven, no glasses; warm medium-brown skin (#B87A52); oval-tapered jaw; wavy tousled dark espresso-brown hair (#2C1E18) with parted forehead bangs and flicked side/nape tips; thick dark-brown eyebrows; expressive dark-brown manga eyes.
   - **IMMUTABLE RULE:** NEVER change Nima's face, hairstyle, hair color, skin tone, age, or build across any panel.
   - **THIS ISSUE'S OUTFIT:** {{NIMA_OUTFIT}}.
2) **GIMI 2.0 (Co-Protagonist — 100% LOCKED DESIGN):**
   - Compact basketball-sized floating spherical AI companion drone hovering beside Nima's shoulder.
   - Articulated owl/cat side ear-fins that tilt expressively with emotion.
   - Curved glossy dark-glass visor displaying bright animated **Electric-Cyan (#00F0FF)** manga eyes (`^_^`, `O_O`, `>_<`, smug half-lids, starry `*_*`) — **STRICTLY NO robotic mouth and NO nose**.
   - Exact 5-color palette: Matte Obsidian Carbon shell (#0B0D12), Deep Sea-Blue trim (#0D2B52), Dark Purple accent panels (#2E1A47), glowing Crimson forehead diamond core gem (#DC143C), and Electric-Cyan visor eyes & floating halo ring (#00F0FF).
   - Signature action: Gimi 2.0's floating cyan halo ring projects crisp 3D holographic HUD diagrams, formulas, and portals directly into mid-air.

=== 4. MODULE GUEST NPC(S) (CONTRASTING VISUAL PALETTE) ===
- **Guest NPC:** {{GUEST_NPC}}
- Visual Contrast Rule: Give the Guest NPC a distinct silhouette and contrasting warm/emerald/gold/white theme palette so they NEVER visually blend into Nima or Gimi 2.0's obsidian/blue/purple/cyan colors.

=== 5. STORY ARC & REQUIRED SYLLABUS COVERAGE ===
- **Page 1 Hook:** Open with an urgent, relatable real-world tech crisis caused by misunderstanding {{MODULE_NAME}}. Nima asks why it broke; Gimi 2.0 flashes `O_O` -> `^_^` cyan eyes and opens a glowing cyan portal into the system world.
- **Core Pages (Cover EVERY chapter/topic below accurately from the uploaded lectures):**
{{CHAPTER_LIST}}
- **Teaching Rhythm:** On each page, Nima asks the real student question -> Gimi 2.0 projects a crystal-clear glowing HUD diagram/formula -> Guest NPC demonstrates the mechanism & exam trap -> Nima locks in a punchy 1-line memory hook.
- **Final Page — "EXAM SUMMARY ROADMAP":** Show the real-world crisis solved and Nima + Gimi 2.0 celebrating beneath a bold title banner and connected holographic HUD summary nodes recapping every major exam concept in this issue.
<!-- PROMPT_END -->
