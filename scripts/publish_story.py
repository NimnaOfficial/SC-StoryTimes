#!/usr/bin/env python3
"""
SC-StoryTimes Publisher
-----------------------
Converts a raw illustrated story PDF into a fast, web-optimized PDF + cover artwork,
updates lightweight listing metadata in data/catalog.json, preserves/updates per-issue
study data in stories/<slug>/content.json, and auto-bumps Service Worker cache versions.

Usage:
    python scripts/publish_story.py path/to/raw.pdf \
        --title "From Messy Receipts to Smart Decisions" \
        --topic "Data Warehousing" \
        --tags "OLTP,Data Warehouse,ETL,Star Schema,OLAP,SCD" \
        --summary "Nima and Gimi trace a frozen checkout receipt through OLTP, ETL, dimensional modeling, and OLAP."
"""

from __future__ import annotations

import argparse
import datetime as dt
import io
import json
import re
import sys
from pathlib import Path

from PIL import Image
from pypdf import PdfReader, PdfWriter

REPO_ROOT = Path(__file__).resolve().parent.parent
STORIES_DIR = REPO_ROOT / "stories"
CATALOG_FILE = REPO_ROOT / "data" / "catalog.json"
LEGACY_STORIES_FILE = REPO_ROOT / "data" / "stories.json"
SW_FILE = REPO_ROOT / "sw.js"

CONTENT_ONLY_KEYS = ("cast", "keyTakeaways", "quiz", "pages")


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "story"


def format_size(num_bytes: int) -> str:
    if num_bytes < 1024 * 1024:
        return f"{num_bytes / 1024:.0f} KB"
    return f"{num_bytes / (1024 * 1024):.1f} MB"


def build_searchable_keywords(content: dict) -> str:
    """Build a compact keyword string from keyTakeaways terms for fast homepage search."""
    terms: list[str] = []
    seen: set[str] = set()
    for item in content.get("keyTakeaways", []) or []:
        term = str(item.get("term", "")).strip()
        if term and term.lower() not in seen:
            seen.add(term.lower())
            terms.append(term)
    return ", ".join(terms)


def extract_page_images(pdf_path: Path) -> list[Image.Image]:
    """Extract the primary raster image from each PDF page."""
    reader = PdfReader(str(pdf_path))
    images: list[Image.Image] = []

    for page_num, page in enumerate(reader.pages, start=1):
        resources = page.get("/Resources") or {}
        xobjects = resources.get("/XObject") or {}
        if hasattr(xobjects, "get_object"):
            xobjects = xobjects.get_object()

        found_img = None
        for _, ref in xobjects.items():
            obj = ref.get_object()
            if obj.get("/Subtype") != "/Image":
                continue
            width = int(obj["/Width"])
            height = int(obj["/Height"])
            filt = obj.get("/Filter")
            if isinstance(filt, list) and len(filt) == 1:
                filt = filt[0]

            if filt == "/DCTDecode":
                found_img = Image.open(io.BytesIO(obj._data)).convert("RGB")
            else:
                raw = obj.get_data()
                expected_rgb = width * height * 3
                expected_rgba = width * height * 4
                if len(raw) == expected_rgb:
                    found_img = Image.frombytes("RGB", (width, height), raw)
                elif len(raw) == expected_rgba:
                    found_img = Image.frombytes("RGBA", (width, height), raw).convert("RGB")
                else:
                    imgs = list(page.images)
                    if imgs:
                        found_img = Image.open(io.BytesIO(imgs[0].data)).convert("RGB")
            if found_img is not None:
                break

        if found_img is None:
            raise ValueError(
                f"Page {page_num} has no embedded raster image. "
                "For text-heavy vector PDFs, convert pages to images or place the PDF manually."
            )
        images.append(found_img)

    return images


def build_optimized_pdf(
    images: list[Image.Image],
    out_pdf: Path,
    max_width: int = 1150,
    quality: int = 80,
) -> None:
    """Create a crisp, web-ready JPEG-compressed PDF using Pillow + pypdf."""
    resized: list[Image.Image] = []
    for img in images:
        if img.width > max_width:
            ratio = max_width / img.width
            new_size = (max_width, int(round(img.height * ratio)))
            img = img.resize(new_size, Image.Resampling.LANCZOS)
        resized.append(img.convert("RGB"))

    out_pdf.parent.mkdir(parents=True, exist_ok=True)
    writer = PdfWriter()
    for img in resized:
        buf = io.BytesIO()
        img.save(buf, format="PDF", resolution=144.0, quality=quality, subsampling=2)
        buf.seek(0)
        page_reader = PdfReader(buf)
        writer.add_page(page_reader.pages[0])

    with open(out_pdf, "wb") as f:
        writer.write(f)


