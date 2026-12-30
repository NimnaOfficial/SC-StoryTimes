#!/usr/bin/env python3
"""
SC-StoryTimes Publisher & Catalog Sync Tool
-------------------------------------------
1. Converts a raw illustrated story PDF into a fast, web-optimized PDF + cover artwork,
   updates lightweight listing metadata in data/catalog.json, preserves/updates per-issue
   study data in stories/<slug>/content.json, syncs index.html preload/OG meta, generates
   RSS 2.0 feed.xml, and bumps ONLY SHELL_CACHE in sw.js (preserving users' offline comics!).
2. Supports `--sync-catalog` mode to refresh exact pdfBytes, searchableKeywords, hasTranscript,
   quizCount, index.html hero preload, and feed.xml WITHOUT re-encoding any PDFs or changing dates.

Usage:
    python scripts/publish_story.py path/to/raw.pdf \
        --title "From Messy Receipts to Smart Decisions" \
        --topic "Data Warehousing" \
        --tags "OLTP,Data Warehouse,ETL,Star Schema,OLAP,SCD" \
        --summary "Nima and Gimi trace a frozen checkout receipt through OLTP, ETL, dimensional modeling, and OLAP."

    python scripts/publish_story.py --sync-catalog --no-bump-sw
"""

from __future__ import annotations

import argparse
import datetime as dt
import email.utils
import io
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

from PIL import Image
from pypdf import PdfReader, PdfWriter

REPO_ROOT = Path(__file__).resolve().parent.parent
STORIES_DIR = REPO_ROOT / "stories"
CATALOG_FILE = REPO_ROOT / "data" / "catalog.json"
LEGACY_STORIES_FILE = REPO_ROOT / "data" / "stories.json"
INDEX_FILE = REPO_ROOT / "index.html"
FEED_FILE = REPO_ROOT / "feed.xml"
SW_FILE = REPO_ROOT / "sw.js"
SITE_URL = "https://nimnaofficial.github.io/SC-StoryTimes"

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
    """Increment ONLY SHELL_CACHE in sw.js — never touch OFFLINE_STORIES_CACHE or RUNTIME_CACHE."""
    if not sw_path.exists():
        return None
    text = sw_path.read_text(encoding="utf-8")
    match = re.search(r'const\s+SHELL_CACHE\s*=\s*"sc-storytimes-shell-v(\d+)"', text)
    if not match:
        return None
    old_ver = int(match.group(1))
    new_ver = old_ver + 1
    updated = re.sub(
        r'(const\s+SHELL_CACHE\s*=\s*"sc-storytimes-shell-v)\d+(")',
        rf"\g<1>{new_ver}\g<2>",
        text,
    )
    sw_path.write_text(updated, encoding="utf-8", newline="\n")
    return old_ver, new_ver


def sync_index_hero_meta(latest_story: dict | None, index_path: Path = INDEX_FILE) -> bool:
    """Sync index.html's hero cover preload and og:image to the newest published issue."""
    if not latest_story or not index_path.exists():
        return False
    html = index_path.read_text(encoding="utf-8")
    orig = html
    cover_webp = latest_story.get("coverWebp", "")
    cover_jpg = latest_story.get("coverJpg", "")

    if cover_webp:
        html = re.sub(
            r'(<link\s+rel="preload"\s+as="image"\s+href=")[^"]+(")',
            rf"\g<1>{cover_webp}\g<2>",
            html,
            count=1,
        )
    if cover_jpg:
        og_url = cover_jpg if cover_jpg.startswith("http") else f"{SITE_URL}/{cover_jpg.lstrip('/')}"
        html = re.sub(
            r'(<meta\s+property="og:image"\s+content=")[^"]+(")',
            rf"\g<1>{og_url}\g<2>",
            html,
            count=1,
        )
    if html != orig:
        index_path.write_text(html, encoding="utf-8", newline="\n")
        return True
    return False


