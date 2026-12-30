# SC-StoryTimes

Weekly illustrated **Computer Science** stories hosted on GitHub Pages, paired with a custom, accessibility-first PDF reader.

- **Live Library**: https://nimnaofficial.github.io/SC-StoryTimes/
- **Accessible PDF Reader**: https://nimnaofficial.github.io/SC-StoryTimes/reader.html
- **Preview a Local PDF**: https://nimnaofficial.github.io/SC-StoryTimes/reader.html?mode=local

## Features

  - **Custom Reliable PDF.js Reader** (vendored locally, modular native ES modules under `assets/js/reader/` — zero third-party CDN or bundler risk):
  - **3 Reading Modes + Webtoon Virtualization + Mobile Framed Default**: Continuous Webtoon scroll (with off-screen canvas memory virtualization keeping `±4` pages rendered and zero scroll jump), Single Page (with relaxed slightly zoomed-out `~0.89×` mobile portrait default framing and live `%` zoom readout), and 2-Page Spread.
  - **Portable Motioned Hamburger Menu (`assets/js/menu.js`)**: Shared morphing 3-bar comic-ink menu (`#portable-menu-panel`) across Homepage & PDF Studio with live Online/Offline status, 1-tap Theme cycler, live `Save Offline / Unsave` sync, Reading Tools, and Study shortcuts — keeping topbars, floating docks (`container: stage`), and Study Studio (`container: studio`) 100% breathable with zero clipped buttons across `320px–1440px` and `130%` text scaling.
  - **Accessibility & Visual Comfort Suite**:
    - 4 themes: Paper Light, Studio Dark, Warm Sepia, and High Contrast (WCAG AAA), including anti-FOUC dark-mode support on `404.html`.
    - PDF page filters: Warm Night Tint, Smart Dark Pages, High Contrast Boost, Grayscale, and Color-Vision Assist (Protanopia, Deuteranopia, Tritanopia) plus Brightness/Contrast sliders.
    - Readable typography toggles: Default, Atkinson Hyperlegible, and Wide-Spaced dyslexia-friendly mode + UI text scaling (100% / 115% / 130%).
    - **Synced Page Transcripts & Friendly Emotional Read-Aloud (Web Speech API)** (`Energetic Boy`, `Comic Cast`, `Calm Study`) with auto-advance, `Test Voice`, and speed/pitch control.
    - **Global Concept Command Palette (`Ctrl+K` / `/`)**: Instant keyboard-navigable search across all issue titles, tags, and per-issue `keyTakeaways` jumping directly to `?story=<slug>&page=<N>` (`assets/js/search-palette.js`).
    - **Active Recall Exam Cheat Sheet**, **Spaced-Repetition "Drill Weak Spots" + Cryptographically Randomized CS Quiz**, **Shareable 1080×600 Comic-Zine Quiz Score Card PNG**, **1-Click Printable A4 Exam Cheat Sheet (`@media print`)**, and **Personal Notes + 25-min Pomodoro + `.md` Export**.
    - **Homepage Semester Study Progress Strip**: Auto-tracks issues explored, completed, best average quiz score, notes & bookmarks, and saved offline comics directly on the homepage.
    - **Reading Spotlight Ruler** (ADHD / low-vision panel focus aid).
    - Full keyboard navigation (`?` for shortcuts), screen-reader live announcements, bookmarks, persistent reading progress, and Focus (Zen) mode.
  - **Three-Tier Offline-First PWA (`sw.js`, `sc-storytimes-shell-v13`)**:
    - Separates `SHELL_CACHE` (bumped on deploy), `RUNTIME_CACHE` (fonts/transient covers), and persistent `OFFLINE_STORIES_CACHE` (`sc-storytimes-offline-v1` — **never wiped across deploys**!).
    - Proper square installable PWA icons (`assets/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`) + auto-generated RSS 2.0 feed ([`feed.xml`](feed.xml)).
    - Toggleable **Save Offline / Saved Offline ✓ · Unsave** controls on the Hero Spread, Story Cards, Reader top bar, and Vault Storage Manager.
  - **Persistent Browser Memory & Zero-Knowledge Encrypted Portable Vault**: Automatically preserves progress, bookmarks, per-page notes, `missedQuestions[]`, structured `quizStats`, and preferences locally (`assets/js/memory.js`), and lets students encrypt/move their entire study memory across devices with a hidden custom secret key via **Web Crypto PBKDF2-SHA256 (`310,000` iterations) + AES-256-GCM (with AAD)** (`assets/js/vault.js`, `.enc.json` files or `SCV1.` clipboard codes), plus an optional isolated free Cloudflare Worker + KV sync blueprint with `ETag`/`If-Match` `409 Conflict` protection and zero-KV-write isolate rate limiting in [`sync-worker/`](sync-worker/README.md).
  - **Comic-Zine Welcome & Browser Memory Notice**: Session & reload-aware reader briefing (`assets/js/notice.js`) with direct action links to Vault, PDF Studio, A11y Settings, and Feedback, permanent `"Don't show again"` control, and a footer reopen link with 1-click **"Re-enable on startup"**.
  - **Live Zero-Backend GitHub Discussions (Giscus Modal)**: Dedicated accessible **`#discuss-dialog`** (`assets/js/discussions.js`, `?story=<slug>&tab=discuss`, `Issue Discussions` category, strict per-slug matching `data-strict="1"`, origin-locked via [`giscus.json`](giscus.json)) triggered from the Reader dock and Study Studio, synced live with all 4 WCAG themes, with a loading skeleton and zero-error offline/local degradation.
  - **Shared Permanent Main Cast + Dynamic Guest NPC Voices**: Global `mainCast` (`assets/cast/nima.webp`, `assets/cast/gimi-v2.webp`) in `data/catalog.json` merged cleanly with each issue's Guest NPCs, paired with automatic dynamic speaker & mentor-prosody detection in `assets/js/reader/voice-studio.js`.
  - **Private Local PDF Preview**: Open or drag-and-drop any local PDF directly in the reader before publishing.
