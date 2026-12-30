# SC-StoryTimes — Weekly Creator & NotebookLM Production Kit

> **Isolated Authoring Studio:** Everything inside `creator-kit/` is strictly for **weekly story production & NotebookLM prompting**. It is completely isolated from the live GitHub Pages site (`index.html`, `reader.html`, `sw.js`, `assets/`, `data/`, `stories/`) and is never precached by the Service Worker.

---

## Directory Map

```text
creator-kit/
├── README.md                                  # This weekly creator handbook
├── canon/
│   ├── CHARACTER_BIBLE.md                     # Human-readable MC (Nima & Gimi 2.0), NPC & Art Direction Bible
│   ├── character-canon.json                   # Machine-readable canon schema (hex palette, traits, outfits)
│   └── ART_STYLE_GUIDE.md                     # "Clean Shonen-Tech Colored Manga" mobile readability rules
├── references/
│   ├── nima-locked-face.png                   # High-res Issue #1 locked face reference crop
│   ├── nima-locked-body.png                   # High-res Issue #1 locked full-body reference crop
│   ├── gimi-v2-concept.png                    # High-res Clean Shonen-Tech Colored Manga concept art of Gimi 2.0
│   └── cast-and-style-board.png               # Composite visual mood/scale board (Nima + Gimi 2.0 + hex swatches)
├── notebooklm-sources/                        # DROP ALL 3 FILES INTO EVERY NEW NOTEBOOKLM NOTEBOOK
│   ├── SC-StoryTimes_Cast_Sheet.pdf           # 2-page visual + text reference PDF (auto-built by build_cast_sheet.py)
│   ├── SC-StoryTimes_Canon_Rules.md           # Standalone visual & character lock source
│   └── SC-StoryTimes_Comic_Layout_Spec.txt    # Plain-text panel pacing, speech-bubble & HUD rules
├── prompts/
│   ├── 01_notebooklm_configure_chat_tutor.md  # University-module Tutor prompt (<7,500 chars)
│   ├── 02_notebooklm_comic_master_long.md     # Full Customize Comic prompt
│   ├── 03_notebooklm_comic_master_compact.md  # Compact Customize Comic prompt (<2,200 chars)
│   ├── 04_post_comic_json_extractor.md        # Generates pages[], 12 keyTakeaways[], 15 quiz[] for content.json
│   ├── 05_image_gen_reference_prompts.md      # Dedicated turnaround & reference image prompts
│   └── 06_module_outfits_and_npc_presets.md   # Ready-to-use Nima outfits & Guest NPC presets per CS module
├── scripts/
│   ├── build_cast_sheet.py                    # Rebuilds Nima crops, cast-and-style-board.png & SC-StoryTimes_Cast_Sheet.pdf
│   └── new_issue_kit.py                       # CLI generator building ready-to-paste issue prompts in workspace/<slug>/
└── workspace/                                 # Temporary per-issue drafts (gitignored except .gitkeep)
```

---

## Complete Weekly Workflow (NotebookLM -> PDF -> Live Site)

### Step 1 — Generate Your Issue Prompt Kit (30 seconds)
Pick an outfit & Guest NPC from [`prompts/06_module_outfits_and_npc_presets.md`](prompts/06_module_outfits_and_npc_presets.md) and run:

```powershell
python creator-kit/scripts/new_issue_kit.py `
  --module "Operating Systems" `
  --title "Trapped in the Kernel Deadlock" `
  --outfit "charcoal tactical zip-up tech jacket over crisp white tee, slate utility trousers" `
  --npc "Captain Mutex — sturdy emerald-green and brushed-steel Kernel Traffic Warden" `
  --chapters "Process States & PCB,CPU Scheduling,Mutex & Semaphores,Deadlock & Banker's Algorithm,Virtual Memory & Paging"
