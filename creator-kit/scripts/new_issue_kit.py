#!/usr/bin/env python3
"""
SC-StoryTimes Creator Kit — Weekly Issue Prompt & Content Scaffold CLI

Reads creator-kit/canon/character-canon.json and creator-kit/prompts/*.md to
generate a ready-to-paste issue kit inside creator-kit/workspace/<slug>/:
  - notebooklm-comic-prompt-long.txt
  - notebooklm-comic-prompt-compact.txt     (guaranteed < 2,200 chars)
  - notebooklm-tutor-prompt.txt             (guaranteed < 7,500 chars)
  - notebooklm-post-comic-json-extractor.txt (pre-filled post-PDF JSON prompt)
  - content-scaffold.json                   (matches stories/<slug>/content.json)

Strictly isolated to creator-kit/ — never modifies live website files.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

KIT_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = KIT_ROOT.parent
CANON_JSON = KIT_ROOT / "canon" / "character-canon.json"
PROMPTS_DIR = KIT_ROOT / "prompts"
WORKSPACE_DIR = KIT_ROOT / "workspace"
CATALOG_JSON = REPO_ROOT / "data" / "catalog.json"
LEGACY_STORIES_JSON = REPO_ROOT / "data" / "stories.json"

COMPACT_MAX_CHARS = 2200
TUTOR_MAX_CHARS = 7500


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "untitled-issue"


def extract_prompt_block(md_path: Path) -> str:
    raw = md_path.read_text(encoding="utf-8")
    m = re.search(r"<!--\s*PROMPT_START\s*-->(.*?)<!--\s*PROMPT_END\s*-->", raw, re.DOTALL)
    if not m:
        raise ValueError(f"Missing PROMPT_START / PROMPT_END markers in {md_path}")
    return m.group(1).strip()


def load_chapters(raw_chapters: str) -> list[str]:
    maybe_path = Path(raw_chapters)
    if maybe_path.is_file():
        text = maybe_path.read_text(encoding="utf-8").strip()
        if maybe_path.suffix.lower() == ".json":
            data = json.loads(text)
            if isinstance(data, list):
                return [str(x).strip() for x in data if str(x).strip()]
            raise ValueError("JSON chapters file must contain a JSON array of strings.")
        return [line.lstrip("-•*0123456789. ").strip() for line in text.splitlines() if line.strip()]
    return [part.strip() for part in raw_chapters.split(",") if part.strip()]


def infer_next_issue_number() -> int:
    for candidate in (CATALOG_JSON, LEGACY_STORIES_JSON):
        if candidate.is_file():
            try:
                catalog = json.loads(candidate.read_text(encoding="utf-8"))
                issues = [int(s.get("issue", 0)) for s in catalog.get("stories", []) if isinstance(s, dict)]
                if issues:
                    return max(issues) + 1
            except Exception:
                continue
    return 2


def lookup_default_outfit(canon: dict, module_name: str) -> str:
    presets = canon.get("mainCast", {}).get("nima", {}).get("swappableOutfitSlot", {}).get("modulePresets", {})
    needle = module_name.lower()
    for key, val in presets.items():
        if key.lower() in needle or needle in key.lower():
            return val
    return "modern charcoal zip-up tech jacket over crisp white tee, slim dark trousers, campus sneakers"


def fill_placeholders(template: str, mapping: dict[str, str]) -> str:
    result = template
    for key, val in mapping.items():
        result = result.replace(f"{{{{{key}}}}}", val)
    return result


def parse_npc_name_and_role(npc_str: str) -> tuple[str, str]:
    for sep in ("—", " - ", ":", "–"):
        if sep in npc_str:
            left, right = npc_str.split(sep, 1)
            return left.strip(), right.strip()
    return npc_str.strip(), "Module Specialist Guest NPC"


def build_content_scaffold(
    *,
    canon: dict,
    slug: str,
    issue_num: int,
    title: str,
    module_name: str,
    npc_str: str,
    chapters: list[str],
    page_count: int,
) -> dict:
    npc_name, npc_role = parse_npc_name_and_role(npc_str)
    npc_slug = slugify(npc_name)
    nima_avatar = (
        canon.get("mainCast", {}).get("nima", {}).get("referenceFiles", {}).get("sharedAvatar")
        or "assets/cast/nima.webp"
    )
    gimi_avatar = (
        canon.get("mainCast", {}).get("gimi", {}).get("referenceFiles", {}).get("sharedAvatar")
        or "assets/cast/gimi-v2.webp"
    )

    takeaways = []
    for i in range(12):
        topic_hint = chapters[i % len(chapters)] if chapters else f"{module_name} Concept {i + 1}"
        page_guess = min(page_count, max(1, round((i + 1) * page_count / 12)))
        takeaways.append(
            {
                "term": f"[TODO #{i + 1}] {topic_hint}",
                "detail": "Replace with concise 1-2 sentence exam-exact explanation from uploaded lecture slides.",
                "page": page_guess,
            }
        )

    quiz = []
    for i in range(15):
        topic_hint = chapters[i % len(chapters)] if chapters else f"{module_name} Topic {i + 1}"
        page_guess = min(page_count, max(1, round((i + 1) * page_count / 15)))
        quiz.append(
            {
                "question": f"[TODO Q{i + 1}] Exam question on {topic_hint}?",
                "options": ["Option A", "Option B", "Option C", "Option D"],
                "answerIndex": i % 4,
                "explanation": "Concise exam-exact explanation referencing the comic page and lecture rule.",
                "page": page_guess,
            }
        )

    pages = []
    for p in range(1, page_count + 1):
        if p == 1:
            heading = f"Opening Crisis: {title}"
        elif p == page_count:
            heading = f"Exam Summary Roadmap: {module_name}"
        else:
            chapter_hint = chapters[(p - 2) % len(chapters)] if chapters else f"{module_name} Part {p}"
            heading = chapter_hint
        pages.append(
            {
                "page": p,
                "heading": heading,
                "alt": f"[TODO] Accessible 1-2 sentence scene & holographic HUD description for Page {p}.",
                "transcript": f"Narrator: '[TODO Page {p} scene setup.]' Nima asks: '[Student question]' Gimi explains: '[Clear explanation from comic HUD.]'",
            }
        )

    return {
        "slug": slug,
        "issue": issue_num,
        "cast": [
            {
                "name": "Nima",
                "role": "CS University Student",
                "avatar": nima_avatar,
                "quote": f"[TODO] Memorable Page-1 student question from {title}.",
            },
            {
                "name": "Gimi 2.0",
                "role": "AI Study Companion Drone",
                "avatar": gimi_avatar,
                "quote": "[TODO] Upbeat Gimi 2.0 HUD portal quote.",
            },
            {
                "name": npc_name,
                "role": npc_role[:80],
                "avatar": f"stories/{slug}/cast-{npc_slug}.webp",
                "quote": f"[TODO] Signature quote from {npc_name}.",
            },
        ],
        "keyTakeaways": takeaways,
        "quiz": quiz,
        "pages": pages,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate ready-to-paste NotebookLM prompts and study JSON scaffold inside creator-kit/workspace/<slug>/."
    )
    parser.add_argument("--module", required=True, help='University module name (e.g., "Operating Systems")')
    parser.add_argument("--title", required=True, help='Comic issue title (e.g., "Trapped in the Kernel Deadlock")')
    parser.add_argument("--outfit", default="", help="Nima's swappable outfit for this module (auto-picked from canon if omitted)")
    parser.add_argument("--npc", required=True, help='Guest NPC concept (e.g., "Captain Mutex — emerald Kernel Traffic Warden")')
    parser.add_argument("--chapters", required=True, help="Comma-separated exam topics OR path to a .txt/.json file")
    parser.add_argument("--slug", default="", help="Optional custom slug (defaults to slugified --title)")
    parser.add_argument("--issue", type=int, default=0, help="Issue number (auto-inferred from data/catalog.json if omitted)")
    parser.add_argument("--pages", type=int, default=13, help="Planned comic page count (default: 13)")
    parser.add_argument("--degree", default="NIBM HNDSE / BSc (Hons) Software Engineering", help="Degree label for Tutor prompt")
    parser.add_argument("--dry-run", action="store_true", help="Validate and print character counts without writing files")
    args = parser.parse_args()

    if not CANON_JSON.is_file():
        print(f"ERROR: Missing canon file: {CANON_JSON}", file=sys.stderr)
        return 1

    canon = json.loads(CANON_JSON.read_text(encoding="utf-8"))
    chapters = load_chapters(args.chapters)
    if not chapters:
        print("ERROR: --chapters must provide at least one topic.", file=sys.stderr)
        return 1

    slug = slugify(args.slug or args.title)
    issue_num = args.issue if args.issue > 0 else infer_next_issue_number()
    outfit = args.outfit.strip() or lookup_default_outfit(canon, args.module)

    chapter_bullets = "\n".join(f"  {i + 1}. {ch}" for i, ch in enumerate(chapters))
    chapter_inline = "; ".join(chapters)

    mapping = {
        "MODULE_NAME": args.module.strip(),
        "DEGREE_PROGRAM": args.degree.strip(),
        "ISSUE_TITLE": args.title.strip(),
        "ISSUE_NUMBER": str(issue_num),
        "SLUG": slug,
        "PAGE_COUNT": str(args.pages),
        "NIMA_OUTFIT": outfit,
        "GUEST_NPC": args.npc.strip(),
        "CHAPTER_LIST": chapter_bullets,
        "CHAPTER_LIST_INLINE": chapter_inline,
    }

    tutor_tpl = extract_prompt_block(PROMPTS_DIR / "01_notebooklm_configure_chat_tutor.md")
    long_tpl = extract_prompt_block(PROMPTS_DIR / "02_notebooklm_comic_master_long.md")
    compact_tpl = extract_prompt_block(PROMPTS_DIR / "03_notebooklm_comic_master_compact.md")
    extractor_tpl = extract_prompt_block(PROMPTS_DIR / "04_post_comic_json_extractor.md")

    tutor_prompt = fill_placeholders(tutor_tpl, mapping)
    long_prompt = fill_placeholders(long_tpl, mapping)
    compact_prompt = fill_placeholders(compact_tpl, mapping)
    extractor_prompt = fill_placeholders(extractor_tpl, mapping)

    # Guarantee compact prompt strictly respects < 2,200 char NotebookLM limit
    if len(compact_prompt) >= COMPACT_MAX_CHARS:
        overflow = len(compact_prompt) - (COMPACT_MAX_CHARS - 24)
        trimmed_inline = chapter_inline[: max(40, len(chapter_inline) - overflow)].rstrip(",; ") + "..."
        mapping_compact = {**mapping, "CHAPTER_LIST_INLINE": trimmed_inline}
        compact_prompt = fill_placeholders(compact_tpl, mapping_compact)

    if len(compact_prompt) >= COMPACT_MAX_CHARS:
        print(
            f"ERROR: Compact prompt still {len(compact_prompt)} chars (>= {COMPACT_MAX_CHARS}). Shorten --outfit or --npc.",
            file=sys.stderr,
        )
        return 1

    if len(tutor_prompt) >= TUTOR_MAX_CHARS:
        print(
            f"ERROR: Tutor prompt is {len(tutor_prompt)} chars (>= {TUTOR_MAX_CHARS}).",
            file=sys.stderr,
        )
        return 1

    scaffold = build_content_scaffold(
        canon=canon,
        slug=slug,
        issue_num=issue_num,
        title=args.title.strip(),
        module_name=args.module.strip(),
        npc_str=args.npc.strip(),
        chapters=chapters,
        page_count=args.pages,
    )

    out_dir = WORKSPACE_DIR / slug
    print(f"Issue Kit: #{issue_num} '{args.title}' (slug='{slug}')")
    print(f"  Nima Outfit : {outfit}")
    print(f"  Guest NPC   : {args.npc.strip()}")
    print(f"  Topics      : {len(chapters)}")
    print(f"  Tutor Prompt     : {len(tutor_prompt)} chars (limit < {TUTOR_MAX_CHARS})")
    print(f"  Long Comic       : {len(long_prompt)} chars")
    print(f"  Compact Comic    : {len(compact_prompt)} chars (limit < {COMPACT_MAX_CHARS})")
    print(f"  JSON Extractor   : {len(extractor_prompt)} chars")

    if args.dry_run:
        print("DRY RUN OK: No files written.")
        return 0

    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "notebooklm-tutor-prompt.txt").write_text(tutor_prompt + "\n", encoding="utf-8")
    (out_dir / "notebooklm-comic-prompt-long.txt").write_text(long_prompt + "\n", encoding="utf-8")
    (out_dir / "notebooklm-comic-prompt-compact.txt").write_text(compact_prompt + "\n", encoding="utf-8")
    (out_dir / "notebooklm-post-comic-json-extractor.txt").write_text(extractor_prompt + "\n", encoding="utf-8")
    (out_dir / "content-scaffold.json").write_text(
        json.dumps(scaffold, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(f"WRITTEN OK: {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
