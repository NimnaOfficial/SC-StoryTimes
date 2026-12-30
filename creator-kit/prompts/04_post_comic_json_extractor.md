# 04 — Post-Comic Study JSON Extractor Prompt

> **When to run:** Immediately AFTER NotebookLM exports your finished comic PDF and you have run `scripts/publish_story.py`.  
> **Where to paste:** Upload the finished comic PDF (plus your lecture notes) into NotebookLM / Gemini chat and paste the prompt below.  
> **Where to save the JSON output:** Merge into `stories/<slug>/content.json` (and re-run `scripts/publish_story.py` or validate with `.github/workflows/validate.yml` so `data/catalog.json`'s `searchableKeywords`, `hasTranscript`, and `quizCount` update cleanly).

---

<!-- PROMPT_START -->
You are generating the official **SC-StoryTimes** interactive study companion JSON (`stories/{{SLUG}}/content.json`) for our newly illustrated Computer Science manga issue:
- **Issue #:** {{ISSUE_NUMBER}}
- **Slug:** `{{SLUG}}`
- **Title:** "{{ISSUE_TITLE}}"
- **Module:** {{MODULE_NAME}}
- **Total Pages in Comic PDF:** {{PAGE_COUNT}}
- **Main Cast:** Nima (CS University Student), Gimi 2.0 (AI Companion Drone)
- **Guest NPC(s):** {{GUEST_NPC}}

Using the uploaded finished comic PDF (page by page, from Page 1 to Page {{PAGE_COUNT}}) and the uploaded university lecture slides, return **ONE single valid JSON object** matching the exact schema below—no markdown prose outside the JSON block.

### STRICT REQUIREMENTS
1. **`cast[]` (3–4 entries):** Include `Nima` (using shared avatar `assets/cast/nima.webp`), `Gimi 2.0` (using shared avatar `assets/cast/gimi-v2.webp`), and the module Guest NPC(s) (`stories/{{SLUG}}/cast-<npc-slug>.webp`), each with a punchy real quote from this comic.
2. **`keyTakeaways[]` (EXACTLY 12 items):**
   - Each item has `"term"`, `"detail"` (concise, Active-Recall-friendly 1–2 sentence exam explanation), and `"page"` (integer `1..{{PAGE_COUNT}}`).
   - Cover every major exam concept in the comic evenly across all pages.
3. **`quiz[]` (EXACTLY 15 original university-exam MCQs):**
   - Our site cryptographically draws 6 random questions per student from this 15-question bank so no two students get the same quiz.
   - Each item MUST have:
     - `"question"`: clear, unambiguous CS exam question
     - `"options"`: array of **4 plausible strings** (no "All of the above" crutches)
     - `"answerIndex"`: integer `0`, `1`, `2`, or `3` (vary the correct index across `0–3`)
     - `"explanation"`: concise 1–2 sentence explanation referencing the exam rule
     - `"page"`: exact comic page integer where the student can review the answer
4. **`pages[]` (EXACTLY {{PAGE_COUNT}} entries, pages `1` through `{{PAGE_COUNT}}`):**
   - `"page"`: integer page number
   - `"heading"`: crisp title for that page's CS concept
   - `"alt"`: 1–2 sentence accessible visual description of the manga scene and HUD diagrams for screen-reader users
   - `"transcript"`: **Optimized for the SC-StoryTimes Emotional Voice & Comic Cast Engine!**
     - Format dialogue naturally with explicit speaker tags so our `Comic Cast` engine assigns distinct voices and moods:
       - `Nima asks: '...'` / `Nima exclaims: '...'` / `Nima smiles: '...'`
       - `Gimi explains: '...'` / `Gimi replies: '...'` / `Gimi warns: '...'`
       - `<Guest NPC Name> explains: '...'`
     - Include every key concept, formula, and HUD bullet printed on that page so audio learners and visually impaired students miss zero exam information.

### EXACT OUTPUT JSON SCHEMA
```json
{
  "slug": "{{SLUG}}",
  "issue": {{ISSUE_NUMBER}},
  "cast": [
    {
      "name": "Nima",
      "role": "CS University Student",
      "avatar": "assets/cast/nima.webp",
      "quote": "..."
    },
    {
      "name": "Gimi 2.0",
      "role": "AI Study Companion Drone",
      "avatar": "assets/cast/gimi-v2.webp",
      "quote": "..."
    }
  ],
  "keyTakeaways": [
    {
      "term": "Concept Name",
      "detail": "Clear 1-2 sentence exam explanation.",
      "page": 1
    }
  ],
  "quiz": [
    {
      "question": "Clear university exam question?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answerIndex": 1,
      "explanation": "Why this option is right and the exam takeaway.",
      "page": 1
    }
  ],
  "pages": [
    {
      "page": 1,
      "heading": "Page 1 Concept Heading",
      "alt": "Accessible scene and HUD diagram description.",
      "transcript": "Narrator scene setup. Nima asks: '...' Gimi explains: '...'"
    }
  ]
}
```
<!-- PROMPT_END -->
