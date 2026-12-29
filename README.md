# SC-StoryTimes

Weekly illustrated **Computer Science** stories hosted on GitHub Pages, paired with a custom, accessibility-first PDF reader.

- **Live Library**: https://nimnaofficial.github.io/SC-StoryTimes/
- **Accessible PDF Reader**: https://nimnaofficial.github.io/SC-StoryTimes/reader.html
- **Preview a Local PDF**: https://nimnaofficial.github.io/SC-StoryTimes/reader.html?mode=local

## Features

- **Custom Reliable PDF.js Reader** (vendored locally — zero third-party CDN risk):
  - **3 Reading Modes**: Continuous Webtoon scroll (built for 9:16 portrait comics), Single Page, and 2-Page Spread.
  - **Accessibility & Visual Comfort Suite**:
    - 4 themes: Paper Light, Studio Dark, Warm Sepia, and High Contrast (WCAG AAA).
    - PDF page filters: Warm Night Tint, Smart Dark Pages, High Contrast Boost, Grayscale, and Color-Vision Assist (Protanopia, Deuteranopia, Tritanopia) plus Brightness/Contrast sliders.
    - Readable typography toggles: Default, Atkinson Hyperlegible, and Wide-Spaced dyslexia-friendly mode + UI text scaling (100% / 115% / 130%).
    - **Synced Page Transcripts & Read-Aloud (Web Speech API)** with auto-advance and speed control.
    - **Exam Notes Cheat Sheet** with jump-to-page links.
    - **Reading Spotlight Ruler** (ADHD / low-vision panel focus aid).
    - Full keyboard navigation (`?` for shortcuts), screen-reader live announcements, bookmarks, persistent reading progress, and Focus (Zen) mode.
  - **Private Local PDF Preview**: Open or drag-and-drop any local PDF directly in the reader before publishing.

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
3. Adds the new issue to `data/stories.json` (where you can optionally add per-page `pages` transcripts and `keyTakeaways` exam notes).

Then commit and push to `main`:

```powershell
git add .
git commit -m "Publish Issue #2: Your Story Title"
git push
```

GitHub Pages automatically deploys the updated static site in seconds.

## License

Licensed under the [GNU GPL v3](LICENSE).