def build_covers(first_page: Image.Image, out_dir: Path) -> tuple[Path, Path]:
    """Generate WebP and JPEG covers from Page 1."""
    cover = first_page.copy()
    cover.thumbnail((720, 1280), Image.Resampling.LANCZOS)
    webp_path = out_dir / "cover.webp"
    jpg_path = out_dir / "cover.jpg"
    cover.save(webp_path, format="WEBP", quality=84, method=6)
    cover.save(jpg_path, format="JPEG", quality=84, optimize=True)
    return webp_path, jpg_path


def load_catalog() -> dict:
    if CATALOG_FILE.exists():
        return json.loads(CATALOG_FILE.read_text(encoding="utf-8"))
    if LEGACY_STORIES_FILE.exists():
        return json.loads(LEGACY_STORIES_FILE.read_text(encoding="utf-8"))
    return {
        "site": {
            "name": "SC-StoryTimes",
            "tagline": "Weekly illustrated Computer Science stories with a built-in accessible PDF reader.",
            "author": "Nimna",
            "cadence": "New CS story every week",
        },
        "stories": [],
    }


def load_existing_content(content_file: Path, fallback_existing: dict | None = None) -> dict:
    """Load per-issue content.json and preserve any custom or hand-authored study arrays."""
    base: dict = {}
    if fallback_existing:
        for key in CONTENT_ONLY_KEYS:
            if key in fallback_existing:
                base[key] = fallback_existing[key]
    if content_file.exists():
        loaded = json.loads(content_file.read_text(encoding="utf-8"))
        base = {**base, **loaded}
    return base


def bump_sw_cache_version(sw_path: Path = SW_FILE) -> tuple[int, int] | None:
    """Increment CACHE_VERSION and RUNTIME_CACHE integers in sw.js."""
    if not sw_path.exists():
        return None
    text = sw_path.read_text(encoding="utf-8")
    match = re.search(r'const\s+CACHE_VERSION\s*=\s*"sc-storytimes-v(\d+)"', text)
    if not match:
        return None
    old_ver = int(match.group(1))
    new_ver = old_ver + 1

    updated = re.sub(
        r'(const\s+CACHE_VERSION\s*=\s*"sc-storytimes-v)\d+(")',
        rf"\g<1>{new_ver}\g<2>",
        text,
    )
    updated = re.sub(
        r'(const\s+RUNTIME_CACHE\s*=\s*"sc-storytimes-runtime-v)\d+(")',
        rf"\g<1>{new_ver}\g<2>",
        updated,
    )
    sw_path.write_text(updated, encoding="utf-8", newline="\n")
    return old_ver, new_ver


