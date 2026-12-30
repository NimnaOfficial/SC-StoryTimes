# SC-StoryTimes

Weekly illustrated **Computer Science** stories hosted on GitHub Pages, paired with a custom, accessibility-first PDF reader.

- **Live Library**: https://nimnaofficial.github.io/SC-StoryTimes/
- **Accessible PDF Reader**: https://nimnaofficial.github.io/SC-StoryTimes/reader.html
- **Preview a Local PDF**: https://nimnaofficial.github.io/SC-StoryTimes/reader.html?mode=local

## Features

- **Custom Reliable PDF.js Reader** (vendored locally, modular native ES modules under `assets/js/reader/` — zero third-party CDN or bundler risk):
  - **3 Reading Modes**: Continuous Webtoon scroll (built for 9:16 portrait comics), Single Page, and 2-Page Spread.
  - **Accessibility & Visual Comfort Suite**:
    - 4 themes: Paper Light, Studio Dark, Warm Sepia, and High Contrast (WCAG AAA).
    - PDF page filters: Warm Night Tint, Smart Dark Pages, High Contrast Boost, Grayscale, and Color-Vision Assist (Protanopia, Deuteranopia, Tritanopia) plus Brightness/Contrast sliders.
    - Readable typography toggles: Default, Atkinson Hyperlegible, and Wide-Spaced dyslexia-friendly mode + UI text scaling (100% / 115% / 130%).
    - **Synced Page Transcripts & Friendly Emotional Read-Aloud (Web Speech API)** (`Energetic Boy`, `Comic Cast`, `Calm Study`) with auto-advance, `Test Voice`, and speed/pitch control.
    - **Active Recall Exam Cheat Sheet**, **Cryptographically Randomized CS Quiz**, and **Personal Notes + 25-min Pomodoro + `.md` Export**.
    - **Reading Spotlight Ruler** (ADHD / low-vision panel focus aid).
    - Full keyboard navigation (`?` for shortcuts), screen-reader live announcements, bookmarks, persistent reading progress, and Focus (Zen) mode.
  - **Offline-First with Save & Unsave Offline**: Slim app-shell Service Worker (`sw.js`, `sc-storytimes-v10`) caches opened PDFs on demand, plus toggleable **Save Offline / Saved Offline ✓ · Unsave** controls on the Hero Spread, Story Cards, Reader top bar, and Vault Storage Manager (evicting cached PDFs cleanly without touching personal notes or bookmarks, even when offline).
  - **Persistent Browser Memory & Zero-Knowledge Encrypted Portable Vault**: Automatically preserves progress, bookmarks, per-page notes, structured `quizStats`, and preferences locally (`assets/js/memory.js`), and lets students encrypt/move their entire study memory across devices with a hidden custom secret key via **Web Crypto PBKDF2-SHA256 (`310,000` iterations) + AES-256-GCM (with AAD)** (`assets/js/vault.js`, `.enc.json` files or `SCV1.` clipboard codes), plus an optional isolated free Cloudflare Worker + KV sync blueprint in [`sync-worker/`](sync-worker/README.md).
  - **Comic-Zine Welcome & Browser Memory Notice**: Session & reload-aware reader briefing (`assets/js/notice.js`) with direct action links to Vault, PDF Studio, A11y Settings, and Feedback, permanent `"Don't show again"` control, and a footer reopen link with 1-click **"Re-enable on startup"**.
  - **Zero-Backend GitHub Discussions (Giscus Modal)**: Dedicated accessible **`#discuss-dialog`** (`assets/js/discussions.js`, `?story=<slug>&tab=discuss`, width `min(92vw, 720px)`) triggered from the Reader dock and Study Studio, synced live with all 4 WCAG themes and zero-error offline/local/pre-config degradation.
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
4. Auto-bumps `CACHE_VERSION` and `RUNTIME_CACHE` in `sw.js` so returning readers immediately get the new issue catalog.

Then commit and push to `main`:

```powershell
git add .
git commit -m "Publish Issue #2: Your Story Title"
git -c http.postBuffer=1048576 -c http.version=HTTP/2 push origin main
```

GitHub Actions validates schemas/assets/JS syntax automatically, and GitHub Pages deploys the updated static site in seconds.

## Optional 2-Minute Add-Ons

### 1. Enable Live GitHub Discussions Inside Reader (`#discuss-dialog`)
1. On GitHub, go to **Settings → General → Features** and check **Discussions** (create a category named `Issue Discussions`).
2. Visit [giscus.app](https://giscus.app/), enter `NimnaOfficial/SC-StoryTimes`, choose **Discussion title contains a specific term** and category `Issue Discussions`, and copy `data-repo-id` and `data-category-id`.
3. Paste those two IDs into `GISCUS_CONFIG` at the top of [`assets/js/discussions.js`](assets/js/discussions.js) and push.

### 2. Optional Private Cloud Key-Sync (Zero-Cost Cloudflare Worker + KV)
Follow [`sync-worker/README.md`](sync-worker/README.md) to deploy the isolated `sync-worker/` Cloudflare Worker + KV store, then set `VAULT_SYNC_ENDPOINT` in [`assets/js/vault.js`](assets/js/vault.js) to enable automatic encrypted device-to-device key sync.

For the full technical deep dive, see [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md).

## License

Licensed under the [GNU GPL v3](LICENSE).