- **Scalable Multi-Issue Data Architecture**:
  - Lightweight [`data/catalog.json`](data/catalog.json) keeps homepage loads fast even with 100+ weekly issues.
  - Heavy per-issue study payloads (`cast`, `keyTakeaways`, `quiz`, `pages`) live in `stories/<slug>/content.json` and load on demand.
  - Automated CI validation in [`.github/workflows/validate.yml`](.github/workflows/validate.yml) checks `publish_story.py`, JSON schemas, referenced media assets, and ES module syntax on every push and PR.

## Published Issues

| Issue | Title | Topic | Pages | Read |
| :---: | :--- | :--- | :---: | :--- |
| #1 | **From Messy Receipts to Smart Decisions** | Data Warehousing, ETL, Dimensional Modeling & OLAP | 13 | [Open in Reader](https://nimnaofficial.github.io/SC-StoryTimes/reader.html?story=from-messy-receipts-to-smart-decisions) |

## Publishing Your Next Weekly Story

Drop your new raw PDF anywhere on your machine and run:

```powershell
python scripts/publish_story.py "path\to\Your_New_Story.pdf" `
  --title "Your Story Title" `
  --subtitle "Short subtitle" `
  --topic "Algorithms" `
  --tags "Graphs,BFS,DFS,Shortest Path" `
  --summary "One or two sentences describing what Nima and Gimi explore."
```

This script automatically:
1. Compresses the raw bitmap PDF (~70 MB → ~5–6 MB, ~90% smaller) into `stories/<slug>/story.pdf`.
2. Generates fast `cover.webp` and `cover.jpg` thumbnails from Page 1.
3. Updates lightweight `data/catalog.json` (including `searchableKeywords` built from exam concepts) and creates/updates `stories/<slug>/content.json` while preserving all existing hand-authored `cast`, `keyTakeaways`, `quiz`, `pages`, `characters`, and custom fields.
4. Auto-syncs `index.html` hero cover preload & `og:image`, regenerates valid RSS 2.0 `feed.xml`, and bumps ONLY `SHELL_CACHE` in `sw.js` (leaving users' saved offline comics intact).
5. Supports `python scripts/publish_story.py --sync-catalog` to refresh `pdfBytes`, `searchableKeywords`, `index.html` preload, and `feed.xml` without re-encoding PDFs, plus `--pdf-base-url` for optional future Cloudflare R2 hosting.

Then commit and push to `main`:

```powershell
git add .
git commit -m "Publish Issue #2: Your Story Title"
git -c http.postBuffer=1048576 -c http.version=HTTP/2 push origin main
```

GitHub Actions validates schemas/assets/JS syntax automatically, and GitHub Pages deploys the updated static site in seconds.

## Optional 2-Minute Add-On: Private Cloud Key-Sync (Cloudflare Worker + KV)

GitHub Discussions (`#discuss-dialog`) are already **live in production** (origin-locked via [`giscus.json`](giscus.json) to `https://nimnaofficial.github.io` and local dev servers).

If you ever want automatic encrypted device-to-device Vault sync (beyond `.enc.json` file / `SCV1.` code transfer), follow [`sync-worker/README.md`](sync-worker/README.md) to deploy the isolated `sync-worker/` Cloudflare Worker + KV store, then set `VAULT_SYNC_ENDPOINT` in [`assets/js/vault.js`](assets/js/vault.js).

For the full technical deep dive, see [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md).

## License

Licensed under the [GNU GPL v3](LICENSE).