def main() -> int:
    parser = argparse.ArgumentParser(description="Optimize and publish a story PDF to SC-StoryTimes.")
    parser.add_argument("pdf", type=Path, help="Path to the source PDF file")
    parser.add_argument("--title", required=True, help="Story title")
    parser.add_argument("--subtitle", default="", help="Optional short subtitle")
    parser.add_argument("--topic", default="Computer Science", help="Primary CS topic")
    parser.add_argument("--tags", default="", help="Comma-separated list of tags")
    parser.add_argument("--summary", default="", help="Short description of the story")
    parser.add_argument("--slug", default="", help="Custom URL slug (defaults to slugified title)")
    parser.add_argument("--issue", type=int, default=0, help="Issue number (auto-increments if 0)")
    parser.add_argument("--date", default=dt.date.today().isoformat(), help="Publication date YYYY-MM-DD")
    parser.add_argument("--max-width", type=int, default=1150, help="Max page width in pixels (default 1150)")
    parser.add_argument("--quality", type=int, default=80, help="JPEG quality 1-95 (default 80)")
    parser.add_argument("--archive-url", default="", help="Optional GitHub Release URL for full-res original PDF")
    parser.add_argument("--no-bump-sw", action="store_true", help="Skip auto-incrementing sw.js cache version")
    args = parser.parse_args()

    src_pdf = args.pdf.resolve()
    if not src_pdf.exists():
        print(f"Error: PDF not found: {src_pdf}", file=sys.stderr)
        return 1

    slug = slugify(args.slug or args.title)
    out_dir = STORIES_DIR / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    out_pdf = out_dir / "story.pdf"
    content_file = out_dir / "content.json"

    orig_size = src_pdf.stat().st_size
    print(f"Reading {src_pdf.name} ({format_size(orig_size)})...")
    images = extract_page_images(src_pdf)
    page_count = len(images)
    print(f"Extracted {page_count} pages. Optimizing PDF (max_width={args.max_width}, quality={args.quality})...")

    build_optimized_pdf(images, out_pdf, max_width=args.max_width, quality=args.quality)
    webp_cover, jpg_cover = build_covers(images[0], out_dir)

    new_size = out_pdf.stat().st_size
    savings = (1 - new_size / orig_size) * 100 if orig_size else 0
    print(
        f"Optimized PDF: {out_pdf.relative_to(REPO_ROOT)} "
        f"({format_size(new_size)}, {savings:.1f}% smaller)"
    )
    print(
        f"Covers saved: {webp_cover.relative_to(REPO_ROOT)} ({format_size(webp_cover.stat().st_size)}), "
        f"{jpg_cover.relative_to(REPO_ROOT)} ({format_size(jpg_cover.stat().st_size)})"
    )

    catalog = load_catalog()
    stories = catalog.get("stories", [])
    existing = next((s for s in stories if s.get("slug") == slug), None)

    max_issue = max((int(s.get("issue", 0)) for s in stories), default=0)
    issue_num = args.issue or (int(existing["issue"]) if existing and existing.get("issue") else max_issue + 1)
    tags = [t.strip() for t in args.tags.split(",") if t.strip()]
    read_minutes = max(2, round(page_count * 0.45))

    # Preserve ALL existing study content (cast, keyTakeaways, quiz, pages, and any custom fields)
    existing_content = load_existing_content(content_file, fallback_existing=existing)
    merged_content = {
        **existing_content,
        "slug": slug,
        "issue": issue_num,
        "cast": existing_content.get("cast", []),
        "keyTakeaways": existing_content.get("keyTakeaways", []),
        "quiz": existing_content.get("quiz", []),
        "pages": existing_content.get("pages", []),
    }
    content_file.write_text(
        json.dumps(merged_content, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
        newline="\n",
    )

    # Preserve ALL existing catalog fields (including custom metadata), stripping heavy content arrays
    base_entry = {k: v for k, v in (existing or {}).items() if k not in CONTENT_ONLY_KEYS}
    searchable_keywords = build_searchable_keywords(merged_content)

    entry = {
        **base_entry,
        "slug": slug,
        "issue": issue_num,
        "title": args.title,
        "subtitle": args.subtitle or base_entry.get("subtitle", ""),
        "topic": args.topic,
        "tags": tags or base_entry.get("tags", []),
        "publishedDate": args.date,
        "pageCount": page_count,
        "readMinutes": read_minutes,
        "pdfPath": f"stories/{slug}/story.pdf",
        "pdfBytes": new_size,
        "pdfSizeLabel": format_size(new_size),
        "archivePdfUrl": args.archive_url or base_entry.get("archivePdfUrl", ""),
        "coverWebp": f"stories/{slug}/cover.webp",
        "coverJpg": f"stories/{slug}/cover.jpg",
        "summary": args.summary or base_entry.get("summary", ""),
        "characters": base_entry.get("characters", ["Nima", "Gimi"]),
        "hasTranscript": bool(merged_content.get("pages")),
        "quizCount": len(merged_content.get("quiz", []) or []),
        "searchableKeywords": searchable_keywords,
    }

    if existing is not None:
        idx = stories.index(existing)
        stories[idx] = entry
    else:
        stories.insert(0, entry)

    catalog["stories"] = stories
    CATALOG_FILE.parent.mkdir(parents=True, exist_ok=True)
    CATALOG_FILE.write_text(
        json.dumps(catalog, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"Updated {CATALOG_FILE.relative_to(REPO_ROOT)} and {content_file.relative_to(REPO_ROOT)} (Issue #{issue_num}).")

    if not args.no_bump_sw:
        bumped = bump_sw_cache_version(SW_FILE)
        if bumped:
            print(f"Bumped sw.js cache version: v{bumped[0]} -> v{bumped[1]}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
