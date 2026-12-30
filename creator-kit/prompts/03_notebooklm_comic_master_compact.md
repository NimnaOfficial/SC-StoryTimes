# 03 — NotebookLM "Customize Comic" Master Prompt (Compact < 2,200-Char Version)

> **Where to paste:** NotebookLM -> Studio -> **Comic** -> **Customize** when the input box enforces a strict character limit (`< 2,200` chars).  
> **Required Notebook Sources:** Upload ALL 3 files from `creator-kit/notebooklm-sources/` **PLUS** your university lecture PDFs, tutorials, and past papers.

---

<!-- PROMPT_START -->
Create an exam-accurate SC-StoryTimes educational comic titled "{{ISSUE_TITLE}}" for {{MODULE_NAME}}.

SOURCE RULE: Treat SC-StoryTimes_Cast_Sheet.pdf, SC-StoryTimes_Canon_Rules.md & SC-StoryTimes_Comic_Layout_Spec.txt strictly as VISUAL & CHARACTER CANON ONLY. Pull 100% of CS facts, definitions, formulas, diagrams & exam keywords strictly from the uploaded university lectures, tutorials & past papers.

STYLE ("Clean Shonen-Tech Colored Manga"): Modern full-color manga/webtoon with crisp dark ink, vibrant cel-shading, uncluttered backgrounds, manga cues (speed lines on crashes, sweat drops on exam traps, sparkles on breakthroughs, mini chibi hooks). 9:16 mobile portrait (3-5 panels/page), pure white speech bubbles with large bold dark lettering readable on 320px phones, BOLD exam keywords, and flat legible glowing HUD boxes for all diagrams/formulas.

LOCKED CAST:
1) NIMA (LOCKED face/body; ONLY outfit changes): Early-20s South Asian male student, lean build, clean-shaven, no glasses, warm brown skin (#B87A52), wavy tousled dark espresso-brown hair (#2C1E18) with parted bangs, thick dark eyebrows, dark-brown manga eyes. NEVER alter face/hair/skin/build. Outfit: {{NIMA_OUTFIT}}.
2) GIMI 2.0 (100% LOCKED): Basketball-sized floating spherical AI drone beside Nima's shoulder; owl/cat ear-fins; Matte Obsidian shell (#0B0D12), Deep Sea-Blue trim (#0D2B52), Dark Purple accents (#2E1A47), Crimson forehead gem (#DC143C), glossy dark visor with animated Electric-Cyan (#00F0FF) manga eyes (^_^, O_O, >_<), STRICTLY NO mouth; floating cyan halo projecting 3D HUD diagrams.
3) GUEST NPC: {{GUEST_NPC}} (distinct silhouette & warm/emerald/gold contrasting palette).

ARC: Page 1 crisis hooks Nima -> Gimi opens cyan portal -> cover accurately: {{CHAPTER_LIST_INLINE}} -> Final Page: crisis fixed + EXAM SUMMARY ROADMAP HUD nodes.
<!-- PROMPT_END -->