def iso_to_rfc2822(iso_date: str) -> str:
    try:
        d = dt.date.fromisoformat(str(iso_date)[:10])
        parsed = dt.datetime(d.year, d.month, d.day, 12, 0, 0, tzinfo=dt.timezone.utc)
        return email.utils.format_datetime(parsed)
    except Exception:
        return email.utils.format_datetime(dt.datetime.now(dt.timezone.utc))


def generate_rss_feed(catalog: dict, feed_path: Path = FEED_FILE) -> None:
    """Generate a clean RSS 2.0 feed.xml listing all published CS comic issues."""
    site = catalog.get("site") or {}
    stories = catalog.get("stories") or []
    site_name = xml_escape(site.get("name", "SC-StoryTimes"))
    site_desc = xml_escape(
        site.get(
            "tagline",
            "Weekly illustrated Computer Science stories with a built-in accessible PDF reader.",
        )
    )
    last_build = iso_to_rfc2822(stories[0].get("publishedDate", dt.date.today().isoformat())) if stories else iso_to_rfc2822(dt.date.today().isoformat())

    items_xml: list[str] = []
    for story in stories:
        slug = story.get("slug", "")
        issue = story.get("issue", 1)
        title = xml_escape(f"Issue #{issue}: {story.get('title', '')}")
        link = xml_escape(f"{SITE_URL}/reader.html?story={slug}")
        guid = link
        summary = xml_escape(story.get("summary", ""))
        topic = xml_escape(story.get("topic", "Computer Science"))
        pub_date = iso_to_rfc2822(story.get("publishedDate", dt.date.today().isoformat()))
        items_xml.append(
            "    <item>\n"
            f"      <title>{title}</title>\n"
            f"      <link>{link}</link>\n"
            f"      <guid isPermaLink=\"true\">{guid}</guid>\n"
            f"      <category>{topic}</category>\n"
            f"      <pubDate>{pub_date}</pubDate>\n"
            f"      <description>{summary}</description>\n"
            "    </item>"
        )

    rss_content = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n'
        "  <channel>\n"
        f"    <title>{site_name}</title>\n"
        f"    <link>{SITE_URL}/</link>\n"
        f"    <description>{site_desc}</description>\n"
        "    <language>en-us</language>\n"
        f'    <atom:link href="{SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />\n'
        f"    <lastBuildDate>{last_build}</lastBuildDate>\n"
        + ("\n".join(items_xml) + "\n" if items_xml else "")
        + "  </channel>\n"
        "</rss>\n"
    )
    # Sanity-check XML validity before writing
    ET.fromstring(rss_content)
    feed_path.write_text(rss_content, encoding="utf-8", newline="\n")


