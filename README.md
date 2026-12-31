<div align="center">

# SC-StoryTimes

**Weekly illustrated Computer Science comic stories paired with an offline-first, accessibility-first Student PDF Study Studio.**

[![Live Website](https://img.shields.io/badge/Live_Site-GitHub_Pages-1d4ed8?style=flat-square&logo=githubpages&logoColor=white)](https://nimnaofficial.github.io/SC-StoryTimes/)
[![Validate SC-StoryTimes](https://img.shields.io/github/actions/workflow/status/NimnaOfficial/SC-StoryTimes/validate.yml?branch=main&style=flat-square&label=CI%20Validation)](https://github.com/NimnaOfficial/SC-StoryTimes/actions/workflows/validate.yml)
[![Release](https://img.shields.io/badge/Release-v1.0.0-f59e0b?style=flat-square)](CHANGELOG.md)
[![Accessibility](https://img.shields.io/badge/WCAG-2.2_AA%2FAAA-16a34a?style=flat-square)](#5-accessibility--visual-comfort-guide)
[![Zero Backend](https://img.shields.io/badge/Architecture-Offline--First_PWA-0f172a?style=flat-square)](#architecture--tech-stack)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](LICENSE)

[Open Live Library](https://nimnaofficial.github.io/SC-StoryTimes/) &nbsp;&bull;&nbsp; [Launch Student PDF Studio](https://nimnaofficial.github.io/SC-StoryTimes/reader.html) &nbsp;&bull;&nbsp; [Preview a Local PDF](https://nimnaofficial.github.io/SC-StoryTimes/reader.html?mode=local) &nbsp;&bull;&nbsp; [Issue Discussions](https://github.com/NimnaOfficial/SC-StoryTimes/discussions) &nbsp;&bull;&nbsp; [RSS Feed](https://nimnaofficial.github.io/SC-StoryTimes/feed.xml)

</div>

---

## What Is SC-StoryTimes?

**SC-StoryTimes** turns dense university Computer Science exam topics—like Data Warehousing, ETL, Algorithms, Operating Systems, Databases, and Networking—into **weekly illustrated comic stories** featuring **Nima** (a university CS student), **Gimi 2.0** (an AI study companion), and module guest specialists.

Instead of forcing you to pinch-zoom raw lecture PDFs, every comic opens inside a **custom Student PDF Study Studio** with synced read-aloud audio, Active Recall exam cheat sheets, randomized self-quizzes, personal study notes, offline caching, and zero-knowledge encrypted backup—**100% free, with no accounts, no ads, and no tracking**.

---

## Quick Navigation

- **For Students & Readers (No Technical Skills Needed)**
  1. [Getting Started in 30 Seconds](#1-getting-started-in-30-seconds)
  2. [Desktop vs. Mobile Layout Guide](#2-desktop-vs-mobile-layout-guide)
  3. [Using the 4 Study Studio Tabs](#3-using-the-4-study-studio-tabs)
  4. [Reading Offline & Installing as an App (PWA)](#4-reading-offline--installing-as-an-app-pwa)
  5. [Accessibility & Visual Comfort Guide](#5-accessibility--visual-comfort-guide)
  6. [Moving Your Notes Between Devices (Portable Encrypted Vault)](#6-moving-your-notes-between-devices-portable-encrypted-vault)
  7. [Previewing Your Own Private PDFs, Searching & Joining Discussions](#7-previewing-your-own-private-pdfs-searching--joining-discussions)
  8. [Keyboard Shortcuts & Direct Links](#8-keyboard-shortcuts--direct-links)
- **Published Issues**
  - [Current Issues Shelf](#published-issues)
- **For Creators & Maintainers**
  - [Weekly Publishing Workflow](#weekly-publishing-workflow-for-creators)
  - [Optional Private Cloud Key-Sync (Cloudflare Worker + KV)](#optional-private-cloud-key-sync-cloudflare-worker--kv)
- **For Developers & Contributors**
  - [Architecture & Tech Stack](#architecture--tech-stack)
  - [Project Directory Map](#project-directory-map)
  - [Run Locally & Verify](#run-locally--verify)
  - [Security, Privacy & Community Standards](#security-privacy--community-standards)

---

## User Guide (For Students & Non-Technical Readers)

### 1. Getting Started in 30 Seconds

1. Open **[https://nimnaofficial.github.io/SC-StoryTimes/](https://nimnaofficial.github.io/SC-StoryTimes/)**.
2. On your first visit, a quick **Reader Briefing** card explains how your notes stay saved on your device. Click **Got it, let's dive in!** (or **Don't show again** if you prefer not to see it on future visits—you can reopen it anytime from the footer's **Site Guide & Notice** link).
3. Click **Read Issue #1** on the featured comic spread (or pick any comic in the **Issues Shelf**).
4. The **Student PDF Studio** opens immediately with your comic on the canvas and interactive study tools ready beside it.
5. Your last page, bookmarks, notes, quiz stats, and display theme save **automatically** in your browser—next time you visit, the homepage button switches to **Continue on page X** and updates your **Semester Study Progress Strip**.

---

### 2. Desktop vs. Mobile Layout Guide

SC-StoryTimes adapts cleanly into two dedicated interface modes so every screen stays uncluttered while keeping 100% of the same features:

| Mode | Homepage (`index.html`) | Student PDF Studio (`reader.html`) |
| :--- | :--- | :--- |
| **Desktop Mode** (`> 860px`) | Clean 3-column top bar: **Brand** (left) · **Issues / PDF Studio / Feedback** (center) · **Search / Vault / Theme** (right). | Top bar shows **Library**, **Pages**, **Single \| Webtoon \| 2-Page**, **Listen**, **Study Studio**, **Save Offline**, and **A11y**. Bottom bar is a **slim horizontal-scrolling pill** (`drag`, `mouse wheel`, or click `‹` / `›`) holding all reading & study tools. |
| **Mobile Mode** (`<= 860px`) | Clean top bar with **Brand** (left) + **Vault** and animated **Menu** button (right). | Slim top bar with **Back**, **Pages**, **Single \| Webtoon**, **Listen**, **Studio**, and animated **Menu**. The comic opens slightly zoomed-out with breathing margins, and **Search**, **Display & A11y**, **Save Offline**, **Theme**, and extra reading tools live neatly inside **Menu**. |

#### Reading Modes & Gestures
- **Single Page:** One full comic page at a time—ideal for focused reading and phones.
- **Webtoon:** Smooth continuous vertical scrolling (automatically virtualizes off-screen pages to stay fast and light on memory).
- **2-Page Spread** *(tablets & desktops)*: Classic open-book two-page view.
- **Navigation Gestures:** Swipe left/right on touchscreens, hold `Ctrl`/`Cmd` + mouse wheel to zoom, double-click a page to zoom in/out, and click-drag to pan when zoomed in.

---

### 3. Using the 4 Study Studio Tabs

Click **Study Studio** (or press `T`) inside the PDF Studio to open the 4 exam-prep tabs:

1. **`Listen` (Voice Studio & Synced Transcript)**
   - Click **Play Page** to hear the comic read aloud with friendly, expressive voices—no robotic monotone.
   - Choose from 3 delivery styles: **Energetic Boy** *(lively student default)*, **Comic Cast** *(automatically switches vocal tone for Nima, Gimi, and Guest NPCs)*, or **Calm Study** *(clear exam-review pace)*.
   - Pick any installed voice in **Browser voice** (Neural/Online voices sound best), adjust **Speed** and **Pitch**, click **Test Voice** for a quick preview, or tap any dialogue bubble below to jump straight to that line.
2. **`Cheat Sheet` (Active Recall Exam Notes + Printable A4 Sheet)**
   - Review all core exam definitions and memory tricks with 1-click **`Page X`** jumps.
   - Turn on **Blur Answers (Active Recall)** to hide definitions and test your memory before clicking **Reveal** on each card.
   - Click **Print Cheat Sheet** inside `My Notes` (or print the page) to generate a clean, ink-friendly **A4 printable exam summary** (`@media print`).
3. **`Quiz` (Randomized CS Self-Test + Weak-Spots Drill + Score Card)**
   - Every attempt cryptographically draws a **unique 6-question randomized quiz** with shuffled answer choices—two students side-by-side will not get the same quiz.
   - Missed a question? Switch to **Drill Weak Spots** to practice only the exam concepts you previously missed until you master them.
   - After finishing, click **Save Score Card (PNG)** to download a crisp `1080×600` comic-zine score card to share with classmates.
4. **`My Notes` (Auto-Saved Notebook + Pomodoro + Export)**
   - Type exam tips, formulas, or questions for the current page—everything saves automatically as you type.
   - Run the built-in **25-Minute Study Sprint Timer (Pomodoro)** with `Start`, `Pause`, and `Reset`.
   - Click **Export (.md)** anytime to download a formatted Markdown study sheet containing the issue's key takeaways, your bookmarked pages, and every note you wrote.

---

### 4. Reading Offline & Installing as an App (PWA)

SC-StoryTimes works reliably even if your Wi-Fi or mobile data drops mid-study:

1. **Save Any Comic Offline:** Click **Save Offline** on any issue card, the homepage hero, the desktop Reader top bar, or inside the mobile **Menu**. The button changes to **Saved Offline ✓** once the PDF, study data, and covers are stored in your browser's persistent offline cache (`sc-storytimes-offline-v1`—never wiped when the website updates).
2. **Free Up Storage Anytime:** Click **Saved Offline ✓ (Unsave)**—or manage all downloaded comics together inside **Vault → Offline Storage** (removing cached PDFs never deletes your notes, bookmarks, or quiz history).
3. **Install Like a Native App:**
   - **Android / Desktop Chrome or Edge:** Click the **Install app** icon in the address bar (or browser menu → *Install SC-StoryTimes*).
   - **iPhone / iPad Safari:** Tap the **Share** button → **Add to Home Screen**.

---

### 5. Accessibility & Visual Comfort Guide

Open **Display & A11y Settings** (press `A`, click **A11y** in the desktop PDF Studio, or open **Menu → Display & A11y Settings** on mobile):

- **4 WCAG-Verified Themes:** **Paper Light**, **Studio Dark**, **Warm Sepia**, and **High Contrast (WCAG AAA)**.
- **8 PDF Page & Color-Vision Filters** *(applied strictly to comic pages without breaking UI readability)*: **Original**, **Warm Night Tint**, **Smart Dark Pages**, **High Contrast Boost**, **Grayscale**, plus **Protanopia**, **Deuteranopia**, and **Tritanopia** color-vision assist, paired with **Brightness** (`70%–130%`) and **Contrast** (`80%–150%`) sliders.
- **Readable Typography:** Switch between **Default**, **Atkinson Hyperlegible**, and **Dyslexia-Friendly** wide-spaced lettering, and scale UI text to **100%**, **115%**, or **130%**.
- **Reading Spotlight Ruler (`R`):** Adds a movable spotlight band across the comic to help ADHD and low-vision readers focus on one panel row at a time.
- **Reduced Motion:** Respects your OS `prefers-reduced-motion` setting automatically, plus a manual **Reduce animations** toggle inside A11y Settings.

---

### 6. Moving Your Notes Between Devices (Portable Encrypted Vault)

Because SC-StoryTimes requires **zero accounts**, your study memory lives privately in your browser. To back it up or move it from your phone to your laptop:

1. Click **Vault** (top navbar on homepage, slim dock on desktop reader, or inside **Menu** on mobile).
2. Enter your own secret key (recommended: 8+ mixed characters). Your key is **never stored or sent anywhere**.
3. Under **Export / Lock Vault**:
   - Click **Download Encrypted Vault (`.enc.json`)** to save an `AES-256-GCM` encrypted backup file, **OR**
   - Click **Copy Vault Code (`SCV1.`)** to paste it into your own notes/messenger to transfer to another device.
4. On your second device, open **Vault → Unlock & Restore**, upload the `.enc.json` file (or paste the `SCV1.` code), enter the exact secret key, choose **Merge** (combine with existing notes) or **Replace**, and click **Unlock & Restore**.

> **Important:** Encryption is strictly **zero-knowledge** (PBKDF2-SHA256 `310,000` iterations + AES-256-GCM). Keep your secret key safe—nobody, including the site author, can decrypt your vault without it.

---

### 7. Previewing Your Own Private PDFs, Searching & Joining Discussions

- **Private Local PDF Studio ([`reader.html?mode=local`](https://nimnaofficial.github.io/SC-StoryTimes/reader.html?mode=local)):** Drag and drop any lecture slide PDF or textbook chapter from your device to read it with selectable text, clickable safe links, document Outline (TOC), `Ctrl+F` on-canvas text highlighting, dark-page filters, Reading Ruler, Pomodoro timer, automatic text-extracted Read-Aloud audio, and the **Deep PDF Forensic Inspector (`I`)**. Your file stays **100% inside your browser** and is never uploaded.
- **Next-Gen Interactive PDF Layers & Deep Forensic Inspector (`I`):**
  - **Selectable Text & Clickable Safe Links:** Automatically mounts crisp selectable text (`TextLayer`) on vector/text PDFs (with zero overhead on pure-raster comic pages), resolves internal PDF page jumps, and blocks dangerous link protocols (`javascript:`, `vbscript:`, `data:`, `file:`) or spoofed display URLs before opening.
  - **Native Outline & `Ctrl+F` In-PDF Find:** Browse embedded PDF bookmarks in the **Outline** tab (automatically falling back to comic chapter headings) and press `Ctrl+F` to highlight exact matched words on the canvas (or matching comic transcripts).
  - **Deep Client-Side Forensic Inspector (`I` or `Inspect`):** Computes exact `SHA-256` fingerprint, detects incremental `%%EOF` revisions and active threat triggers (`/JavaScript`, `/OpenAction`, `/Launch`, `/SubmitForm`), extracts links/DOIs/emails across 3 sources (Annotations, Text, Raw Streams + optional Optical QR scan), flags **invisible `3 Tr` text, micro-font (`<2pt`), off-page, white-on-white camouflage, and AI Prompt-Injection suspects**, lets you toggle live **OCG PDF layers**, inspect **Metadata/XMP** & **Embedded Attachments (SHA-256 + download)**, and export `.json` / `.md` forensic reports.
- **Global Concept Search (`Ctrl+K` or `/`):** Press `Ctrl+K` (or click **Search** in the desktop navbar / mobile **Menu**) to search any CS exam concept across all published issues and jump directly to the exact comic page.
- **Issue Discussions (GitHub Discussions):** Click **Discuss** in the desktop bottom bar (or **Menu → Issue Discussion** on mobile) to ask questions and share exam tips per issue using your GitHub account.
- **Public Feedback & Next-Topic Voting ([`#feedback`](https://nimnaofficial.github.io/SC-StoryTimes/#feedback)):** Vote on next week's CS topic or report a suggestion on the homepage. If your internet disconnects while submitting, the **Offline Outbox** safely saves your message locally and sends it automatically when you reconnect.
- **RSS Feed ([`feed.xml`](https://nimnaofficial.github.io/SC-StoryTimes/feed.xml)):** Paste `https://nimnaofficial.github.io/SC-StoryTimes/feed.xml` into any RSS reader to get notified every week when a new CS comic drops.

---

### 8. Keyboard Shortcuts & Direct Links

#### Studio Keyboard Shortcuts
| Key | Action | Key | Action |
| :--- | :--- | :--- | :--- |
| `←` / `K` | Previous page | `B` | Bookmark / unbookmark page |
| `→` / `J` | Next page | `R` | Toggle Reading Spotlight Ruler |
| `+` / `-` | Zoom in / Zoom out | `Z` | Toggle Focus (Zen) Mode (`Esc` exits) |
| `0` | Reset zoom to Fit Page | `F` | Toggle Fullscreen |
| `S` | Start / stop Read Aloud | `A` | Open Display & Accessibility Settings |
| `T` | Toggle Study Studio drawer | `Ctrl+K` / `/` | Open Global Concept Search |
| `G` | Toggle Pages, Outline & Bookmarks | `Ctrl+F` | Find & highlight text inside PDF |
| `I` | Open PDF Forensic Inspector | `?` | Open Keyboard Shortcuts dialog |

#### Shareable Deep Links
| URL Pattern | Behavior |
| :--- | :--- |
| `https://nimnaofficial.github.io/SC-StoryTimes/` | Open Library homepage |
| `https://nimnaofficial.github.io/SC-StoryTimes/reader.html` | Open latest published issue in PDF Studio |
| `.../reader.html?story=<slug>&page=7` | Jump directly to a specific issue and page |
| `.../reader.html?story=<slug>&tab=quiz` | Open Study Studio directly on `listen`, `notes`, `quiz`, `mynotes`, or `discuss` |
| `.../reader.html?mode=local` | Launch Private Local PDF Previewer |

---

## Published Issues

| Issue | Title | Computer Science Topic | Pages | Read & Study |
| :---: | :--- | :--- | :---: | :--- |
| **#1** | **From Messy Receipts to Smart Decisions** | Data Warehousing, ETL, Preprocessing, Star/Snowflake Schema, SCDs & OLAP | 13 | [Open in PDF Studio](https://nimnaofficial.github.io/SC-StoryTimes/reader.html?story=from-messy-receipts-to-smart-decisions) |

*New Computer Science comic issues are published weekly. Subscribe via [RSS (`feed.xml`)](https://nimnaofficial.github.io/SC-StoryTimes/feed.xml) or request a topic in [Issues](https://github.com/NimnaOfficial/SC-StoryTimes/issues/new?template=topic_request.yml).*

---

## Weekly Publishing Workflow (For Creators)

> **Optional NotebookLM Production Kit:** An isolated creator studio lives in [`creator-kit/`](creator-kit/README.md) with locked character references (`Nima` & `Gimi 2.0`), prompt templates, and a CLI scaffolder (`creator-kit/scripts/new_issue_kit.py`). It is strictly isolated from the live website and never precached by the Service Worker.

### Step 1 — Optimize the Comic PDF & Register the Issue
Requires Python 3.10+ with `pypdf` and `Pillow` (`pip install pypdf Pillow`):

```powershell
python scripts/publish_story.py "path\to\Your_New_Comic.pdf" `
  --title "Your Story Title" `
  --subtitle "Short CS topic subtitle" `
  --topic "Operating Systems" `
  --tags "Threads,Deadlocks,Scheduling,Mutex" `
  --summary "One or two sentences describing what Nima and Gimi explore."
```

This single command automatically:
1. Compresses the raw bitmap PDF (~70 MB → ~5–6 MB, ~90% smaller) into `stories/<slug>/story.pdf`.
2. Generates fast `cover.webp` (`720px`) and `cover.jpg` thumbnails from Page 1.
3. Updates lightweight [`data/catalog.json`](data/catalog.json) (including `searchableKeywords`, `hasTranscript`, `quizCount`) and merges safely into `stories/<slug>/content.json` **without overwriting** any hand-authored `cast`, `keyTakeaways`, `quiz`, `pages`, or `publishedDate`.
4. Auto-syncs `index.html` hero cover preload & `og:image`, regenerates [`feed.xml`](feed.xml) (RSS 2.0), and bumps **only** `SHELL_CACHE` in [`sw.js`](sw.js) (keeping users' saved offline comics safe in `OFFLINE_STORIES_CACHE`).

### Step 2 — Add Study Transcripts, Cheat Sheet & Quiz (Then Sync Metadata)
Edit `stories/<slug>/content.json` to add `cast`, `pages` transcripts, 12 `keyTakeaways`, and 15 `quiz` questions, then refresh catalog metadata without re-encoding the PDF:

```powershell
python scripts/publish_story.py --sync-catalog --no-bump-sw
```

*(For future scaling beyond 150+ issues, pass `--pdf-base-url https://your-r2-cdn.example.com` to serve PDFs from Cloudflare R2 or another CDN while keeping GitHub Pages lean.)*

### Step 3 — Commit & Push to `main`
```powershell
git add .
git commit -m "Publish Issue #2: Your Story Title"
git -c http.postBuffer=1048576 -c http.version=HTTP/2 push origin main
```

GitHub Actions ([`.github/workflows/validate.yml`](.github/workflows/validate.yml)) automatically validates Python scripts, JSON/RSS/Manifest schemas, `pdfBytes` parity, asset existence, and JS ES module syntax before GitHub Pages deploys your live update.

---

## Optional Private Cloud Key-Sync (Cloudflare Worker + KV)

GitHub Discussions (`#discuss-dialog`) are **already live in production** (origin-locked via [`giscus.json`](giscus.json)).

If you also want automatic encrypted device-to-device Vault sync (in addition to `.enc.json` files and `SCV1.` codes), deploy the isolated free-tier Cloudflare Worker + KV blueprint in [`sync-worker/README.md`](sync-worker/README.md) (featuring `ETag`/`If-Match` `409 Conflict` safety, `256 KB` cap, multi-origin CORS, and zero-KV-write isolate rate limiting), then set `VAULT_SYNC_ENDPOINT` in [`assets/js/vault.js`](assets/js/vault.js).

---

## Architecture & Tech Stack

- **Zero-Bundler Static Web Stack:** Semantic HTML5, modern CSS3 (Custom Properties, Container Queries `container: studio` / `container: stage`, `@media (hover: hover)`, `@media print`), and native ES Modules—no npm, no webpack, no paid backend.
- **Locally Vendored PDF Engine:** Mozilla **PDF.js v4.10.38** (`assets/vendor/pdfjs/pdf.min.mjs` + `pdf.worker.min.mjs`) for reliable offline-capable HiDPI rendering with zero external CDN runtime risk.
- **Split Multi-Issue Data Layer:** Lightweight [`data/catalog.json`](data/catalog.json) (~2.4 KB) powers homepage search/cards, while per-issue `stories/<slug>/content.json` loads strictly on demand.
- **Three-Tier Offline-First Service Worker ([`sw.js`](sw.js)):**
  - `SHELL_CACHE` (`sc-storytimes-shell-v19`) — App shell HTML, CSS, JS modules, vendored PDF.js, PWA icons, shared cast avatars, and `catalog.json` (bumped cleanly on deploys).
  - `RUNTIME_CACHE` (`sc-storytimes-runtime-v1`) — Cached Google Fonts and transient browsed covers.
  - `OFFLINE_STORIES_CACHE` (`sc-storytimes-offline-v1`) — **Persistent** storage for user-saved offline comics; never wiped on deploys.
- **Client-Side Web Crypto & Native Web APIs:** `window.crypto.subtle` (`PBKDF2-SHA256` 310k + `AES-256-GCM` with AAD), `crypto.getRandomValues` quiz shuffling, Web Speech API narration, Canvas 2D Score Card PNG export, and native `<dialog closedby="any">` modals.

---

## Project Directory Map

```text
SC-StoryTimes/
├── index.html                        # Homepage Library, Hero Spread, Cast, Semester Tracker & Feedback
├── reader.html                       # Student PDF Study Studio, Slim Dock, 4 Study Tabs & A4 Print Sheet
├── 404.html                          # Theme-aware accessible fallback page
├── sw.js                             # 3-tier Offline-First Service Worker
├── manifest.webmanifest              # Installable PWA manifest (square + maskable icons)
├── feed.xml                          # Auto-generated RSS 2.0 weekly issue feed
├── giscus.json                       # Origin-lock security config for live GitHub Discussions
├── data/
│   └── catalog.json                  # Lightweight master listing catalog + permanent mainCast
├── stories/
│   └── <slug>/                       # Per-issue optimized story.pdf, cover.webp/jpg, content.json & NPCs
├── assets/
│   ├── cast/                         # Shared permanent main-cast portraits (nima.webp, gimi-v2.webp)
│   ├── icons/                        # Square & maskable PWA PNG icons (192px, 512px)
│   ├── css/                          # tokens.css (4 themes), main.css (homepage), reader.css (PDF studio)
│   ├── js/                           # Modular ES modules (library, reader, menu, memory, vault, net, prefs, notice, discussions, search-palette)
│   │   └── reader/                   # Split reader modules (state, pdf-stage, pdf-search, pdf-inspector, voice-studio, study-tools)
│   └── vendor/pdfjs/                 # Locally vendored PDF.js v4.10.38 runtime & Web Worker
├── scripts/
│   └── publish_story.py              # 1-command PDF optimizer, cover builder, catalog sync & RSS generator
├── creator-kit/                      # Isolated NotebookLM authoring canon, references & prompt studio (not precached)
├── sync-worker/                      # Isolated optional Cloudflare Worker + KV zero-knowledge vault sync
└── .github/
    ├── workflows/validate.yml        # Automated CI: Python, JSON/RSS/Manifest schemas, assets & JS syntax
    ├── ISSUE_TEMPLATE/               # Structured Bug Report & CS Topic Request forms
    └── PULL_REQUEST_TEMPLATE.md      # Pull Request QA checklist
```

---

## Run Locally & Verify

Because native ES Modules, PDF.js Web Workers, `fetch()`, and Service Workers require HTTP/HTTPS (never `file://`), start a local server from the repo root:

```bash
git clone https://github.com/NimnaOfficial/SC-StoryTimes.git
cd SC-StoryTimes
python -m http.server 8080
```

Open **[http://127.0.0.1:8080/](http://127.0.0.1:8080/)** in Chrome, Edge, Firefox, or Safari.

### Run Automated Verification Checks Locally
```powershell
# Compile all Python scripts
python -m py_compile scripts/publish_story.py creator-kit/scripts/build_cast_sheet.py creator-kit/scripts/new_issue_kit.py

# Syntax-check every JavaScript & ES Module file
Get-ChildItem -Path sw.js, sync-worker/worker.js, assets/js/*.js, assets/js/reader/*.js | ForEach-Object { node --check $_.FullName }
```

---

## Security, Privacy & Community Standards

| Document | Purpose |
| :--- | :--- |
| [**PROJECT_DOCUMENTATION.md**](PROJECT_DOCUMENTATION.md) | Complete engineering deep dive, commit timeline, data schemas, QA benchmarks & troubleshooting |
| [**CHANGELOG.md**](CHANGELOG.md) | Versioned release history (`v1.0.0` First Production Release) |
| [**CONTRIBUTING.md**](CONTRIBUTING.md) | Guidelines for contributing content, bug fixes, accessibility upgrades & PR checks |
| [**SECURITY.md**](SECURITY.md) | Vulnerability disclosure process, zero-knowledge Vault cryptography & privacy boundaries |
| [**CODE_OF_CONDUCT.md**](CODE_OF_CONDUCT.md) | Contributor Covenant v2.1 community standards |
| [**LICENSE**](LICENSE) | GNU General Public License v3.0 (GPL-3.0) |

---

<div align="center">

Built with care by **Nimna** ([`@NimnaOfficial`](https://github.com/NimnaOfficial)) &middot; Licensed under [GNU GPL v3](LICENSE)

</div>
