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
  - **Offline-First with Save & Unsave Offline**: Slim app-shell Service Worker (`sw.js`) caches opened PDFs on demand, plus toggleable **Save Offline / Saved Offline ✓ · Unsave** controls on the Hero Spread, Story Cards, Reader top bar, and Vault Storage Manager (evicting cached PDFs cleanly without touching personal notes or bookmarks).
  - **Persistent Browser Memory & Zero-Knowledge Encrypted Portable Vault**: Automatically preserves progress, bookmarks, per-page notes, quiz stats, and preferences locally (`assets/js/memory.js`), and lets students encrypt/move their entire study memory across devices with a hidden custom secret key via **Web Crypto PBKDF2-SHA256 (`310,000` iterations) + AES-256-GCM** (`assets/js/vault.js`), plus an optional isolated free Cloudflare Worker + KV sync blueprint in [`sync-worker/`](sync-worker/README.md).
  - **Comic-Zine Welcome & Browser Memory Notice**: Session & reload-aware reader briefing (`assets/js/notice.js`) with direct action links to Vault, PDF Studio, A11y Settings, and Feedback, plus permanent `"Don't show again"` control and footer reopen link.
  - **Zero-Backend GitHub Discussions (Giscus)**: Collapsible per-issue discussion panel (`assets/js/discussions.js`) inside the Reader Study Studio with live 4-theme sync and zero-error offline degradation.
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

For the full technical deep dive, see [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md).

## License

Licensed under the [GNU GPL v3](LICENSE).
