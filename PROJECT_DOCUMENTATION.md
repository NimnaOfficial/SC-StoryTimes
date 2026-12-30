# SC-StoryTimes — Complete Project Documentation

> **Live Website:** https://nimnaofficial.github.io/SC-StoryTimes/  
> **Student PDF Studio:** https://nimnaofficial.github.io/SC-StoryTimes/reader.html  
> **GitHub Repository:** https://github.com/NimnaOfficial/SC-StoryTimes  
> **Creator:** Nimna (`NimnaOfficial`)  
> **License:** GNU General Public License v3.0 ([LICENSE](LICENSE))  
> **Last Updated:** December 30, 2026 (Zero-Knowledge Portable Vault, Browser Memory, Save/Unsave Offline, Welcome Notice & Giscus Discussions Upgrade)

---

## Table of Contents

1. [Why This Project Exists & Core Vision](#1-why-this-project-exists--core-vision)
2. [Project Evolution & Complete Commit History](#2-project-evolution--complete-commit-history)
3. [Live URLs, Query Parameters & Hosting Setup](#3-live-urls-query-parameters--hosting-setup)
4. [System Architecture & Complete File Inventory](#4-system-architecture--complete-file-inventory)
5. [Issue #1 Content Breakdown & Cast Universe](#5-issue-1-content-breakdown--cast-universe)
6. [Design System, Themes, Typography & Motion](#6-design-system-themes-typography--motion)
7. [Homepage Library Architecture](#7-homepage-library-architecture)
8. [Student PDF Studio & Study Tools Deep Dive](#8-student-pdf-studio--study-tools-deep-dive)
9. [Friendly Emotional Voice & Read-Aloud Engine](#9-friendly-emotional-voice--read-aloud-engine)
10. [Cryptographically Randomized CS Quiz Engine](#10-cryptographically-randomized-cs-quiz-engine)
11. [Public Feedback System & Offline Rollback Outbox](#11-public-feedback-system--offline-rollback-outbox)
12. [Offline-First PWA & Exception Handling](#12-offline-first-pwa--exception-handling)
13. [Accessibility (WCAG 2.2) & Cross-Device Engineering](#13-accessibility-wcag-22--cross-device-engineering)
14. [Data Schemas & Browser Storage Reference](#14-data-schemas--browser-storage-reference)
15. [Weekly Publishing Workflow (`publish_story.py`)](#15-weekly-publishing-workflow-publish_storypy)
16. [Performance, Browser QA & Verification Benchmarks](#16-performance-browser-qa--verification-benchmarks)
17. [Architecture Decisions & Future Roadmap (Giscus / MongoDB)](#17-architecture-decisions--future-roadmap-giscus--mongodb)
18. [Local Development & Troubleshooting Guide](#18-local-development--troubleshooting-guide)

---

## 1. Why This Project Exists & Core Vision

### The Problem It Solves
University Computer Science courses (Data Warehousing, Algorithms, Operating Systems, Databases, Networking) are packed with dense definitions, multi-step diagrams, and abstract trade-offs. Traditional lecture slides and raw PDFs are:
- **Hard to remember** under exam pressure because they lack narrative context and memorable visual metaphors.
- **Painful to read on phones**, forcing constant pinch-zooming inside generic browser PDF iframes.
- **Inaccessible**, especially when illustrated comics or slide exports are purely raster images with zero selectable text for screen readers, search engines, or audio learners.
- **Passive**, offering no built-in active recall, self-testing, or note-taking tools alongside the reading material.

### The Core Idea
**SC-StoryTimes** ("SC" = **Computer Science**) is a personal hobby-time publishing studio hosted 100% free on **GitHub Pages** where Nimna publishes **one illustrated Computer Science comic story per week**. Instead of linking raw 70 MB PDFs on a bare page, SC-StoryTimes turns each weekly comic into an **interactive, offline-capable, accessibility-first learning experience**:
- **Story-Driven CS Learning:** Recurring characters (**Nima**, a university CS student; **Gimi**, an AI guide robot; and guest specialists like **Dr. Data Audit**) translate exam syllabi into vivid comic-book adventures (e.g., *MegaMart Checkout Freeze*, *The Normalization Shrink-Ray*, *The Dirty Data Clinic*).
- **Zero-Cost, Zero-Backend Simplicity:** Pure modern HTML5, CSS3, ES Modules, vendored PDF.js, a Service Worker, and a 1-command Python publishing script—requiring no paid servers, no database bills, and no complex build toolchains.
- **Built for Every Student & Every Device:** Works reliably on small `320px` phones, mobile landscape (`844×390`), tablets, laptops, ultrawide desktops, slow/intermittent connections, and completely offline after first load.

---

## 2. Project Evolution & Complete Commit History

The project evolved across 10 commits from a single raw PDF upload into a production-hardened web studio:

| Commit | Date | Milestone & Key Changes |
| :--- | :--- | :--- |
| `5b1e199` | 2026-12-29 | Initial upload of raw 13-page comic PDF `From_Messy_Receipts_to_Smart_Decisions.pdf` (`69.43 MB`, lossless `/FlateDecode` bitmaps, `0` bytes text) + initial `README.md`. |
| `7827ed6` | 2026-12-29 | Added GNU GPL v3 `LICENSE`. |
| `8561829` | 2026-12-29 | Updated `README.md` link draft. |
| `7c3bb07` | 2026-12-29 | Updated `README.md` link (pointed to old repo slug `/SC-Story-times/...`, which returned `404` after GitHub repo rename to `SC-StoryTimes`). |
| `03e9d2c` | 2026-12-29 | Added empty `_config.yml` (0 bytes) under legacy Jekyll 3.10.0. |
| `c156234` | 2026-12-29 | **Foundation Build:** Replaced slow Jekyll + broken link with `.nojekyll`, built custom Library (`index.html`), vendored PDF.js v4.10.38 (`reader.html`), created `scripts/publish_story.py` (shrinking Issue #1 from **69.43 MB → 6.22 MB**, **91.0% smaller**), authored full 13-page transcripts & 12 exam takeaways in `data/stories.json`, fixed local `origin` remote URL, and configured GitHub repo description/topics. |
| `4239cae` | 2026-12-29 | **Comic Studio & Student Tools Redesign:** Upgraded to Indie Graphic-Novel comic aesthetic (halftone paper, comic gold stamps, `Bangers` + `Space Grotesk`), cropped real cast portraits (`cast-nima.webp`, `cast-gimi.webp`, `cast-doctor.webp`), integrated **Formspree** Vanilla JS AJAX public feedback (`https://formspree.io/f/mrpkjrvy`), overhauled PDF reader into slim top bar + stage-centered floating dock + 4-tab Study Studio (Voice Studio, Active Recall Blur Cheat Sheet, Interactive CS Quiz, Personal Notes + Pomodoro + `.md` Export), and verified via Playwright across desktop/laptop/mobile. |
| `92a44b0` | 2026-12-29 | **Offline PWA, Emotional Voices & Randomized Quiz:** Hid all cross-browser scrollbars cleanly, added 60fps reduced-motion-safe animations & live audio equalizer waves, built Creative Comic-Zine Footer with live Online/Offline status pill, added `sw.js` + `manifest.webmanifest` + `assets/js/net.js` (true offline reading + Formspree Offline Outbox rollback + friendly error messages), refined emotional young-boy & comic-cast voices (`Test Voice` + mood tags), and expanded Issue #1's quiz pool from **6 → 15 questions** with cryptographic Fisher-Yates randomization. |
| `415b3b2` | 2026-12-29 | **Multi-Skill Cross-Browser & Performance Hardening:** Applied `modern-web-guidance`, Cloudflare `web-perf`, `wshobson/agents`, `jakubkrehel/skills` (`viewport-audit`, `better-typography`, `better-ui`), and Vercel `web-design-guidelines`. Cut Desktop CLS from **`0.5233 → 0.0147`** (97% drop) and Tablet CLS from **`0.6575 → 0.0323`**, fixed `844×390` mobile landscape topbar collision & chrome height, fixed `320px` small-phone fit, prevented iOS `<16px` input zoom, gated all `:hover` behind `@media (hover: hover)`, added `overscroll-behavior: contain` + `safe-area-inset-*`, synced live `<meta name="theme-color">`, replaced `innerHTML = ""` with `replaceChildren()`, and modernized `<dialog closedby="any">`. |
| `69fa957` | 2026-12-29 | **Final Desktop & Mobile Alignment Polish:** Pinned desktop Theme & A11y controls cleanly to the far right of the navbar, centered all mobile (`<= 680px`) components with verified `0px` center offset, bumped Service Worker to `sc-storytimes-v5`, and passed full end-to-end Playwright stability testing across all 5 viewports and every interactive flow. |
| *Current* | 2026-12-30 | **Modular Multi-Issue Platform Upgrade:** Fixed `publish_story.py` data-loss overwrite bug (full merge preservation + automatic `sw.js` cache-version bump), split monolithic `data/stories.json` into lightweight `data/catalog.json` (1.8 KB) + on-demand `stories/<slug>/content.json`, slimmed `sw.js` (`sc-storytimes-v6`) to app-shell precaching + on-demand PDF caching with explicit **Save Offline / Saved Offline ✓** buttons, refactored `reader.js` into 4 native ES modules under `assets/js/reader/`, added `.gitattributes` LF normalization, and added `.github/workflows/validate.yml` automated CI checks. |

> **Original Lossless Archive Note:** The untouched original `69.43 MB` `From_Messy_Receipts_to_Smart_Decisions.pdf` remains permanently preserved in Git history at commit `5b1e199a39d236479bfd9cdf1723de97c40ede46` while the live GitHub Pages site serves the crisp `6.22 MB` web-optimized version.

---

## 3. Live URLs, Query Parameters & Hosting Setup

### Public Routes & Deep Links
| URL | Purpose |
| :--- | :--- |
| `https://nimnaofficial.github.io/SC-StoryTimes/` | Main Comic Story Library, Cast Showcase, Search/Filter & Public Feedback |
| `https://nimnaofficial.github.io/SC-StoryTimes/reader.html` | Student PDF Studio (auto-loads the latest published CS issue) |
| `https://nimnaofficial.github.io/SC-StoryTimes/reader.html?story=<slug>` | Opens a specific published story by slug |
| `https://nimnaofficial.github.io/SC-StoryTimes/reader.html?story=<slug>&page=7` | Deep-links directly to a specific comic page (also copied by the **Share** button) |
| `https://nimnaofficial.github.io/SC-StoryTimes/reader.html?story=<slug>&tab=quiz` | Opens the PDF Studio directly to a specific Study Studio tab (`listen`, `notes`, `quiz`, `mynotes`) or opens `#discuss-dialog` (`tab=discuss`) |
| `https://nimnaofficial.github.io/SC-StoryTimes/reader.html?mode=local` | Private local PDF drag-and-drop previewer (100% in-browser, zero upload) |
| `https://nimnaofficial.github.io/SC-StoryTimes/#feedback` | Jumps directly to the public Formspree Feedback & Next-Topic Request section |

### GitHub & GitHub Pages Configuration
- **Repository:** `NimnaOfficial/SC-StoryTimes` (Public, default branch `main`)
- **Topics:** `computer-science`, `github-pages`, `pdf-viewer`, `accessibility`, `educational-comics`
- **Pages Build Mode:** Static deployment from `main` root `/` with `.nojekyll` enabled (bypasses slow Jekyll compilation; deploys in ~30–39s with HTTPS enforced).
- **Scaling Headroom:** GitHub Pages provides a **1 GB** published site quota. At `~6.2 MB` per optimized 13-page issue, the repository can comfortably host **~150–160 full-color weekly comic issues** (over **3 years** of weekly stories) without needing external file storage.

---

## 4. System Architecture & Complete File Inventory

### High-Level Architecture Diagram

```mermaid
flowchart TD
    Author["Author (Weekly Raw Comic PDF)"] -->|"python scripts/publish_story.py"| Optimizer["PDF Compressor + WebP/JPG Cover + SW Version Bumper"]
    Optimizer -->|"stories/slug/story.pdf, covers & content.json"| Repo["GitHub Repo (main branch)"]
    Optimizer -->|"updates lightweight listing"| Catalog["data/catalog.json"]
    Repo -->|"CI Validate (.github/workflows/validate.yml)"| CI["GitHub Actions Schema & Syntax Check"]
    Repo -->|"Auto Deploy (.nojekyll)"| Pages["GitHub Pages CDN (HTTPS)"]

    Pages --> SW["Service Worker (sw.js — 3-Tier: shell-v13, runtime-v1, persistent offline-v1)"]
    SW -->|"App Shell + catalog.json"| Home["Library Homepage (index.html + library.js)"]
    SW -->|"On-Demand PDF & content.json Cache"| Studio["Student PDF Studio (reader.html + assets/js/reader/*)"]

    Home -->|"Formspree Vanilla JS AJAX"| Formspree["Formspree Inbox (mrpkjrvy)"]
    Home -->|"If Offline: Outbox Rollback"| LocalStore["Browser localStorage (Prefs, Progress, Notes, Outbox)"]
    Home -->|"Save Offline Button"| SW
    Studio -->|"Vendored Worker"| PDFJS["PDF.js v4.10.38 (assets/vendor/pdfjs/)"]
    Studio -->|"Web Speech API"| Voice["voice-studio.js — Emotional Voice Engine"]
    Studio -->|"crypto.getRandomValues"| Quiz["study-tools.js — Randomized CS Quiz Engine"]
    Studio <-->|"Auto-Save Progress, Bookmarks, Notes"| LocalStore
```

### Complete File & Folder Inventory (33 Files)

| File Path | Size | Role & Responsibilities |
| :--- | ---: | :--- |
| [index.html](index.html) | 21,306 B | Homepage semantic shell: preload hero cover, early anti-FOUC theme script, desktop right-aligned navbar, Hero Comic Spread skeleton, Cast Showcase, Student PDF Studio banner, Issues Shelf, Formspree Feedback section + Offline Outbox bar, Creative Comic Footer, and `<dialog closedby="any">` Accessibility modal. |
| [reader.html](reader.html) | 27,521 B | Student PDF Studio shell: SVG `feColorMatrix` color-vision assist filters, slim 54px top bar (including `#save-offline-btn`), progress hairline, left slide-over Pages/Bookmarks drawer, flexible PDF stage + stage-centered floating control dock, 4-tab Study Studio (`Listen`, `Cheat Sheet`, `Quiz`, `My Notes`), Reading Spotlight Ruler overlay, Accessibility modal, and Keyboard Shortcuts modal. |
| [404.html](404.html) | 1,127 B | Accessible branded 404 fallback page with direct links back to Library and PDF Studio. |
| [manifest.webmanifest](manifest.webmanifest) | 537 B | Progressive Web App (PWA) manifest enabling "Add to Home Screen" / standalone app installation. |
| [sw.js](sw.js) | — | Slim Offline-First Service Worker (`sc-storytimes-v8`): precaches only the app shell, shared `assets/cast/*.webp`, modular JS (`memory.js`, `vault.js`, `notice.js`, `discussions.js`, `assets/js/reader/*.js`), vendored PDF.js, and `data/catalog.json`; uses Network-First for HTML/`catalog.json`/`content.json` and Cache-First with background refresh for PDFs/covers while keeping `creator-kit/` and `sync-worker/` excluded. |
| [assets/js/memory.js](assets/js/memory.js) | — | Persistent Local-First Browser Memory Manager: silently requests `navigator.storage.persist()`, tracks reading progress/bookmarks/notes/quiz stats/completion/offline slugs/profile, and exposes `exportMemorySnapshot()` + `importMemorySnapshot({ mode: "merge" \| "replace" })` with live `sc:memory-restored` UI refresh. |
| [assets/js/vault.js](assets/js/vault.js) | — | Zero-Knowledge Custom-Key Encrypted Portable Vault (`#vault-dialog`): client-side `PBKDF2-SHA256` (`310,000` rounds) + `AES-256-GCM`, non-reversible SHA-256 `vaultId`, `.enc.json` download & compact `SCV1:` code copy/paste, Merge/Replace restore, Offline Comics storage manager with Unsave & Clear All, and optional `VAULT_SYNC_ENDPOINT` cloud sync hook. |
| [assets/js/notice.js](assets/js/notice.js) | — | Comic-Zine Session & Hard-Reload Welcome Notice (`#welcome-notice-dialog`): auto-opens on fresh browser session or reload unless permanently dismissed (`sc_storytimes_welcome_dismissed_v1`), with direct action buttons to Portable Vault, PDF Studio, A11y Settings, and Feedback + Footer reopen link. |
| [assets/js/discussions.js](assets/js/discussions.js) | — | Zero-Backend Giscus GitHub Discussions controller inside Reader Study Studio: lazy-loads per-issue discussions, syncs live with all 4 WCAG themes via `postMessage`, and degrades cleanly offline or when unconfigured. |
| [assets/cast/](assets/cast/) | — | Shared permanent Main-Cast square WebP avatars (`nima.webp` 11.2 KB, `gimi-v2.webp` 9.4 KB) precached once for all weekly issues. |
| [sync-worker/](sync-worker/README.md) | — | Isolated optional free Cloudflare Worker + KV zero-knowledge sync blueprint (`worker.js`, `wrangler.toml`, `README.md`) enforcing `256 KB` cap, strict GitHub Pages CORS, AES-256-GCM envelope validation, and per-IP rate limiting. |
| [.gitattributes](.gitattributes) | 406 B | Enforces consistent LF line endings (`* text=auto eol=lf`, `*.sh text eol=lf`) and marks binary media (`*.pdf`, `*.webp`, `*.jpg`, `*.png`) cleanly across Windows/macOS/Linux. |
| [.github/workflows/validate.yml](.github/workflows/validate.yml) | 6,583 B | Automated GitHub Actions CI on push & pull requests: compiles `scripts/publish_story.py`, validates `data/catalog.json` + all `stories/*/content.json` schemas/uniqueness/disk assets, and syntax-checks all ES module `.js` files with `node --check`. |
| [.nojekyll](.nojekyll) | 0 B | Disables GitHub Pages legacy Jekyll processing for faster, pure static deployments. |
| [.gitignore](.gitignore) | 161 B | Excludes local `drafts/`, Python `__pycache__/`, `.venv/`, and OS metadata (`Thumbs.db`, `.DS_Store`). |
| [README.md](README.md) | 4,296 B | Quick-start repository overview, live links, modular architecture summary, and weekly publishing command reference. |
| [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md) | — | Comprehensive living technical documentation (this document). |
| [LICENSE](LICENSE) | 35,823 B | GNU General Public License v3.0. |
| [assets/css/tokens.css](assets/css/tokens.css) | 15,280 B | Core design system tokens for all 4 WCAG themes (`light`, `dark`, `sepia`, `high-contrast`), accessible typography modes (`default`, `hyperlegible`, `dyslexia-friendly`), UI text scale (`100%/115%/130%`), cross-browser hidden scrollbars, theme-switch transition suppression, reduced-motion guards, network toast styles, `.eq-bars` audio waves, and `@media (hover: hover)` button styles. |
| [assets/css/main.css](assets/css/main.css) | 26,503 B | Homepage layout: sticky desktop header + `.header-right`, CLS-reserving hero skeleton, Hero Comic Spread & speech bubble, Cast Grid, Student Studio callout, searchable Story Shelf, Formspree Feedback grid + rating radio pills, Creative Comic Footer, accessible `<dialog>` styles, and full mobile (`<= 680px`) `0px`-centered responsive rules. |
| [assets/css/reader.css](assets/css/reader.css) | 22,966 B | PDF Studio layout: `100dvh` viewport shell, zero-collision single-row topbar, slide-over Left Drawer, docked/overlay Right Study Studio (`1180px` threshold), stage-centered Floating Control Dock, 8 visual comfort/color-vision canvas filters, Reading Spotlight Ruler, Voice Studio cards, Active Recall blur cards, Quiz animations, Pomodoro card, `320px` ultra-small phone rules, and `@media (max-height: 460px)` landscape-phone rules. |
| [assets/js/prefs.js](assets/js/prefs.js) | 8,317 B | Persistent preferences manager (`sc_storytimes_prefs_v2`), zero-smear theme switching, live `<meta name="theme-color">` syncing, reading progress helpers, polite screen-reader `announce()`, and native `<dialog>` controller with Safari `pointerdown`/`pointerup` light-dismiss fallback. |
| [assets/js/net.js](assets/js/net.js) | 10,931 B | Network resilience & offline caching layer: `friendlyErrorMessage()`, `fetchCatalogResilient()` (`data/catalog.json` + `sc_storytimes_catalog_backup_v2`), `fetchStoryContentResilient(slug)` (`stories/<slug>/content.json` + `sc_storytimes_content_<slug>_v1` + graceful empty fallback), Cache API helpers `isIssueCachedOffline()` & `saveIssueOffline()`, Formspree Offline Outbox queue, network toast manager, live footer pill updater, and Service Worker registration. |
| [assets/js/library.js](assets/js/library.js) | 22,748 B | Homepage logic: loads lightweight `data/catalog.json`, fetches latest issue's `content.json` for Cast Showcase, renders Hero Spread & searchable Issues Shelf (matching title, subtitle, summary, topic, tags, and `searchableKeywords`), wires per-card **Save Offline / Saved Offline ✓** buttons, and drives Formspree Vanilla JS AJAX + Offline Outbox rollback. |
| [assets/js/reader.js](assets/js/reader.js) | 13,815 B | Clean native ES module orchestrator for the Student PDF Studio: composes `state.js`, `pdf-stage.js`, `voice-studio.js`, and `study-tools.js`, loads split `catalog.json` + `stories/<slug>/content.json`, wires `#save-offline-btn`, URL deep links, and global keyboard shortcuts. |
| [assets/js/reader/state.js](assets/js/reader/state.js) | 9,233 B | Shared reader `dom` cache, reactive `state` store, `escapeHtml()`, `localStorage` progress helpers (`sc_progress_<slug>`), drawer/backdrop viewport controllers, and right-tab activation. |
| [assets/js/reader/pdf-stage.js](assets/js/reader/pdf-stage.js) | 21,555 B | Vendored PDF.js worker init, HiDPI double-buffered canvas rendering, `IntersectionObserver` Webtoon lazy streaming, Single/Webtoon/2-Page switching, zoom/fit/rotate, Ctrl+Wheel/double-click/drag-pan/touch-swipe gestures, thumbnails, Reading Spotlight Ruler, Zen Mode, Fullscreen, Shortcuts dialog, and local PDF dropzone (`?mode=local`). |
| [assets/js/reader/voice-studio.js](assets/js/reader/voice-studio.js) | 16,562 B | Web Speech API young-boy voice auto-ranking (`scoreYoungBoyVoice`), `Energetic Boy` / `Comic Cast` / `Calm Study` styles, `detectBeatMood()`, prosody modulation, `Test Voice`, Play/Pause/Stop, and live `.eq-bars` beat highlighting. |
| [assets/js/reader/study-tools.js](assets/js/reader/study-tools.js) | 14,171 B | Active Recall blur cheat sheet, `crypto.getRandomValues` Fisher-Yates randomized quiz engine (`generateUniqueQuizSet`), per-page auto-saved notes, 25-minute Pomodoro timer, `.md` study sheet export, and bookmarks. |
| [assets/vendor/pdfjs/pdf.min.mjs](assets/vendor/pdfjs/pdf.min.mjs) | 352,645 B | Locally vendored Mozilla PDF.js v4.10.38 ES module runtime (zero third-party CDN risk). |
| [assets/vendor/pdfjs/pdf.worker.min.mjs](assets/vendor/pdfjs/pdf.worker.min.mjs) | 1,375,838 B | Locally vendored PDF.js v4.10.38 Web Worker for off-main-thread PDF decoding. |
| [data/catalog.json](data/catalog.json) | 1,858 B | Lightweight master catalog (`site` + `stories[]` listing metadata + `searchableKeywords`) keeping homepage downloads tiny even at 100+ weekly issues. |
| [stories/.../content.json](stories/from-messy-receipts-to-smart-decisions/content.json) | 25,130 B | Per-issue heavy study payload for Issue #1: `cast` portraits/quotes, 12 `keyTakeaways`, 15-question `quiz` bank, and 13 full page-by-page `pages` transcripts & scene alt-text descriptions. |
| [scripts/publish_story.py](scripts/publish_story.py) | 12,804 B | Python CLI publisher (`pypdf` + `Pillow`) that compresses raw PDFs (~90%+ smaller), generates `cover.webp` + `cover.jpg`, merges safely into `data/catalog.json` + `stories/<slug>/content.json` without losing any existing fields, builds `searchableKeywords`, and auto-increments `sw.js` cache versions. |
| [stories/.../story.pdf](stories/from-messy-receipts-to-smart-decisions/story.pdf) | 6,519,895 B | Web-optimized 13-page portrait comic PDF (`1150px` wide, JPEG q80, 91.0% smaller than the 69.43 MB original). |
| [stories/.../cover.webp](stories/from-messy-receipts-to-smart-decisions/cover.webp) | 195,002 B | High-priority WebP cover artwork extracted from Page 1 (preloaded for fast LCP). |
| [stories/.../cover.jpg](stories/from-messy-receipts-to-smart-decisions/cover.jpg) | 262,476 B | JPEG cover fallback & Open Graph social-share preview image. |
| [stories/.../cast-nima.webp](stories/from-messy-receipts-to-smart-decisions/cast-nima.webp) | 10,946 B | Authentic cropped comic portrait of **Nima** (CS University Student). |
| [stories/.../cast-gimi.webp](stories/from-messy-receipts-to-smart-decisions/cast-gimi.webp) | 14,574 B | Authentic cropped comic portrait of **Gimi** (AI Guide Robot). |
| [stories/.../cast-doctor.webp](stories/from-messy-receipts-to-smart-decisions/cast-doctor.webp) | 14,968 B | Authentic cropped comic portrait of **Dr. Data Audit** (Dirty Data Clinic Specialist). |

---

## 5. Issue #1 Content Breakdown & Cast Universe

### Issue #1: *From Messy Receipts to Smart Decisions*
- **Slug:** `from-messy-receipts-to-smart-decisions`
- **Topic:** Data Warehousing, ETL, Dimensional Modeling & OLAP
- **Format:** 13 vertical 9:16 portrait illustrated comic pages (`~6 min` read, `6.2 MB` web PDF)
- **Tags:** `OLTP`, `Data Warehouse`, `ETL`, `Preprocessing`, `Star Schema`, `SCD`, `OLAP`

### Cast of Characters
1. **Nima** *(CS University Student)* — Curious, relatable protagonist representing university CS students preparing for exams (*"Wait, why did one 5-year sales report freeze the whole MegaMart checkout?"*).
2. **Gimi** *(AI Guide Robot)* — Upbeat, futuristic companion who opens glowing portals into Data Warehouses, ETL factories, and 3D OLAP cubes.
3. **Dr. Data Audit** *(Dirty Data Clinic Specialist)* — Wise mentor running the Dirty Data Clinic with Same-Class Mean syringes, Binning buckets, and the Normalization Shrink-Ray.

### Complete 13-Page Story Map
| Page | Heading | Core CS Exam Concepts Covered |
| :---: | :--- | :--- |
| 1 | MegaMart Checkout Freeze | OLTP (Read, Add, Change, Delete) vs. Read-Only Data Warehouse |
| 2 | The Four Pillars of a Data Warehouse | **S-I-N-T** memory trick: Subject-Oriented, Integrated, Non-Volatile, Time-Variant |
| 3 | BI Analytics Levels & SMART KPIs | Descriptive, Diagnostic, Predictive, Prescriptive; BI Back-End vs. Front-End; **SMART** KPIs before building DW |
| 4 | The ETL Factory | Extract, Transform (Cleaning, Deduplication, Format Revision, Derivation, Joining, Splitting, Summarization, Encryption), Staging, Load (**Full Load** vs. **Incremental Load**) |
| 5 | Data Warehouse vs. Data Lake & Apriori | Schema-on-Write (**ETL**) vs. Schema-on-Read (**ELT**); KDD Data Mining & **Apriori** (Support & Confidence) |
| 6 | The Dirty Data Clinic | Incomplete, Noisy, and Inconsistent data; Same-Class Mean Imputation; **Binning** (Equal-Frequency & Equal-Width; Bin Mean, Median, Boundaries) |
| 7 | Normalization, Reduction & Discretization | **Min-Max (0 to 1)**, Z-Score, Decimal Scaling; Data Reduction; Discretization (Young / Middle Age / Senior) |
| 8 | Data Marts: Inmon vs. Kimball | Dependent / Independent / Hybrid Data Marts; **Inmon** (Top-Down consistency) vs. **Kimball** (Bottom-Up speed) |
| 9 | Star vs. Snowflake & Fact Grain | Star Schema (fast, denormalized) vs. Snowflake (normalized, space-saving); **Fact Grain**; **3 Measures** (Additive, Semi-Additive, Non-Additive); 4 Fact Table types |
| 10 | Dimensions, Surrogate Keys & SCDs | Context (Who/What/Where/When), Surrogate Keys, Hierarchies; **SCD Types 0, 1, 2, 3, 4, and 6** (Maya moving Colombo → Kandy) |
| 11 | OLAP Engines & Multidimensional Cube | OLTP vs. OLAP; **MOLAP** (Cube), **ROLAP** (Relational), **HOLAP** (Hybrid); 3D Cube (Time × Location × Product) |
| 12 | The 5 OLAP Moves | **Slice**, **Dice**, **Roll-Up**, **Drill-Down**, **Pivot** |
| 13 | Exam Summary Roadmap | End-to-end visual cheat-sheet recap (*"Go Smash 60+ Marks!"*) |

---

## 6. Design System, Themes, Typography & Motion

### Visual Identity: Indie Graphic-Novel & Study Studio
Rather than generic SaaS templates, SC-StoryTimes uses an authentic comic-zine visual grammar:
- **Halftone Ben-Day Paper Backdrop:** Subtle radial-dot print texture (`16px × 16px`, ~6.5% opacity) that adds tactile comic personality while preserving >12:1 text contrast.
- **Crisp Ink Panel Framing:** `2.5px–3px solid var(--border-ink)` outlines paired with hard offset comic shadows (`6px 6px 0 var(--border-ink)`).
- **Comic Gold Stamps:** `.comic-stamp` badges set in `Bangers` for issue numbers (`ISSUE #01 NOW LIVE`), `STUDENT PDF STUDIO`, `NEXT WEEK`, and `READER VOICE`.
- **Speech Bubbles:** Rounded ink-bordered dialogue boxes echoing the comics' own panels.

### 4 Built-In WCAG-Verified Themes (`assets/css/tokens.css`)
Switching themes updates `data-theme`, suppresses transition smearing via `.theme-switching` across a single frame, and updates `<meta name="theme-color">` so mobile browser address bars match the theme seamlessly:

| Theme (`data-theme`) | Background (`--bg`) | Surface (`--surface`) | Ink (`--ink`) | Accent (`--accent`) | Meta Theme Color |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Paper Light** *(default)* | `#faf7f0` | `#ffffff` | `#0f172a` | `#1d4ed8` | `#faf7f0` |
| **Studio Dark** | `#0b101b` | `#131b2e` | `#f8fafc` | `#38bdf8` | `#0b101b` |
| **Warm Sepia** | `#f4ead9` | `#fcf7ee` | `#271c12` | `#1e40af` | `#f4ead9` |
| **High Contrast (WCAG AAA)** | `#000000` | `#000000` | `#ffffff` | `#ffee58` | `#000000` |

### Typography Stack & Accessible Font Modes
- **Comic Stamps:** `Bangers` (used selectively on small stamps only).
- **Headings / Display:** `Space Grotesk` (`text-wrap: balance`).
- **Body / UI:** `Plus Jakarta Sans` (`text-wrap: pretty`, non-blocking Google Fonts load via `media="print" onload="this.media='all'"` so slow networks never stall first paint).
- **Numeric / Code / Shortcuts:** `JetBrains Mono` with `font-variant-numeric: tabular-nums` on timers, zoom %, page counters, and quiz scores to eliminate numeric jitter.
- **Accessible Overrides (`data-font`):**
  - `hyperlegible`: Switches display & body to Braille Institute's **Atkinson Hyperlegible** (distinct `1/I/l` and `0/O`).
  - `dyslexia-friendly`: Atkinson Hyperlegible + increased letter-spacing (`0.045em`), word-spacing (`0.14em`), and line-height (`1.85`).
- **UI Text Scale (`data-text-scale`):** `100%`, `115%`, `130%` scaling root `rem` cleanly.

### Motion & Hidden Scrollbars
- **Hidden Scrollbars Everywhere:** `scrollbar-width: none`, `-ms-overflow-style: none`, and `::-webkit-scrollbar { display: none; }` keep all containers sleek across Chrome, Edge, Safari, and Firefox without impairing touch, wheel, or keyboard scrolling.
- **Purposeful 60fps Animations:** Composite-only (`transform`, `opacity`), never `transition: all`, strictly gated behind `@media (prefers-reduced-motion: no-preference)` and `html:not([data-reduce-motion="true"])`:
  - Staggered hero entrance (`100ms` stagger, `300ms ease-out`).
  - Tactile button press scale (`0.96` on `:not(:disabled):active`).
  - Desktop hover card lift (`@media (hover: hover)` only—prevents sticky hover on touchscreens).
  - Single/2-Page turn reveal (`180ms ease-out`), dialog pop-in (`240ms`), animated 3-bar `.eq-bars` audio waves, quiz pop/shake feedback, and slide-in network toasts.

---

## 7. Homepage Library Architecture

Built in [index.html](index.html) + [assets/js/library.js](assets/js/library.js):
1. **Responsive Header:**
   - **Desktop (`> 680px`):** Sticky bar with `SC-StoryTimes` brand on the left, primary links (`Issues`, `PDF Studio`, `Feedback`) + **Theme** and **A11y** buttons pinned cleanly to the far right (`.header-right`).
   - **Mobile (`<= 680px` & short landscape `<= 480px` height):** Non-sticky, dead-centered (`0px` horizontal offset) so sticky chrome never eats viewport space while scrolling.
2. **Hero Comic Spread:** Preloaded `cover.webp` (`fetchpriority="high"`) with tilted `ISSUE #01` stamp, `13 PAGES` pill, speech-bubble summary, metadata chips, **Continue on page X / Read Issue #1** primary CTA (reads `localStorage` reading progress automatically), **Take Exam Quiz** deep-link, and **Download PDF**. Uses a height-reserved `.hero-skeleton` to keep Core Web Vitals CLS near `0`.
3. **Inside the Story World (Cast Strip):** Real cropped portraits of Nima, Gimi, and Dr. Data Audit with character quotes; stacks cleanly centered on mobile.
4. **Student PDF Studio Callout:** Summarizes key study tools with direct links to **Open PDF Studio** and **Preview local PDF**.
5. **All Published CS Issues Shelf:** Real-time search across titles, subtitles, summaries, topics, tags, and `searchableKeywords` (extracted from exam takeaways without fetching full transcripts) + topic filter pills + per-card **Save Offline / Saved Offline ✓** button + empty-state recovery button + weekly upcoming issue card.
6. **Public Reader Feedback Section (`#feedback`):** Full Formspree AJAX feedback & CS topic voting panel (detailed in Section 11).
7. **Creative Comic-Zine Footer:** Diagonal cobalt/gold comic stripe, brand emblem, mission statement, live **Online & ready for offline reading** status pill, structured **Explore** and **Community & Tools** link columns, Accessibility modal trigger, GPL v3 colophon, and **Back to top ↑** button.

---

## 8. Student PDF Studio & Study Tools Deep Dive

Built in [reader.html](reader.html), [assets/css/reader.css](assets/css/reader.css), and the modular native ES module suite under `assets/js/reader/`:
- [assets/js/reader.js](assets/js/reader.js) — Entry-point orchestrator loading split `catalog.json` + `content.json`, wiring `#save-offline-btn`, URL deep links, and keyboard shortcuts.
- [assets/js/reader/state.js](assets/js/reader/state.js) — Shared DOM/state store, `escapeHtml()`, `localStorage` progress helpers, and overlay/drawer controllers.
- [assets/js/reader/pdf-stage.js](assets/js/reader/pdf-stage.js) — PDF.js worker, HiDPI double-buffered canvas rendering, Webtoon `IntersectionObserver`, layouts, zoom/fit/rotate, gestures, thumbnails, Reading Spotlight Ruler, Zen Mode, and local PDF previewer.
- [assets/js/reader/voice-studio.js](assets/js/reader/voice-studio.js) — Young-boy voice auto-ranking, 3 emotional delivery styles, mood detection, `Test Voice`, and live beat highlighting.
- [assets/js/reader/study-tools.js](assets/js/reader/study-tools.js) — Active Recall blur cheat sheet, cryptographically randomized CS quiz engine, personal notes, 25-minute Pomodoro timer, `.md` export, and bookmarks.

### Reliable Local PDF.js Rendering Engine
- **Locally Vendored PDF.js v4.10.38** (`pdf.min.mjs` + `pdf.worker.min.mjs`): Zero dependency on external CDNs, immune to CDN outages, ad-blockers, or CORS issues, and fully cacheable by the Service Worker for offline reading.
- **HiDPI Crisp Rendering:** Scales canvas backing resolution by `Math.min(window.devicePixelRatio || 1, 2.25)` so comic lettering remains razor-sharp on Retina/HiDPI phones and laptops.
- **Flicker-Free Double-Buffered Swapping:** On zoom, rotate, or resize, PDF.js renders onto a fresh offscreen `<canvas>` and swaps it into `.pdf-page-slot` atomically—zero white flashes or scroll jumps.
- **Progressive Webtoon Streaming:** In continuous `Webtoon` scroll mode, an `IntersectionObserver` (`rootMargin: 700px`) renders visible and nearby pages on demand while automatically tracking the current page as you scroll.

### Flexible Layout & Viewport Ergonomics
- **Slim Single-Row Top Bar (`54px`, `44px` in mobile landscape):** Left (`Library`, `Pages` drawer toggle, truncated title), Center (`Single | Webtoon | 2-Page` segmented switch), Right (`Listen`, `Study Studio`, `Accessibility`, `Open PDF`, `Save Offline`, `Download`). Zero element collisions tested from `320px` to `1440px` and `844×390` landscape.
- **Stage-Centered Floating Control Dock:** Anchored inside `.pdf-stage-shell` (so it always centers under the PDF canvas and never overlaps the docked Study Studio!): `Prev`, `Page Jump Input / Total`, `Next`, `Zoom - / Readout / +`, `Fit Page`, `Fit W`, `Rotate 90°`, `Bookmark ★`, `Ruler`, `Focus (Zen)`, `Share`, `Fullscreen`, and `Shortcuts (?)`.
- **Smart Overlay vs. Docked Drawers:**
  - `>= 1180px`: Right **Study Studio** (`380px`) docks seamlessly beside the canvas; Left **Pages & Bookmarks** rail (`260px`) slides over with click-to-dismiss backdrop so the canvas never jumps horizontally.
  - `< 1180px`: Both Left and Right drawers slide over with dimmed backdrop so laptops, tablets, and phones give **100% width** to the comic page.
- **Pro Viewing Gestures:**
  - `Ctrl` / `Cmd` + Mouse Wheel zoom
  - Double-click page to toggle Fit ↔ `145%` zoom
  - Click-and-drag panning (grab cursor) when zoomed wider than viewport
  - Touch swipe Left / Right in `Single` and `2-Page` modes
  - `Rotate 90°` clockwise (`0° / 90° / 180° / 270°`)

### The 4-Tab Student Study Studio
1. **Tab 1 — `Listen` (Voice Studio & Synced Comic Transcript):** Friendly emotional Read-Aloud controls (detailed in Section 9) + scene description + clickable comic dialogue bubbles that highlight live as each line is spoken.
2. **Tab 2 — `Cheat Sheet` (Active Recall Exam Notes):** Lists all 12 core CS takeaways with one-click `Page X` jumps. Toggling **Blur Answers** activates **Active Recall Study Mode**, blurring every explanation (`filter: blur(6px)`) so students test their memory before tapping **Reveal** on individual cards.
3. **Tab 3 — `Quiz` (Randomized Self-Test):** Draws a unique 6-question randomized quiz from the 15-question bank with shuffled options (detailed in Section 10).
4. **Tab 4 — `My Notes` (Personal Study Notebook, Pomodoro & Export):**
   - **Per-Page Auto-Saved Notes:** Textarea bound to the current page number (`localStorage`), with a jumpable index of all saved notes across the issue.
   - **25-Minute Pomodoro Study Sprint Timer:** Built-in countdown (`tabular-nums`) with `Start / Pause / Resume / Reset` and completion announcement.
   - **Export Study Sheet (`.md`):** Generates and downloads a clean Markdown file (`<slug>-study-sheet.md`) combining the issue's Exam Key Concepts, your Bookmarked Pages, and all your Personal Page Notes for last-minute revision.

### Private Local PDF Preview (`reader.html?mode=local`)
Students and authors can drag-and-drop or browse any `.pdf` from their computer/phone. It reads into a browser `ArrayBuffer` (100% private, never uploaded), renders in the full Studio, and automatically calls PDF.js `page.getTextContent()` so even text-based lecture PDFs get automatic transcript bubbles and Read-Aloud audio!

### Complete Keyboard Shortcuts
| Key | Action |
| :--- | :--- |
| `←` / `K` | Previous page |
| `→` / `J` | Next page |
| `+` / `=` or `-` | Zoom in / Zoom out |
| `0` | Reset zoom to Fit Page |
| `S` | Start or stop Read Aloud narration |
| `T` | Toggle Study Studio drawer |
| `G` | Toggle Pages & Saved Bookmarks drawer |
| `B` | Bookmark / unbookmark current page |
| `R` | Toggle Reading Spotlight Ruler |
| `Z` | Toggle distraction-free Focus (Zen) Mode (`Esc` exits) |
| `F` | Toggle Fullscreen |
| `A` | Open Display & Accessibility settings |
| `?` | Open Keyboard Shortcuts guide |

---

## 9. Friendly Emotional Voice & Read-Aloud Engine

Implemented in [assets/js/reader/voice-studio.js](assets/js/reader/voice-studio.js) using the browser's Web Speech API (`window.speechSynthesis`):

1. **Smart Young-Boy Voice Auto-Ranking (`scoreYoungBoyVoice`):**
   - Listens to `voiceschanged` and scores available English voices, prioritizing crisp Neural/Online bright male voices (`Microsoft Andrew/Brian/Christopher/Guy/Eric/Steffan Online (Natural)`, `Google US English`, `Google UK English Male`, `Liam`, `Ryan`, `Aaron`, `Alex`, `Daniel`) over flat legacy desktop voices, while exposing a full **Browser Voice `<select>`** dropdown so readers can choose any installed voice.
2. **3 Expressive Voice Styles:**
   - **Energetic Boy *(default)*:** Warm, lively young student delivery (`rate: 1.05x`, `pitch: 1.14x`) with natural enthusiasm lifts on exclamations and questions.
   - **Comic Cast:** Multi-character vocal acting—automatically detects speaker turns (**Nima**, **Gimi**, **Dr. Data Audit**, **Manager**, **Narrator**), strips stiff stage tags (`"Nima asks:"`) so lines speak conversationally, and shifts pitch, rate, and breathing pauses per character.
   - **Calm Study:** Clear, relaxed exam-review cadence (`rate: 0.96x`, `pitch: 1.04x`).
3. **Emotion Detection & Mood Badges (`detectBeatMood`):**
   - Classifies every comic beat (`Urgent`, `Curious`, `Excited`, `Cheerful`, `Wise`, `Friendly`, `Warm`), displays the mood badge on each clickable dialogue card, and applies subtle pitch/rate/pause modulation (`150ms–240ms` breathing pauses between beats).
4. **Full Playback Suite:**
   - `Play Page / Restart`, `Pause / Resume`, `Stop`, **`Test Voice`** (speaks a quick friendly Nima sample immediately), `Speed` (`0.8x–1.5x`), `Warmth / Pitch` (`0.85x–1.35x`), `Auto-advance pages while listening`, clickable beat jump, and live 3-bar `.eq-bars` wave animation.

---

## 10. Cryptographically Randomized CS Quiz Engine

To guarantee that **no two students (or consecutive retries) receive the same quiz**:
- **15-Question Exam Bank:** Issue #1 includes 15 original CS exam questions in [stories/from-messy-receipts-to-smart-decisions/content.json](stories/from-messy-receipts-to-smart-decisions/content.json) spanning all 13 comic pages (OLTP, S-I-N-T, BI analytics levels, SMART KPIs, ETL Full vs. Incremental Load, Data Warehouse vs. Data Lake, Apriori Support & Confidence, Dirty Data Binning, Min-Max Normalization, Discretization, Inmon vs. Kimball, Star vs. Snowflake, SCD Type 2, MOLAP/ROLAP/HOLAP, and OLAP Roll-Up).
- **True Entropy Shuffling (`cryptoShuffle`):** Uses `window.crypto.getRandomValues(new Uint32Array(1))` Fisher-Yates shuffling (with safe `Math.random` fallback on legacy environments) to:
  1. Draw **6 unique questions** per attempt (checking `lastQuizSignature` so clicking **New Random Quiz** never repeats the previous set).
  2. **Independently shuffle the A/B/C/D answer choices** for every question and dynamically remap `answerIndex`.
- **Combinatorial Uniqueness:** $\binom{15}{6} \times 6! \times (4!)^6 > 6.9 \times 10^{14}$ (over **690 trillion** unique quiz permutations).
- **Interactive Learning Loop:** Instant visual confirmation (green pop for correct, subtle shake for wrong), score tracker (`Score: X / 6`), concise explanation, and a one-click **`Review Page X`** button that jumps the PDF straight to the relevant comic page.

---

## 11. Public Feedback System & Offline Rollback Outbox

Integrated into [index.html](index.html) (`#feedback`), [assets/js/library.js](assets/js/library.js), and [assets/js/net.js](assets/js/net.js):
- **Formspree Endpoint:** `https://formspree.io/f/mrpkjrvy`
- **Integration Pattern:** Vanilla JS AJAX (`fetch` with `Accept: application/json`) tailored to our bundler-free static site, while retaining `action="https://formspree.io/f/mrpkjrvy" method="POST"` on `<form>` as a progressive-enhancement fallback.
- **User-Friendly Features:**
  - **Quick-Fill CS Topic Chips:** One tap on *SQL & Indexing*, *OS & Deadlocks*, *Networking & TCP/IP*, *Algorithms & Graphs*, or *ML Fundamentals* selects `"Request next CS topic"` and pre-fills the message box.
  - **Accessible 5-Point Rating Radio Pills:** `5/5 Awesome` down to `1/5 Issue`.
  - **Rich Context Fields:** Category selector, auto-populated Related Issue dropdown, optional Name/Nickname, optional Email (`spellcheck="false"`, `inputmode="email"`), required Message textarea, dynamic `_subject` (`[SC-StoryTimes] Category (Rating)`), and hidden `_gotcha` spam honeypot.
  - **WCAG 2.2 Validation:** Validates on submit (never disables submit prematurely), sets `aria-invalid="true"` + `aria-describedby` inline error messages, and moves focus to the first invalid field.
- **Smart Offline Rollback Outbox:**
  - If the user submits while offline—or if internet cuts out mid-request—the message is **never lost**. It is automatically saved to `sc_storytimes_feedback_outbox_v1` in `localStorage`, displays a warm explanation banner + an Outbox bar (`Retry now` / `Discard`), and **automatically sends to Formspree the moment the browser's `online` event fires**.

---

## 12. Offline-First PWA & Exception Handling

Implemented across [sw.js](sw.js), [manifest.webmanifest](manifest.webmanifest), and [assets/js/net.js](assets/js/net.js):

### Caching Architecture (`sw.js` — `sc-storytimes-v8`, On-Demand Save & Unsave Offline)
To scale smoothly to 50–150+ weekly issues without forcing first-time visitors to download hundreds of megabytes during `install`, `CORE_ASSETS` precaches **only the slim app shell** (HTML, CSS, shared `assets/cast/*.webp`, modular JS including `memory.js`, `vault.js`, `notice.js`, `discussions.js`, vendored PDF.js, and `data/catalog.json` — strictly excluding `creator-kit/` and `sync-worker/`):

| Resource Type | Strategy | Behavior During Sudden Internet Cut |
| :--- | :--- | :--- |
| HTML pages (`index.html`, `reader.html`, `404.html`), `data/catalog.json` & `stories/<slug>/content.json` | **Network-First → Cache Fallback** | Always serves latest updates online; falls back instantly to cached copy offline (plus per-catalog and per-story `localStorage` backups in `net.js`). |
| `stories/<slug>/story.pdf`, `cover.webp`, `cover.jpg`, `cast-*.webp` & Static Assets | **Cache-First + Background Update (On-Demand + Unsave)** | Any opened or saved issue caches into `RUNTIME_CACHE`; toggleable **Save Offline / Saved Offline ✓ · Unsave** controls on the Hero Spread, Story Cards, Reader top bar, and Vault Offline Manager let students cache or evict issues cleanly while preserving notes, bookmarks, and preferences. |
| Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`) | **Cache-First with `204` Offline Degradation** | Cached fonts render offline; if uncached offline, degrades silently to system sans-serif without blocking. |

### Friendly Human Exception Messages (`friendlyErrorMessage`)
Every technical failure is translated into clear, calm, actionable guidance:
- **Offline during PDF load:** Offers cached stories or 1-click Local PDF Preview.
- **Password-protected local PDF:** Explains clearly to unlock it first.
- **Corrupted / non-PDF file:** Suggests choosing a valid `.pdf`.
- **Unknown `?story=` URL slug:** Automatically opens the latest CS issue with a friendly informational toast.
- **Unsupported Speech Synthesis:** Guides user directly to the synced Transcript tab.
- **Live Connectivity Feedback:** Slide-in `.net-toast` + footer `#footer-net-pill` immediately notify users when offline mode activates and when connectivity recovers.

---

## 13. Accessibility (WCAG 2.2) & Cross-Device Engineering

Audited and hardened against `better-accessibility`, `better-typography`, `better-ui`, `better-layout`, `viewport-audit`, `modern-web-guidance`, and Vercel `web-design-guidelines`:
- **Keyboard & Screen Readers:** First-focusable Skip Links on both pages, semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>`), native `<button>`/`<a>`/`<dialog closedby="any">`, visible `3px` `:focus-visible` rings, `scroll-padding-block-start` + `scroll-padding-block-end` so sticky/fixed bars never obscure focused elements (WCAG 2.4.11), and stable empty `role="status" aria-live="polite"` announcement regions.
- **Visual Comfort & Color-Vision Filters (Reader):** 8 canvas filters applied strictly to PDF pages (never degrading UI legibility): `Original`, `Warm Night Tint`, `Smart Dark Pages` (`invert(0.91) hue-rotate(180deg)`), `High Contrast Boost`, `Grayscale`, plus SVG `feColorMatrix` **Protanopia**, **Deuteranopia**, and **Tritanopia** Assist + custom Brightness (`70%–130%`) and Contrast (`80%–150%`) sliders.
- **Reading Spotlight Ruler:** Movable horizontal focus mask (`R` key or dock button) reducing visual overwhelm for ADHD and low-vision readers.
- **Cross-Browser Mobile Safeguards:**
  - `16px` (`1rem`) minimum font-size on inputs/selects (`#page-jump-input`, `#tts-voice-select`, form fields) preventing iOS Safari auto-zoom.
  - All `:hover` rules wrapped in `@media (hover: hover)` + `-webkit-tap-highlight-color: transparent` preventing stuck hover states on touchscreens.
  - `overscroll-behavior: contain` on drawers, PDF stage, `dialog:modal`, and `dialog::backdrop` preventing background scroll chaining.
  - `viewport-fit=cover` + `env(safe-area-inset-*)` notch/home-indicator clearance.
  - `100vh` + `100dvh` dual declaration for mobile browser address bar stability.
  - Explicit `background-color` and `color` on `<select>`/`<option>` fixing Windows Dark Mode contrast.
  - Zero `user-scalable=no` or `maximum-scale=1` (full pinch-zoom accessibility preserved).

---

## 14. Data Schemas & Browser Storage Reference

### `localStorage` Keys
| Key | Stored Data |
| :--- | :--- |
| `sc_storytimes_prefs_v2` | `{ theme, font, textScale, reduceMotion, pageFilter, brightness, contrast, readingMode, ttsStyle, ttsVoiceName, ttsRate, ttsPitch }` |
| `sc_progress_<slug>` | `{ page, bookmarks: [number], notes: { "<page>": "string" }, quizAttempts, bestScore, lastScore, lastQuizTotal, completed, updatedAt }` |
| `sc_storytimes_offline_slugs_v1` | `["<slug>", ...]` (saved offline issue registry synced with Cache API) |
| `sc_storytimes_welcome_dismissed_v1` | `"true"` when permanently dismissed on this browser (`sessionStorage` key `sc_storytimes_notice_session_v1` tracks intra-session navigation) |
| `sc_storytimes_profile_v1` | `{ firstVisitAt, lastActiveAt, totalPagesRead, lastStorySlug }` |
| `sc_storytimes_catalog_backup_v2` | `{ data: <catalog.json>, savedAt }` (lightweight offline catalog fallback) |
| `sc_storytimes_content_<slug>_v1` | `{ data: <content.json>, savedAt }` (per-issue offline study content fallback) |
| `sc_storytimes_feedback_outbox_v1` | `[{ id, payload, queuedAt }]` (Formspree offline rollback queue) |

### Split Multi-Issue JSON Schema

**1. Lightweight Listing Catalog (`data/catalog.json`):**
```json
{
  "site": { "name": "SC-StoryTimes", "tagline": "...", "author": "Nimna", "cadence": "New CS story every week" },
  "stories": [
    {
      "slug": "from-messy-receipts-to-smart-decisions",
      "issue": 1,
      "title": "Story Title",
      "subtitle": "Short CS Subtitle",
      "topic": "Primary Topic",
      "tags": ["Tag1", "Tag2"],
      "publishedDate": "YYYY-MM-DD",
      "pageCount": 13,
      "readMinutes": 6,
      "pdfPath": "stories/<slug>/story.pdf",
      "pdfBytes": 6506704,
      "pdfSizeLabel": "6.2 MB",
      "archivePdfUrl": "",
      "coverWebp": "stories/<slug>/cover.webp",
      "coverJpg": "stories/<slug>/cover.jpg",
      "summary": "Short story hook.",
      "characters": ["Nima", "Gimi"],
      "hasTranscript": true,
      "quizCount": 15,
      "searchableKeywords": "OLTP vs. Data Warehouse, S-I-N-T Properties, ..."
    }
  ]
}
```

**2. Per-Issue Study Payload (`stories/<slug>/content.json`):**
```json
{
  "slug": "from-messy-receipts-to-smart-decisions",
  "issue": 1,
  "cast": [{ "name": "", "role": "", "avatar": "", "quote": "" }],
  "keyTakeaways": [{ "term": "", "detail": "", "page": 1 }],
  "quiz": [{ "question": "", "options": ["A", "B", "C", "D"], "answerIndex": 0, "explanation": "", "page": 1 }],
  "pages": [{ "page": 1, "heading": "", "alt": "", "transcript": "" }]
}
```

---

## 15. Weekly Publishing Workflow (`publish_story.py`)

Adding a new weekly CS comic takes **two commands**:

### Step 1: Optimize PDF, Generate Covers & Register Issue
Requires Python 3.10+ with `pypdf` and `Pillow` (already installed locally):

```powershell
python scripts/publish_story.py "path\to\Your_New_Comic.pdf" `
  --title "Your Story Title" `
  --subtitle "Short CS topic subtitle" `
  --topic "Operating Systems" `
  --tags "Threads,Deadlocks,Scheduling,Mutex" `
  --summary "Nima and Gimi enter the OS kernel to untangle a deadlock."
```

**What the script automatically does:**
1. Extracts raw raster pages from the source PDF (supporting `/FlateDecode`, `/DCTDecode`, RGB/RGBA).
2. Resizes to `--max-width 1150` (default) and re-encodes as crisp JPEG (`--quality 80`, `subsampling=2`) inside `stories/<slug>/story.pdf` — reducing typical ~70 MB AI/NotebookLM PDFs by **~90% (down to ~5–6 MB)**.
3. Generates `stories/<slug>/cover.webp` (`720px` wide) and `stories/<slug>/cover.jpg` from Page 1.
4. Merges safely onto any existing `data/catalog.json` entry and `stories/<slug>/content.json` file—preserving 100% of hand-authored `cast`, `keyTakeaways`, `quiz`, `pages`, `characters`, and custom metadata while refreshing `searchableKeywords`, `hasTranscript`, and `quizCount`.
5. Automatically increments `CACHE_VERSION` and `RUNTIME_CACHE` in [sw.js](sw.js) (e.g., `sc-storytimes-v6` → `sc-storytimes-v7`; pass `--no-bump-sw` to skip) so returning visitors immediately receive the updated catalog.

### Step 2: (Optional) Add Transcripts, Exam Cheat Sheet & 12–15 Quiz Questions
Open `stories/<slug>/content.json` and populate `cast`, `pages`, `keyTakeaways`, and `quiz` for the new issue to unlock Emotional Read-Aloud audio, Active Recall blur cards, and unique randomized quizzes. Re-running `publish_story.py` afterwards safely preserves all authored arrays and rebuilds `searchableKeywords` in `data/catalog.json`.

### Step 3: Commit, Push & Automated CI Validation
```powershell
git add .
git commit -m "Publish Issue #2: Your Story Title"
git -c http.postBuffer=1048576 -c http.version=HTTP/2 push origin main
```
*(Using `http.postBuffer=1048576` with `HTTP/2` streams uploads reliably on slower home connections and avoids HTTP 408 timeouts. On push, `.github/workflows/validate.yml` automatically validates `publish_story.py`, `catalog.json`, all `content.json` files, referenced media assets, and ES module JS syntax.)*

---

## 16. Performance, Browser QA & Verification Benchmarks

All checks were executed against real headless Google Chrome via **Playwright** and verified on the live GitHub Pages deployment (`69fa957`):

### Core Web Vitals & Multi-Device Matrix
| Viewport | Home Overflow | Reader Overflow | Home CLS | Verified Highlights |
| :--- | :---: | :---: | :---: | :--- |
| **Small Phone (`320×568`)** | `0px` | `0px` | `0.0000` | Exact `320px` fit, zero topbar clip, centered mobile layout |
| **iPhone SE (`375×667`)** | `0px` | `0px` | `0.0000` | Clean non-sticky header, crisp centered UI |
| **iPhone 14 (`390×844`)** | `0px` | `0px` | `0.0000` | **`0px` center offset** on brand, nav, actions, cover, cast, footer pill |
| **Phone Landscape (`844×390`)** | `0px` | `0px` | `0.0000` | Zero topbar collisions, compact 23% landscape chrome |
| **Tablet (`768×1024`)** | `0px` | `0px` | **`0.0323`** *(down from `0.6575`)* | Full-width comic stage + overlay Study Studio |
| **Desktop (`1440×900`)** | `0px` | `0px` | **`0.0147`** *(down from `0.5233`)* | Theme & A11y pinned far right; docked Study Studio + stage-centered dock |

### End-to-End Automated Test Coverage
- **Zero Console Errors / Zero Uncaught Page Errors** across all viewports.
- **True Offline Reload (`set_offline(True)`):** Service Worker (`sc-storytimes-v6`) caches the app shell + on-demand PDF/content (including via the **Save Offline** button), serves `index.html` and `reader.html` offline, and renders the 13-page PDF `<canvas>` with zero internet connection + displays friendly offline toast.
- **Offline Feedback Rollback:** Submitting `#feedback-form` while offline queues the message into `#feedback-outbox-bar` with friendly guidance and zero data loss.
- **Quiz Uniqueness:** Confirmed two independent browser contexts receive different randomized sets (`u1 != u2`) and clicking **New Random Quiz** generates a fresh non-repeating set (`u1 != retry`).
- **All Controls Exercised:** Search/Filter/Clear, 4 Themes + `<meta name="theme-color">`, A11y modal + reset, Page Next/Prev/Jump, Webtoon/2-Page/Single, Zoom/Fit/Rotate, Ruler, Zen Mode, Shortcuts, Bookmarks/Thumbnails, Voice Studio styles + `Test Voice`, Active Recall Blur + Reveal, Personal Notes + Pomodoro Timer + `.md` download, and Local PDF dropzone.

---

## 17. Architecture Decisions & Future Roadmap (Giscus / MongoDB)

### Why Static-First Was Chosen Over MongoDB Right Now
- GitHub Pages is static-only and cannot safely hold a MongoDB Atlas connection string without adding a separate backend API server.
- Serving lightweight `data/catalog.json` (1.8 KB), on-demand `stories/<slug>/content.json`, and optimized PDFs from GitHub's global CDN is **faster (~20ms), free, Git-versioned, and zero-maintenance**, comfortably scaling past 150 weekly issues.
- Student notes, bookmarks, and preferences persist instantaneously via `localStorage` with zero login friction, and public feedback is already handled cleanly by Formspree.

### Implemented & Live Zero-Cost Architecture
1. **Live Zero-Backend Public Discussions (`assets/js/discussions.js` + `giscus.json`):** Dedicated `#discuss-dialog` (`<dialog closedby="any">`, width `min(92vw, 720px)`, `?story=<slug>&tab=discuss`) wired live to `NimnaOfficial/SC-StoryTimes` (`Issue Discussions` category, strict per-slug matching `data-strict="1"`, origin-locked via `giscus.json` to `https://nimnaofficial.github.io` + local dev ports), synced live across all 4 WCAG themes (`light`, `dark_dimmed`, `noborder_light`, `dark_high_contrast`) with a loading skeleton and zero-error offline/local fallback cards.
2. **Zero-Knowledge Portable Encrypted Vault & Optional Cloud Key-Sync (`assets/js/vault.js` + `sync-worker/`):** Encrypts unified browser memory (`assets/js/memory.js`, including `missedQuestions[]` weak spots) locally with `PBKDF2-SHA256` (`310,000` iterations) + `AES-256-GCM` (with AAD `"SC-StoryTimes-Vault-v1"`) into `.enc.json` files or `SCV1.` codes. Deploy the isolated Cloudflare Worker + KV store in `sync-worker/` (`GET/PUT /vault/<sha256-vaultId>`, max `256 KB`, multi-origin `ALLOWED_ORIGINS`, zero-KV-write isolate rate limiting, and `ETag`/`If-Match` `409 Conflict` guard) and set `VAULT_SYNC_ENDPOINT` in `assets/js/vault.js` whenever you want automatic private device-to-device sync.
3. **Permanent Shared Cast, Portable Motioned Menu, Container-Query Reader Chrome & Weekly Creator Kit (`assets/cast/` + `assets/js/menu.js` + `assets/js/search-palette.js` + `creator-kit/`):** Global `mainCast` (`assets/cast/nima.webp`, `assets/cast/gimi-v2.webp`) merges seamlessly with each issue's Guest NPCs; shared **Portable Motioned Hamburger Menu** (`assets/js/menu.js`) declutters topbars and floating docks across all viewports; CSS Container Queries (`container: studio` & `container: stage`) prevent button clipping or sibling overlap even at `130%` text scaling; relaxed `~0.89×` mobile portrait default framing with true `%` zoom readout; Global Concept Command Palette (`Ctrl+K` / `/`), Spaced-Repetition "Drill Weak Spots" quiz mode, Shareable 1080×600 Comic-Zine Quiz Score Card PNG, 1-Click Printable A4 Exam Cheat Sheet (`@media print`), Homepage Semester Study Progress Strip, Webtoon off-screen canvas virtualization, proper square PWA icons (`assets/icons/`), and RSS 2.0 `feed.xml` (auto-generated by `publish_story.py --sync-catalog`). All NotebookLM authoring assets remain strictly isolated inside `creator-kit/` and are never precached by `sw.js`.

---

## 18. Local Development & Troubleshooting Guide

### Running Locally
Because ES Modules, PDF.js Web Workers, `fetch()`, and Service Workers require HTTP/HTTPS (not `file://`), run a local server from the project root:

```powershell
python -m http.server 8080
```
Then open `http://127.0.0.1:8080/` in Chrome, Edge, Firefox, or Safari.

### Common Troubleshooting
| Symptom | Cause & Quick Fix |
| :--- | :--- |
| **`git push` fails with `HTTP 408` timeout** | Large global `http.postBuffer` stalls on slower links. Push with streaming HTTP/2: `git -c http.postBuffer=1048576 -c http.version=HTTP/2 push origin main`. |
| **Old CSS/JS still appears after deploying** | Bump `CACHE_VERSION` and `RUNTIME_CACHE` in [sw.js](sw.js) (e.g., `v5` → `v6`), then hard-refresh (`Ctrl + Shift + R`). |
| **Browser voice sounds flat on a specific OS** | Open the **Listen** tab in Study Studio, choose a **Natural / Online / Google** English voice in the **Browser voice** dropdown, select **Energetic Boy** or **Comic Cast**, and click **Test Voice**. |
| **PDF fails to open on `file://` URL** | Start `python -m http.server 8080` or use the live GitHub Pages URL. |
| **Need the original uncompressed 69.4 MB Issue #1 PDF** | Recover from Git commit `5b1e199`: `git show 5b1e199:From_Messy_Receipts_to_Smart_Decisions.pdf > original_issue1.pdf`. |
