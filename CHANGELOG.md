# Changelog

All notable changes to **SC-StoryTimes** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] — 2026-12-30 (First Production Release)

First full production release of **SC-StoryTimes**, an illustrated weekly Computer Science comic library and accessibility-first Student PDF Study Studio hosted on GitHub Pages.

### Added
- **Multi-Issue Static Publishing Architecture:**
  - Lightweight master listing catalog (`data/catalog.json`) + on-demand per-issue study payloads (`stories/<slug>/content.json`) for fast homepage loading even with 100+ weekly issues.
  - Issue #1 (*From Messy Receipts to Smart Decisions* — Data Warehousing, ETL, Dimensional Modeling & OLAP, 13 pages, 12 exam takeaways, 15-question quiz bank, full synced page transcripts).
  - Non-destructive 1-command Python CLI publisher (`scripts/publish_story.py`) with ~91% PDF optimization (`69.43 MB` → `6.22 MB`), WebP/JPG cover generation, `--sync-catalog` metadata sync, auto-synced `index.html` preload/OG image, auto-generated RSS 2.0 `feed.xml`, optional `--pdf-base-url` (R2/CDN readiness), and automatic `SHELL_CACHE` version bumping.
- **Custom Student PDF Study Studio (`reader.html` & modular `assets/js/reader/`):**
  - Locally vendored **PDF.js v4.10.38** ES module + Web Worker (`assets/vendor/pdfjs/`) with zero external CDN runtime dependency.
  - Three reading modes: **Single Page** (with relaxed `~0.89×` mobile portrait default framing), **Webtoon** (continuous scroll with off-screen canvas virtualization keeping `±4` pages rendered), and **2-Page Spread**.
  - Double-buffered HiDPI canvas rendering (`dpr <= 2.25`), `Ctrl`/Cmd+Wheel zoom, double-click zoom toggle, click-and-drag panning, touch swipe navigation, `90°` rotation, thumbnails & bookmarks drawer, Reading Spotlight Ruler (`R`), Focus/Zen Mode (`Z`), Fullscreen (`F`), and private 100% in-browser local PDF preview (`?mode=local`).
- **4-Tab Student Study Studio:**
  - **Listen (Voice Studio):** Web Speech API narration with young-boy voice auto-ranking, 3 expressive delivery styles (`Energetic Boy`, `Comic Cast` with dynamic Guest NPC mentor detection, `Calm Study`), per-beat mood tags, `Test Voice`, speed/pitch sliders, auto-advance, and clickable transcripts.
  - **Cheat Sheet:** Active Recall blur/reveal exam takeaways with 1-click page jumps and **1-Click Printable A4 Exam Cheat Sheet** (`@media print`).
  - **Quiz:** Cryptographically randomized 6-of-15 CS exam quiz (`crypto.getRandomValues` Fisher-Yates shuffle + option remapping), **Spaced-Repetition "Drill Weak Spots"** mode, and **Shareable 1080×600 Comic-Zine Quiz Score Card PNG** export.
  - **My Notes:** Auto-saved per-page study notes, 25-minute Pomodoro Sprint Timer, and `.md` study sheet export.
- **Separated Desktop & Mobile UI Modes:**
  - **Desktop (`> 860px`):** Clean 3-column homepage navbar (`Search · Vault · Light`), Reader topbar with `A11y` & `Save Offline`, and an ultra-slim (`560×38px`) horizontal-scrolling bottom tool pill with pointer drag-to-scroll, mouse-wheel scroll, and `‹`/`›` edge scroll controls.
  - **Mobile (`<= 860px`):** Centered mobile homepage layout with topbar `Vault` + **Portable Motioned Hamburger Menu** (`assets/js/menu.js`) housing top-pinned **Search**, **Display & A11y Settings**, Theme cycler, Offline controls, Reading Tools, and Community links.
- **Global Concept Search (`Ctrl+K` / `/`):** Instant command palette (`assets/js/search-palette.js`) searching titles, tags, and exam takeaways across all issues and jumping directly to `?story=<slug>&page=N`.
- **Homepage Semester Study Progress Strip:** Tracks explored issues, completed issues, average best quiz score, saved notes & bookmarks, and offline-cached comics locally.
- **Accessibility (WCAG 2.2 AA/AAA):**
  - 4 WCAG-verified themes (`Paper Light`, `Studio Dark`, `Warm Sepia`, `High Contrast AAA`) with anti-FOUC initialization (including `404.html`) and live `<meta name="theme-color">` sync.
  - 8 PDF canvas visual comfort & SVG `feColorMatrix` color-vision assist filters (`Protanopia`, `Deuteranopia`, `Tritanopia`, `Smart Dark Pages`, `Warm Night Tint`, `High Contrast`, `Grayscale`) + brightness/contrast sliders.
  - Atkinson Hyperlegible & Dyslexia-Friendly font modes, `100% / 115% / 130%` text scaling, reduced-motion support, `16px` mobile inputs, `@media (hover: hover)`, `<dialog closedby="any">` with Safari light-dismiss fallback, and polite screen-reader live announcements.
- **Three-Tier Offline-First PWA (`sw.js` & `assets/js/net.js`):**
  - Separates `SHELL_CACHE` (bumped on deploy), `RUNTIME_CACHE` (fonts/transient covers), and persistent `OFFLINE_STORIES_CACHE` (`sc-storytimes-offline-v1` — preserved across deploys).
  - Toggleable **Save Offline / Saved Offline ✓ · Unsave** controls verified directly against the Cache API, plus square installable PWA icons (`192px`, `512px`, `maskable 512px`).
- **Persistent Browser Memory & Zero-Knowledge Encrypted Portable Vault (`assets/js/memory.js`, `assets/js/vault.js`):**
  - Client-side `PBKDF2-SHA256` (`310,000` iterations) + `AES-256-GCM` (with AAD `"SC-StoryTimes-Vault-v1"`) encryption into `.enc.json` files or compact `SCV1.` clipboard codes with `Merge` / `Replace` restore.
  - Isolated optional zero-cost Cloudflare Worker + KV sync blueprint (`sync-worker/`) with `ETag`/`If-Match` `409 Conflict` guard and zero-KV-write isolate rate limiting.
- **Community, Feedback & Reader Onboarding:**
  - Live zero-backend **GitHub Discussions (Giscus)** modal (`#discuss-dialog`, `assets/js/discussions.js`) origin-locked via `giscus.json`, synced to all 4 themes, with offline/local fallback cards.
  - **Formspree AJAX Public Feedback** (`https://formspree.io/f/mrpkjrvy`) with quick-fill CS topic chips and automatic **Offline Outbox** rollback + auto-retry on reconnect.
  - Session & hard-reload **Comic-Zine Welcome Notice** (`assets/js/notice.js`) with permanent `"Don't show again"` option and footer reopen link.
- **Isolated Weekly Authoring Kit (`creator-kit/`) & Automated CI (`.github/workflows/validate.yml`):**
  - Character canon, NotebookLM reference PDF/prompts, and CLI issue scaffolder strictly isolated from the live site and Service Worker.
  - Automated CI validating Python scripts, JSON/RSS/Manifest schemas, `pdfBytes` parity, referenced assets, and ES module syntax on every push and PR.
  - International repository governance (`README.md`, `PROJECT_DOCUMENTATION.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CHANGELOG.md`, GitHub Issue Forms & PR template).
