# Contributing to SC-StoryTimes

Thank you for your interest in **SC-StoryTimes**! Whether you are a Computer Science student spotting a typo in an exam takeaway, an educator suggesting a topic, or a developer improving accessibility and performance, your contributions are welcome.

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md).

---

## Ways to Contribute (No Coding Required)

- **Suggest a Weekly CS Topic:** Open a [CS Topic Request](https://github.com/NimnaOfficial/SC-StoryTimes/issues/new?template=topic_request.yml) or use the **Feedback** form on the [live homepage](https://nimnaofficial.github.io/SC-StoryTimes/#feedback).
- **Join Issue Discussions:** Ask study questions or share exam mnemonics inside any comic's **Discuss** dialog (powered by [GitHub Discussions](https://github.com/NimnaOfficial/SC-StoryTimes/discussions)).
- **Improve Transcripts, Exam Cheat Sheets, or Quizzes:** Spot an unclear explanation, typo, or better exam question in `stories/<slug>/content.json`? Open an issue or submit a Pull Request!
- **Report Accessibility or Device Bugs:** Found a layout issue on a specific phone, tablet, screen reader, or browser? Open a [Bug Report](https://github.com/NimnaOfficial/SC-StoryTimes/issues/new?template=bug_report.yml) with your browser, OS, and viewport size.

---

## Local Development Setup

SC-StoryTimes uses **zero build steps and zero npm packages**. Everything runs directly in modern browsers using native ES Modules.

### Prerequisites
- **Python 3.10+** (for local static HTTP server and `scripts/publish_story.py`)
- **Node.js 18+** *(optional, for `node --check` JS syntax checks)*
- **Python packages** *(only needed if running `scripts/publish_story.py`)*: `pip install pypdf Pillow`

### Run Locally
1. Fork and clone the repository:
   ```bash
   git clone https://github.com/<your-username>/SC-StoryTimes.git
   cd SC-StoryTimes
   ```
2. Start a local static server from the repository root (required for ES Modules, PDF.js Web Workers, and Service Workers — do **not** open `index.html` via `file://`):
   ```bash
   python -m http.server 8080
   ```
3. Open `http://127.0.0.1:8080/` in your browser.

---

## Engineering & Accessibility Guardrails

Before submitting a Pull Request, please ensure your changes respect these core project standards:

1. **Zero-Overflow & Responsive Separation:**
   - Maintain `0px` horizontal overflow across `320px–1440px` viewports, mobile landscape (`844×390`), and `130%` UI text scaling.
   - Respect the strict separation between **Desktop Mode (`> 860px`)** and **Mobile Mode (`<= 860px`)**.
2. **WCAG 2.2 AA/AAA Accessibility:**
   - Test across all **4 built-in themes** (`light`, `dark`, `sepia`, `high-contrast`).
   - Preserve keyboard focus rings (`:focus-visible`), screen-reader `announce()` updates, `16px` minimum input font size on mobile, `@media (hover: hover)` hover gating, and `prefers-reduced-motion` support.
   - Never inject untrusted text via `innerHTML`; use `textContent` or `escapeHtml()`.
3. **Service Worker & Cache Isolation (`sw.js`):**
   - **Never** delete or rename `OFFLINE_STORIES_CACHE` (`sc-storytimes-offline-v1`) on deploy—that cache holds users' explicitly saved offline comics.
   - Only bump `SHELL_CACHE` (`sc-storytimes-shell-vN`) when changing frontend HTML/CSS/JS assets.
   - **Never** add `creator-kit/`, `sync-worker/`, `giscus.json`, `feed.xml`, or issue `story.pdf` files to `SHELL_CACHE` precaching.
4. **Zero-Knowledge Privacy Rule:**
   - Never embed tokens, API keys, or third-party tracking/analytics scripts in client-side code.
   - Never write user data into the public repository.
5. **Keep `creator-kit/` Isolated:**
   - Do not import or reference files inside `creator-kit/` from the live website (`index.html`, `reader.html`, `assets/`, `sw.js`).

---

## Pre-PR Verification Checklist

Run these checks locally before pushing your branch:

```powershell
# 1. Verify Python syntax
python -m py_compile scripts/publish_story.py creator-kit/scripts/build_cast_sheet.py creator-kit/scripts/new_issue_kit.py

# 2. Verify all JavaScript & ES Module syntax
Get-ChildItem -Path sw.js, sync-worker/worker.js, assets/js/*.js, assets/js/reader/*.js | ForEach-Object { node --check $_.FullName }

# 3. Validate JSON & catalog/asset parity (if you edited catalog.json or content.json)
python scripts/publish_story.py --sync-catalog --no-bump-sw
```

Every Pull Request automatically runs [`.github/workflows/validate.yml`](.github/workflows/validate.yml) to verify Python compilation, JSON/RSS/Manifest schemas, `pdfBytes` parity, asset existence, and JS syntax.

---

## Pull Request Process

1. Create a descriptive branch from `main` (e.g., `fix/reader-zoom-safari` or `content/issue-1-quiz-typos`).
2. Keep commits focused, clean, and free of temporary files or `__pycache__` directories.
3. Fill out the Pull Request template clearly, including screenshots or viewport test notes for UI changes.
4. Ensure all CI checks in `Validate SC-StoryTimes` pass cleanly.

Thank you for helping make Computer Science visual, accessible, and joyful for students everywhere!