```

This creates `creator-kit/workspace/<slug>/` with **5 ready-to-use files**:

- `notebooklm-tutor-prompt.txt` (for **Configure Chat -> Custom**, `< 7,500` chars)
- `notebooklm-comic-prompt-long.txt` (full **Customize Comic** prompt)
- `notebooklm-comic-prompt-compact.txt` (guaranteed `< 2,200` chars)
- `notebooklm-post-comic-json-extractor.txt` (pre-filled extractor prompt for `pages[]`, 12 `keyTakeaways[]`, and 15 `quiz[]` — zero manual placeholder edits!)
- `content-scaffold.json` (starter template for `stories/<slug>/content.json` using shared `assets/cast/nima.webp` & `assets/cast/gimi-v2.webp`)

---

### Step 2 — Set Up Your New NotebookLM Notebook (2 minutes)
Create a fresh NotebookLM notebook for the university module and upload:
1. **ALL 3 files** from `creator-kit/notebooklm-sources/`:
   - `SC-StoryTimes_Cast_Sheet.pdf`
   - `SC-StoryTimes_Canon_Rules.md`
   - `SC-StoryTimes_Comic_Layout_Spec.txt`
2. **All university module sources:** Lecture slides (PDF), lab/tutorial sheets, and past exam papers.

*(Optional — Study First!)* Paste `notebooklm-tutor-prompt.txt` into **Configure Chat -> Custom** to study the module interactively using the 4-part Feynman + CASIO fx-95ES PLUS workflow before generating the comic.

---

### Step 3 — Generate the Illustrated Manga PDF in NotebookLM
1. Open NotebookLM Studio -> **Comic** -> **Customize**.
2. Paste `notebooklm-comic-prompt-compact.txt` (or `notebooklm-comic-prompt-long.txt` if the box allows extended text).
3. Generate and download the raw comic PDF into your local `drafts/` folder.

---

### Step 4 — Optimize PDF & Register on SC-StoryTimes (1 Command)
From the repository root, run the live publisher script:

```powershell
python scripts/publish_story.py "drafts\Your_New_Comic.pdf" `
  --title "Trapped in the Kernel Deadlock" `
  --subtitle "Processes, Scheduling, Synchronization, Deadlocks & Paging" `
  --topic "Operating Systems" `
  --tags "OS,Scheduling,Mutex,Deadlock,Paging" `
  --summary "When a campus server stalls in a 4-way resource deadlock, Nima and Gimi 2.0 team up with Captain Mutex to restore kernel flow."
```

This automatically compresses the PDF (~90% smaller), builds `cover.webp` + `cover.jpg`, updates `data/catalog.json`, creates/preserves `stories/<slug>/content.json`, and bumps `sw.js`.

---

### Step 5 — Extract Transcripts, 12 Exam Takeaways & 15-Question Quiz
1. Upload the finished comic PDF into NotebookLM / Gemini chat.
2. Copy-paste the pre-filled `creator-kit/workspace/<slug>/notebooklm-post-comic-json-extractor.txt` (generated automatically in Step 1).
3. Save the returned JSON into `stories/<slug>/content.json` (Nima & Gimi 2.0 reuse `assets/cast/nima.webp` & `assets/cast/gimi-v2.webp`; crop only your Guest NPC into `stories/<slug>/cast-<npc>.webp`).
4. Re-run `scripts/publish_story.py` (with `--no-bump-sw` if already bumped) so `data/catalog.json` refreshes `searchableKeywords`, `hasTranscript`, and `quizCount`.

---

### Step 6 — Validate, Commit & Push to GitHub Pages
```powershell
git add .
git commit -m "Publish Issue #2: Trapped in the Kernel Deadlock"
git -c http.postBuffer=1048576 -c http.version=HTTP/2 push origin main
```
GitHub Actions (`.github/workflows/validate.yml`) automatically verifies all schemas, assets, and JS modules before GitHub Pages deploys live.

---

## Rebuilding the Visual Cast Sheet PDF
Whenever you update `creator-kit/canon/character-canon.json` or replace any reference image in `creator-kit/references/`, regenerate both `cast-and-style-board.png` and `SC-StoryTimes_Cast_Sheet.pdf` in one command:

```powershell
python creator-kit/scripts/build_cast_sheet.py
```