def sync_catalog_only(no_bump_sw: bool = False) -> int:
    """Refresh pdfBytes, searchableKeywords, hasTranscript, quizCount, index.html & feed.xml without touching PDFs."""
    catalog = load_catalog()
    stories = catalog.get("stories", [])
    updated_count = 0

    for story in stories:
        slug = story.get("slug")
        if not slug:
            continue
        pdf_path = str(story.get("pdfPath", ""))
        if pdf_path and not pdf_path.startswith("http"):
            local_pdf = REPO_ROOT / pdf_path
            if local_pdf.is_file():
                exact_bytes = local_pdf.stat().st_size
                story["pdfBytes"] = exact_bytes
                story["pdfSizeLabel"] = format_size(exact_bytes)

        content_file = STORIES_DIR / slug / "content.json"
        if content_file.is_file():
            content = load_existing_content(content_file)
            story["hasTranscript"] = bool(content.get("pages"))
            story["quizCount"] = len(content.get("quiz", []) or [])
            story["searchableKeywords"] = build_searchable_keywords(content)
        updated_count += 1

    catalog["stories"] = stories
    CATALOG_FILE.write_text(
        json.dumps(catalog, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    sync_index_hero_meta(stories[0] if stories else None)
    generate_rss_feed(catalog)
    print(f"Synced catalog ({updated_count} issue(s)), index.html hero metadata, and feed.xml.")

    if not no_bump_sw:
        bumped = bump_sw_cache_version(SW_FILE)
        if bumped:
            print(f"Bumped sw.js SHELL_CACHE: v{bumped[0]} -> v{bumped[1]}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Optimize and publish a story PDF to SC-StoryTimes.")
    parser.add_argument("pdf", nargs="?", type=Path, help="Path to the source PDF file (optional with --sync-catalog)")
    parser.add_argument("--sync-catalog", action="store_true", help="Refresh catalog metadata, index preload & feed.xml without re-encoding PDFs")
    parser.add_argument("--title", default="", help="Story title (required when publishing a PDF)")
    parser.add_argument("--subtitle", default="", help="Optional short subtitle")
    parser.add_argument("--topic", default="Computer Science", help="Primary CS topic")
    parser.add_argument("--tags", default="", help="Comma-separated list of tags")
    parser.add_argument("--summary", default="", help="Short description of the story")
    parser.add_argument("--slug", default="", help="Custom URL slug (defaults to slugified title)")
    parser.add_argument("--issue", type=int, default=0, help="Issue number (auto-increments if 0)")
    parser.add_argument("--date", default=None, help="Publication date YYYY-MM-DD (preserves existing date if omitted on update)")
    parser.add_argument("--max-width", type=int, default=1150, help="Max page width in pixels (default 1150)")
    parser.add_argument("--quality", type=int, default=80, help="JPEG quality 1-95 (default 80)")
    parser.add_argument("--archive-url", default="", help="Optional GitHub Release URL for full-res original PDF")
    parser.add_argument("--pdf-base-url", default="", help="Optional external CDN/Cloudflare R2 base URL for pdfPath")
    parser.add_argument("--no-bump-sw", action="store_true", help="Skip auto-incrementing sw.js SHELL_CACHE version")
    args = parser.parse_args()

    if args.sync_catalog:
        return sync_catalog_only(no_bump_sw=args.no_bump_sw)

    if not args.pdf:
        parser.error("the following arguments are required: pdf (or pass --sync-catalog)")
    if not args.title:
        parser.error("the following arguments are required: --title")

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

    # Preserve ALL existing catalog fields (including publishedDate when --date not explicitly passed)
    base_entry = {k: v for k, v in (existing or {}).items() if k not in CONTENT_ONLY_KEYS}
    searchable_keywords = build_searchable_keywords(merged_content)
    published_date = args.date or base_entry.get("publishedDate") or dt.date.today().isoformat()
    pdf_base = args.pdf_base_url.rstrip("/")
    pdf_path_val = f"{pdf_base}/stories/{slug}/story.pdf" if pdf_base else f"stories/{slug}/story.pdf"

    entry = {
        **base_entry,
        "slug": slug,
        "issue": issue_num,
        "title": args.title,
        "subtitle": args.subtitle or base_entry.get("subtitle", ""),
        "topic": args.topic,
        "tags": tags or base_entry.get("tags", []),
        "publishedDate": published_date,
        "pageCount": page_count,
        "readMinutes": read_minutes,
        "pdfPath": pdf_path_val,
        "pdfBytes": new_size,
        "pdfSizeLabel": format_size(new_size),
        "archivePdfUrl": args.archive_url or base_entry.get("archivePdfUrl", ""),
        "coverWebp": f"stories/{slug}/cover.webp",
        "coverJpg": f"stories/{slug}/cover.jpg",
        "summary": args.summary or base_entry.get("summary", ""),
        "characters": base_entry.get("characters", ["Nima", "Gimi 2.0"]),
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
    sync_index_hero_meta(stories[0] if stories else None)
    generate_rss_feed(catalog)
    print(f"Updated {CATALOG_FILE.relative_to(REPO_ROOT)}, {content_file.relative_to(REPO_ROOT)}, index.html & feed.xml (Issue #{issue_num}).")

    if not args.no_bump_sw:
        bumped = bump_sw_cache_version(SW_FILE)
        if bumped:
            print(f"Bumped sw.js SHELL_CACHE: v{bumped[0]} -> v{bumped[1]}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
