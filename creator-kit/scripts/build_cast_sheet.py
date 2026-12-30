#!/usr/bin/env python3
"""
SC-StoryTimes Creator Kit — Data-Driven Cast Sheet PDF & Style Board Builder

Generates:
  1. creator-kit/references/nima-locked-face.png    (clean locked face crop from Issue #1)
  2. creator-kit/references/nima-locked-body.png    (clean full-body crop from Issue #1)
  3. creator-kit/references/gimi-v2-concept.png     (verified or fallback vector-style blueprint)
  4. creator-kit/references/cast-and-style-board.png
  5. creator-kit/notebooklm-sources/SC-StoryTimes_Cast_Sheet.pdf
     (2-page high-DPI visual PDF + real embedded selectable text layer, < 2 MB)

Features:
  - 100% data-driven from creator-kit/canon/character-canon.json
  - Cross-platform layout-safe badge positioning (zero hardcoded X overlaps on Linux/Windows/macOS)
  - Real selectable PDF text layer (3 Tr invisible Helvetica overlay via pypdf) so NotebookLM
    indexes exact hex codes, locked traits, and rules without requiring extra pip packages.

Zero extra dependencies beyond Pillow + pypdf (already required by scripts/publish_story.py).
Strictly isolated to creator-kit/ — never modifies live website files.
"""

from __future__ import annotations

import io
import json
import sys
from pathlib import Path
from typing import Iterable

from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (
    ArrayObject,
    DecodedStreamObject,
    DictionaryObject,
    NameObject,
)

KIT_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = KIT_ROOT.parent
CANON_JSON = KIT_ROOT / "canon" / "character-canon.json"
REF_DIR = KIT_ROOT / "references"
NLM_DIR = KIT_ROOT / "notebooklm-sources"
ISSUE1_PDF = REPO_ROOT / "stories" / "from-messy-receipts-to-smart-decisions" / "story.pdf"
ISSUE1_CAST_NIMA = REPO_ROOT / "stories" / "from-messy-receipts-to-smart-decisions" / "cast-nima.webp"

# Page dimensions: crisp ~200 DPI A4 portrait (1654 x 2339)
PAGE_W = 1654
PAGE_H = 2339


def load_font(size: int, *, bold: bool = False, mono: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates: list[str] = []
    if mono:
        candidates = [
            r"C:\Windows\Fonts\consolab.ttf" if bold else r"C:\Windows\Fonts\consola.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
            "/System/Library/Fonts/Menlo.ttc",
        ]
    elif bold:
        candidates = [
            r"C:\Windows\Fonts\segoeuib.ttf",
            r"C:\Windows\Fonts\arialbd.ttf",
            r"C:\Windows\Fonts\calibrib.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        ]
    else:
        candidates = [
            r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arial.ttf",
            r"C:\Windows\Fonts\calibri.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/System/Library/Fonts/Supplemental/Arial.ttf",
        ]

    for path in candidates:
        if Path(path).is_file():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    h = hex_color.strip().lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.ImageFont, max_width: int) -> list[str]:
    words = text.split()
    if not words:
        return [""]
    lines: list[str] = []
    current = words[0]
    for w in words[1:]:
        test = f"{current} {w}"
        bbox = draw.textbbox((0, 0), test, font=font)
        if bbox[2] - bbox[0] <= max_width:
            current = test
        else:
            lines.append(current)
            current = w
    lines.append(current)
    return lines


def draw_wrapped_block(
    draw: ImageDraw.ImageDraw,
    x: int,
    y: int,
    max_width: int,
    text: str,
    font: ImageFont.ImageFont,
    fill: tuple[int, int, int],
    line_gap: int = 7,
) -> int:
    cursor_y = y
    for line in wrap_text(draw, text, font, max_width):
        draw.text((x, cursor_y), line, font=font, fill=fill)
        bbox = draw.textbbox((x, cursor_y), line or "Ay", font=font)
        cursor_y = bbox[3] + line_gap
    return cursor_y


def draw_bullets(
    draw: ImageDraw.ImageDraw,
    x: int,
    y: int,
    max_width: int,
    bullets: Iterable[tuple[str, str]],
    label_font: ImageFont.ImageFont,
    body_font: ImageFont.ImageFont,
    label_fill: tuple[int, int, int],
    body_fill: tuple[int, int, int],
    item_gap: int = 10,
) -> int:
    cursor_y = y
    for label, body in bullets:
        bullet_prefix = f"• {label}: " if label else "• "
        full = f"{bullet_prefix}{body}"
        lines = wrap_text(draw, full, body_font, max_width)
        for idx, line in enumerate(lines):
            if idx == 0 and label:
                draw.text((x, cursor_y), bullet_prefix, font=label_font, fill=label_fill)
                prefix_w = draw.textbbox((0, 0), bullet_prefix, font=label_font)[2]
                rest = line[len(bullet_prefix):]
                draw.text((x + prefix_w, cursor_y), rest, font=body_font, fill=body_fill)
            else:
                indent = 18 if idx > 0 else 0
                draw.text((x + indent, cursor_y), line, font=body_font, fill=body_fill)
            bbox = draw.textbbox((x, cursor_y), line or "Ay", font=body_font)
            cursor_y = bbox[3] + 5
        cursor_y += item_gap
    return cursor_y


def draw_rounded_card(
    draw: ImageDraw.ImageDraw,
    box: tuple[int, int, int, int],
    *,
    fill: tuple[int, int, int] = (255, 255, 255),
    outline: tuple[int, int, int] = (15, 23, 42),
    width: int = 3,
    radius: int = 20,
    shadow_offset: int = 6,
    shadow_fill: tuple[int, int, int] = (15, 23, 42),
) -> None:
    x0, y0, x1, y1 = box
    if shadow_offset > 0:
        draw.rounded_rectangle(
            (x0 + shadow_offset, y0 + shadow_offset, x1 + shadow_offset, y1 + shadow_offset),
            radius=radius,
            fill=shadow_fill,
        )
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def measure_badge(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.ImageFont, pad_x: int = 16, pad_y: int = 7) -> tuple[int, int]:
    bbox = draw.textbbox((0, 0), text, font=font)
    return (bbox[2] - bbox[0]) + pad_x * 2, (bbox[3] - bbox[1]) + pad_y * 2


def draw_badge(
    draw: ImageDraw.ImageDraw,
    x: int,
    y: int,
    text: str,
    *,
    font: ImageFont.ImageFont,
    bg: tuple[int, int, int],
    fg: tuple[int, int, int],
    outline: tuple[int, int, int] = (15, 23, 42),
    pad_x: int = 16,
    pad_y: int = 7,
) -> tuple[int, int]:
    bw, bh = measure_badge(draw, text, font, pad_x=pad_x, pad_y=pad_y)
    draw.rounded_rectangle((x, y, x + bw, y + bh), radius=10, fill=bg, outline=outline, width=2)
    draw.text((x + pad_x, y + pad_y - 2), text, font=font, fill=fg)
    return bw, bh


def draw_badge_right(
    draw: ImageDraw.ImageDraw,
    right_x: int,
    y: int,
    text: str,
    *,
    font: ImageFont.ImageFont,
    bg: tuple[int, int, int],
    fg: tuple[int, int, int],
    outline: tuple[int, int, int] = (15, 23, 42),
    pad_x: int = 14,
    pad_y: int = 6,
) -> tuple[int, int]:
    bw, bh = measure_badge(draw, text, font, pad_x=pad_x, pad_y=pad_y)
    return draw_badge(draw, right_x - bw, y, text, font=font, bg=bg, fg=fg, outline=outline, pad_x=pad_x, pad_y=pad_y)


def draw_badge_row(
    draw: ImageDraw.ImageDraw,
    start_x: int,
    y: int,
    max_right_x: int,
    specs: list[tuple[str, tuple[int, int, int], tuple[int, int, int]]],
    *,
    font: ImageFont.ImageFont,
    gap_x: int = 14,
    gap_y: int = 8,
    pad_x: int = 15,
    pad_y: int = 7,
) -> int:
    """Place badges dynamically with exact textbbox metrics so fonts never collide across OSes."""
    cx = start_x
    cy = y
    row_h = 0
    for text, bg, fg in specs:
        bw, bh = measure_badge(draw, text, font, pad_x=pad_x, pad_y=pad_y)
        if cx > start_x and cx + bw > max_right_x:
            cx = start_x
            cy += row_h + gap_y
            row_h = 0
        draw_badge(draw, cx, cy, text, font=font, bg=bg, fg=fg, pad_x=pad_x, pad_y=pad_y)
        cx += bw + gap_x
        row_h = max(row_h, bh)
    return cy + row_h


def paste_fit_contained(
    canvas: Image.Image,
    img: Image.Image,
    box: tuple[int, int, int, int],
    *,
    bg: tuple[int, int, int] = (248, 250, 252),
    border_color: tuple[int, int, int] = (15, 23, 42),
    border_width: int = 3,
    radius: int = 14,
) -> None:
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    draw = ImageDraw.Draw(canvas)
    draw.rounded_rectangle(box, radius=radius, fill=bg, outline=border_color, width=border_width)

    pad = 8
    inner_w = max(10, bw - pad * 2)
    inner_h = max(10, bh - pad * 2)
    scale = min(inner_w / img.width, inner_h / img.height)
    nw = max(1, int(img.width * scale))
    nh = max(1, int(img.height * scale))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    px = x0 + pad + (inner_w - nw) // 2
    py = y0 + pad + (inner_h - nh) // 2
    canvas.paste(resized, (px, py))
    draw.rounded_rectangle(box, radius=radius, outline=border_color, width=border_width)


def extract_nima_references() -> tuple[Path, Path]:
    """Extract spotless high-res face & full-body crops of Nima from Issue #1 story.pdf."""
    REF_DIR.mkdir(parents=True, exist_ok=True)
    face_path = REF_DIR / "nima-locked-face.png"
    body_path = REF_DIR / "nima-locked-body.png"

    if ISSUE1_PDF.is_file():
        reader = PdfReader(str(ISSUE1_PDF))
        # Page 2 (index 1), bottom-left panel: clean smiling 3/4 Nima with zero overlapping text
        p2_im = Image.open(io.BytesIO(reader.pages[1].images[0].data)).convert("RGB")
        w2, h2 = p2_im.size
        face_box = (int(w2 * 0.184), int(h2 * 0.755), int(w2 * 0.388), int(h2 * 0.910))
        face_crop = p2_im.crop(face_box)
        face_scale = 640 / face_crop.width
        face_crop = face_crop.resize(
            (640, int(face_crop.height * face_scale)), Image.Resampling.LANCZOS
        )
        face_crop.save(face_path, format="PNG", optimize=True)

        # Page 1 (index 0), bottom panel: crisp full head-to-toe walking Nima
        p1_im = Image.open(io.BytesIO(reader.pages[0].images[0].data)).convert("RGB")
        w1, h1 = p1_im.size
        body_box = (int(w1 * 0.436), int(h1 * 0.665), int(w1 * 0.648), int(h1 * 0.985))
        body_crop = p1_im.crop(body_box)
        body_scale = 540 / body_crop.width
        body_crop = body_crop.resize(
            (540, int(body_crop.height * body_scale)), Image.Resampling.LANCZOS
        )
        body_crop.save(body_path, format="PNG", optimize=True)
    elif ISSUE1_CAST_NIMA.is_file() and not face_path.is_file():
        Image.open(ISSUE1_CAST_NIMA).convert("RGB").save(face_path, format="PNG")

    return face_path, body_path


def ensure_gimi_concept(canon: dict) -> Path:
    """Use existing generated concept art; build clean Pillow blueprint only if missing."""
    REF_DIR.mkdir(parents=True, exist_ok=True)
    gimi_path = REF_DIR / "gimi-v2-concept.png"
    if gimi_path.is_file() and gimi_path.stat().st_size > 10_000:
        return gimi_path

    palette = {p.get("shortName", p["name"]): hex_to_rgb(p["hex"]) for p in canon["mainCast"]["gimi"]["palette"]}
    c_shell = palette.get("Obsidian Shell", (11, 13, 18))
    c_blue = palette.get("Deep Sea-Blue", (13, 43, 82))
    c_purple = palette.get("Dark Purple", (46, 26, 71))
    c_crimson = palette.get("Crimson Gem", (220, 20, 60))
    c_cyan = palette.get("Electric Cyan", (0, 240, 255))

    im = Image.new("RGB", (1024, 768), (248, 250, 252))
    d = ImageDraw.Draw(im)
    cx, cy, r = 512, 410, 195
    d.ellipse((cx - 150, cy - r - 95, cx + 150, cy - r - 35), outline=c_cyan, width=14)
    d.polygon([(cx - r + 20, cy - 60), (cx - r - 65, cy - 175), (cx - r + 10, cy - 145), (cx - r + 45, cy - 10)], fill=c_purple, outline=c_shell)
    d.polygon([(cx + r - 20, cy - 60), (cx + r + 65, cy - 175), (cx + r - 10, cy - 145), (cx + r - 45, cy - 10)], fill=c_purple, outline=c_shell)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=c_shell, outline=c_blue, width=10)
    d.arc((cx - r + 14, cy - r + 14, cx + r - 14, cy + r - 14), 150, 210, fill=c_purple, width=18)
    d.arc((cx - r + 14, cy - r + 14, cx + r - 14, cy + r - 14), -30, 30, fill=c_purple, width=18)
    d.rounded_rectangle((cx - 135, cy - 60, cx + 135, cy + 90), radius=60, fill=(15, 23, 38), outline=c_blue, width=6)
    d.arc((cx - 95, cy - 10, cx - 25, cy + 50), 190, 350, fill=c_cyan, width=14)
    d.arc((cx + 25, cy - 10, cx + 95, cy + 50), 190, 350, fill=c_cyan, width=14)
    d.polygon([(cx, cy - 150), (cx + 24, cy - 115), (cx, cy - 80), (cx - 24, cy - 115)], fill=c_crimson, outline=(255, 130, 150))
    im.save(gimi_path, format="PNG", optimize=True)
    return gimi_path


def build_style_board(canon: dict, face_path: Path, body_path: Path, gimi_path: Path) -> Path:
    """Create composite visual mood/scale board driven 100% from character-canon.json."""
    w, h = 1800, 1120
    board = Image.new("RGB", (w, h), (250, 247, 240))
    draw = ImageDraw.Draw(board)

    nima = canon["mainCast"]["nima"]
    gimi = canon["mainCast"]["gimi"]
    art = canon["artDirection"]
    npcs = canon["guestNpcRules"]

    draw.rectangle((0, 0, w, 116), fill=(11, 13, 18))
    draw.rectangle((0, 116, w, 124), fill=(0, 240, 255))
    f_title = load_font(42, bold=True)
    f_sub = load_font(22, bold=False)
    f_h2 = load_font(28, bold=True)
    f_body = load_font(20, bold=False)
    f_bold = load_font(20, bold=True)
    f_mono = load_font(18, bold=True, mono=True)

    draw.text((42, 22), f"SC-STORYTIMES  |  CAST & {art['styleName'].upper()} BOARD", font=f_title, fill=(255, 255, 255))
    draw.text((42, 74), f"Permanent Main Cast Lock ({nima['name']} + {gimi['name']})  •  Official Hex Palette  •  Relative Scale Reference", font=f_sub, fill=(148, 226, 255))

    face_im = Image.open(face_path).convert("RGB")
    body_im = Image.open(body_path).convert("RGB")
    gimi_im = Image.open(gimi_path).convert("RGB")

    # Left card: NIMA (dynamic right-aligned badge — zero overlap on Linux/macOS/Windows)
    draw_rounded_card(draw, (36, 152, 870, 825), fill=(255, 255, 255))
    draw.text((62, 174), f"{nima['name'].upper()} — LOCKED FACE & BODY", font=f_h2, fill=(15, 23, 42))
    draw_badge_right(draw, 844, 172, "OUTFIT SWAPS PER MODULE", font=load_font(17, bold=True), bg=(254, 240, 138), fg=(15, 23, 42))
    paste_fit_contained(board, face_im, (62, 228, 420, 625))
    paste_fit_contained(board, body_im, (446, 228, 844, 795))

    traits = nima["immutableTraits"]
    nima_swatches = [
        ("Skin Base", traits["skinTone"]["baseHex"]),
        ("Hair Base", traits["hair"]["baseHex"]),
        ("Hair Hi", traits["hair"]["highlightHex"]),
    ]
    sx = 62
    for name, hx in nima_swatches:
        draw.rounded_rectangle((sx, 650, sx + 110, 718), radius=10, fill=hex_to_rgb(hx), outline=(15, 23, 42), width=2)
        draw.text((sx + 6, 725), name, font=load_font(16, bold=True), fill=(15, 23, 42))
        draw.text((sx + 6, 746), hx, font=load_font(15, bold=True, mono=True), fill=(71, 85, 105))
        sx += 122

    # Right card: GIMI 2.0 (dynamic right-aligned badge)
    draw_rounded_card(draw, (900, 152, 1764, 825), fill=(255, 255, 255))
    draw.text((926, 174), f"{gimi['name'].upper()} — 100% LOCKED AI DRONE", font=f_h2, fill=(15, 23, 42))
    draw_badge_right(draw, 1738, 172, "BASKETBALL SCALE • NO MOUTH", font=load_font(16, bold=True), bg=(0, 240, 255), fg=(11, 13, 18))
    paste_fit_contained(board, gimi_im, (926, 228, 1738, 690), bg=(244, 248, 252))

    # 5 Gimi palette swatches driven from canon JSON
    palette = gimi["palette"]
    sw_x = 926
    sw_w = 152
    for p in palette:
        hx = p["hex"]
        draw.rounded_rectangle((sw_x, 708, sw_x + sw_w, 766), radius=10, fill=hex_to_rgb(hx), outline=(15, 23, 42), width=2)
        short = p.get("shortName") or p["name"][:14]
        draw.text((sw_x + 4, 772), short, font=load_font(15, bold=True), fill=(15, 23, 42))
        draw.text((sw_x + 4, 792), hx, font=f_mono, fill=(51, 65, 85))
        sw_x += sw_w + 13

    # Bottom bar: Art Rules + Guest NPC Contrast Swatches
    draw_rounded_card(draw, (36, 855, 1764, 1084), fill=(11, 19, 36), outline=(0, 240, 255), width=3, shadow_offset=6, shadow_fill=(15, 23, 42))
    draw.text((66, 878), f"{art['styleName'].upper()} RULES", font=f_h2, fill=(0, 240, 255))
    always_do = art.get("alwaysDo", [])[:3]
    draw_bullets(
        draw,
        66,
        924,
        1020,
        [(item["label"], item["detail"]) for item in always_do],
        f_bold,
        f_body,
        (254, 240, 138),
        (241, 245, 249),
        item_gap=8,
    )

    draw.text((1130, 878), "GUEST NPC CONTRAST PALETTES", font=load_font(24, bold=True), fill=(254, 240, 138))
    draw.text((1130, 912), "Distinct warm/emerald/gold tones (never blend into Gimi):", font=load_font(18), fill=(203, 213, 225))
    npc_swatches = [(ex["npc"].split()[-1], ex.get("hex", "#059669")) for ex in npcs.get("examples", [])[:4]]
    nx = 1130
    for name, hx in npc_swatches:
        draw.rounded_rectangle((nx, 952, nx + 140, 1018), radius=10, fill=hex_to_rgb(hx), outline=(255, 255, 255), width=2)
        draw.text((nx + 4, 1026), name, font=load_font(16, bold=True), fill=(255, 255, 255))
        draw.text((nx + 4, 1047), hx, font=load_font(15, bold=True, mono=True), fill=(148, 226, 255))
        nx += 154

    out_path = REF_DIR / "cast-and-style-board.png"
    board.save(out_path, format="PNG", optimize=True)
    return out_path


def render_pdf_page_1(canon: dict, face_path: Path, body_path: Path, gimi_path: Path) -> tuple[Image.Image, list[str]]:
    """Page 1 — PERMANENT MAIN CAST (NIMA & GIMI 2.0), driven 100% from character-canon.json."""
    im = Image.new("RGB", (PAGE_W, PAGE_H), (250, 247, 240))
    d = ImageDraw.Draw(im)

    nima = canon["mainCast"]["nima"]
    traits = nima["immutableTraits"]
    gimi = canon["mainCast"]["gimi"]
    g_des = gimi["immutableDesign"]

    # Header bar
    d.rectangle((0, 0, PAGE_W, 165), fill=(11, 13, 18))
    d.rectangle((0, 165, PAGE_W, 174), fill=(0, 240, 255))
    d.text((54, 24), "SC-STORYTIMES  |  OFFICIAL VISUAL CAST SHEET", font=load_font(46, bold=True), fill=(255, 255, 255))
    d.text((54, 82), f"PERMANENT MAIN CAST: {nima['name'].upper()} & {gimi['name'].upper()}  (PAGE 1 OF 2)", font=load_font(26, bold=True), fill=(0, 240, 255))
    d.text(
        (54, 120),
        "NOTEBOOKLM RULE: VISUAL & CHARACTER CANON ONLY — SOURCE 100% OF CS FACTS FROM UPLOADED LECTURES.",
        font=load_font(21, bold=True),
        fill=(254, 240, 138),
    )

    face_im = Image.open(face_path).convert("RGB")
    body_im = Image.open(body_path).convert("RGB")
    gimi_im = Image.open(gimi_path).convert("RGB")

    # ============================================================
    # SECTION 1: NIMA
    # ============================================================
    draw_rounded_card(d, (46, 206, PAGE_W - 46, 1185), fill=(255, 255, 255))
    d.text((78, 232), f"1. {nima['name'].upper()} — {nima['role'].upper()}", font=load_font(31, bold=True), fill=(15, 23, 42))
    draw_badge_row(
        d,
        78,
        286,
        PAGE_W - 78,
        [
            ("FACE & BODY 100% LOCKED", (220, 38, 38), (255, 255, 255)),
            ("OUTFIT CHANGES PER MODULE ARC", (254, 240, 138), (15, 23, 42)),
        ],
        font=load_font(19, bold=True),
    )

    paste_fit_contained(im, face_im, (78, 348, 466, 775))
    d.text((130, 784), "LOCKED FACE & HAIR (Issue #1)", font=load_font(19, bold=True), fill=(51, 65, 85))

    paste_fit_contained(im, body_im, (490, 348, 796, 1085))
    d.text((514, 1094), "LOCKED BUILD (Swap Outfit)", font=load_font(19, bold=True), fill=(51, 65, 85))

    nima_sw = [
        (f"Skin {traits['skinTone']['baseHex']}", traits["skinTone"]["baseHex"]),
        (f"Hair {traits['hair']['baseHex']}", traits["hair"]["baseHex"]),
        (f"Hi {traits['hair']['highlightHex']}", traits["hair"]["highlightHex"]),
    ]
    sx = 78
    for label, hx in nima_sw:
        d.rounded_rectangle((sx, 830, sx + 120, 892), radius=10, fill=hex_to_rgb(hx), outline=(15, 23, 42), width=2)
        d.text((sx + 2, 900), label, font=load_font(15, bold=True, mono=True), fill=(15, 23, 42))
        sx += 134

    d.rounded_rectangle((78, 945, 466, 1140), radius=14, fill=(254, 249, 195), outline=(15, 23, 42), width=2)
    d.text((98, 962), "SWAPPABLE OUTFIT SLOT:", font=load_font(20, bold=True), fill=(15, 23, 42))
    draw_wrapped_block(
        d,
        98,
        994,
        352,
        nima["swappableOutfitSlot"]["rule"],
        load_font(19),
        (30, 41, 59),
        line_gap=6,
    )

    nima_bullets = [
        ("Identity", f"{traits['ethnicityAndAge']}; {traits['build']}."),
        ("Face & Skin", f"{traits['skinTone']['description']} ({traits['skinTone']['baseHex']}); {traits['faceStructure']}."),
        ("Hair Lock", f"{traits['hair']['description']} ({traits['hair']['baseHex']}, highlight {traits['hair']['highlightHex']})."),
        ("Eyes & Brows", f"{traits['eyebrows']['description']} ({traits['eyebrows']['hex']}); {traits['eyes']['description']} ({traits['eyes']['irisHex']})."),
        ("Personality", nima["personality"]),
        ("HARD LOCK", nima["lockRule"]),
    ]
    draw_bullets(
        d,
        832,
        352,
        742,
        nima_bullets,
        load_font(21, bold=True),
        load_font(21),
        (15, 23, 42),
        (30, 41, 59),
        item_gap=14,
    )

    # ============================================================
    # SECTION 2: GIMI 2.0
    # ============================================================
    draw_rounded_card(d, (46, 1218, PAGE_W - 46, 2278), fill=(255, 255, 255))
    d.text((78, 1244), f"2. {gimi['name'].upper()} — PERMANENT AI COMPANION DRONE (100% LOCKED)", font=load_font(33, bold=True), fill=(15, 23, 42))
    draw_badge_row(
        d,
        78,
        1296,
        PAGE_W - 78,
        [
            ("SPHERICAL • BASKETBALL SCALE", (11, 13, 18), (0, 240, 255)),
            ("STRICTLY NO ROBOTIC MOUTH", (220, 20, 60), (255, 255, 255)),
            ("HALO PROJECTS 3D HUD DIAGRAMS", (13, 43, 82), (255, 255, 255)),
        ],
        font=load_font(18, bold=True),
    )

    paste_fit_contained(im, gimi_im, (78, 1358, 796, 1900), bg=(244, 248, 252))

    # Visor expression chart box driven from canon JSON
    d.rounded_rectangle((78, 1924, 796, 2246), radius=16, fill=(11, 19, 36), outline=(0, 240, 255), width=3)
    d.text((102, 1942), "ANIMATED ELECTRIC-CYAN VISOR EXPRESSIONS (NO MOUTH):", font=load_font(20, bold=True), fill=(0, 240, 255))
    ey = 1984
    code_font = load_font(18, bold=True, mono=True)
    desc_font = load_font(18)
    for expr in gimi.get("visorExpressions", [])[:5]:
        code = expr["code"]
        bw, _ = draw_badge(d, 102, ey, code, font=code_font, bg=(13, 43, 82), fg=(0, 240, 255), outline=(0, 240, 255), pad_x=11, pad_y=4)
        text_x = max(188, 102 + bw + 14)
        summary = f"{expr['mood']} — {expr['useCase']}"
        if draw_text_width(d, summary, desc_font) > (776 - text_x):
            while len(summary) > 10 and draw_text_width(d, summary + "...", desc_font) > (776 - text_x):
                summary = summary[:-1]
            summary = summary.rstrip(" ,;-") + "..."
        d.text((text_x, ey + 4), summary, font=desc_font, fill=(241, 245, 249))
        ey += 49

    # Gimi right column: 5 Official Hex Swatches + Bullet Spec driven from canon JSON
    d.text((832, 1358), "OFFICIAL 5-COLOR HEX PALETTE (EXACT LOCK):", font=load_font(22, bold=True), fill=(15, 23, 42))
    py = 1400
    for p in gimi["palette"]:
        hx = p["hex"]
        d.rounded_rectangle((832, py, 912, py + 50), radius=10, fill=hex_to_rgb(hx), outline=(15, 23, 42), width=2)
        d.text((928, py + 2), f"{p['name']}  ({hx})", font=load_font(20, bold=True), fill=(15, 23, 42))
        d.text((928, py + 27), p["usage"], font=load_font(17), fill=(71, 85, 105))
        py += 64

    gimi_bullets = [
        ("Form & Scale", g_des["formAndScale"] + "."),
        ("Ear-Fins", g_des["earFins"] + "."),
        ("Forehead Core", g_des["foreheadCore"] + "."),
        ("Signature Action", g_des["signatureAction"] + "."),
        ("HARD LOCK", gimi["lockRule"]),
    ]
    draw_bullets(
        d,
        832,
        1738,
        742,
        gimi_bullets,
        load_font(21, bold=True),
        load_font(20),
        (15, 23, 42),
        (30, 41, 59),
        item_gap=12,
    )

    d.text((54, PAGE_H - 42), "SC-StoryTimes Creator Kit  •  creator-kit/notebooklm-sources/SC-StoryTimes_Cast_Sheet.pdf  •  Page 1 of 2", font=load_font(17), fill=(100, 116, 139))

    # Build clean selectable text lines for PDF text layer (NotebookLM chunk retrieval!)
    selectable_lines = [
        "SC-STORYTIMES OFFICIAL VISUAL CAST SHEET - PAGE 1 OF 2",
        "NOTEBOOKLM RULE: VISUAL & CHARACTER CANON ONLY - SOURCE 100% OF CS FACTS FROM UPLOADED LECTURES.",
        f"1. {nima['name']} - {nima['role']}",
        f"Nima Skin: {traits['skinTone']['baseHex']} (shadow {traits['skinTone']['shadowHex']}, highlight {traits['skinTone']['highlightHex']})",
        f"Nima Hair: {traits['hair']['baseHex']} (highlight {traits['hair']['highlightHex']}) - {traits['hair']['description']}",
        f"Nima Eyebrows: {traits['eyebrows']['hex']} | Eyes: {traits['eyes']['irisHex']}",
        *[f"Nima {lbl}: {txt}" for lbl, txt in nima_bullets],
        f"Nima Swappable Outfit Slot: {nima['swappableOutfitSlot']['rule']}",
        f"2. {gimi['name']} - {gimi['role']}",
        *[f"Gimi 2.0 Palette - {p['name']} ({p['hex']}): {p['usage']}" for p in gimi["palette"]],
        *[f"Gimi 2.0 Visor {e['code']}: {e['mood']} - {e['useCase']}" for e in gimi.get("visorExpressions", [])],
        *[f"Gimi 2.0 {lbl}: {txt}" for lbl, txt in gimi_bullets],
    ]
    return im, selectable_lines


def draw_text_width(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.ImageFont) -> int:
    bbox = draw.textbbox((0, 0), text, font=font)
    return bbox[2] - bbox[0]


def render_pdf_page_2(canon: dict) -> tuple[Image.Image, list[str]]:
    """Page 2 — CLEAN SHONEN-TECH COLORED MANGA STYLE, HUD DIAGRAMS & GUEST NPC RULES."""
    im = Image.new("RGB", (PAGE_W, PAGE_H), (250, 247, 240))
    d = ImageDraw.Draw(im)

    art = canon["artDirection"]
    npcs = canon["guestNpcRules"]

    # Header bar
    d.rectangle((0, 0, PAGE_W, 165), fill=(11, 13, 18))
    d.rectangle((0, 165, PAGE_W, 174), fill=(254, 240, 138))
    d.text((54, 24), "SC-STORYTIMES  |  ART STYLE, HUD & NPC SPEC", font=load_font(46, bold=True), fill=(255, 255, 255))
    d.text((54, 82), f"{art['styleName'].upper()} & MOBILE CLARITY  (PAGE 2 OF 2)", font=load_font(26, bold=True), fill=(254, 240, 138))
    d.text(
        (54, 120),
        "ENGINEERED FOR 320px-390px MOBILE READABILITY  •  ZERO CLUTTER  •  100% UNIVERSITY EXAM PRECISION",
        font=load_font(21, bold=True),
        fill=(148, 226, 255),
    )

    # ============================================================
    # SECTION 1: ART DIRECTION & MANGA CUES (driven from canon JSON)
    # ============================================================
    draw_rounded_card(d, (46, 204, PAGE_W - 46, 672), fill=(255, 255, 255))
    d.text((78, 226), f"1. ART DIRECTION — \"{art['styleName'].upper()}\"", font=load_font(32, bold=True), fill=(15, 23, 42))

    always_do = [(x["label"], x["detail"]) for x in art.get("alwaysDo", [])]
    never_do = [(x["label"], x["detail"]) for x in art.get("neverDo", [])]

    d.rounded_rectangle((78, 282, 812, 644), radius=16, fill=(236, 253, 245), outline=(5, 150, 105), width=3)
    draw_badge(d, 102, 298, "ALWAYS DO (MANDATORY)", font=load_font(18, bold=True), bg=(5, 150, 105), fg=(255, 255, 255), outline=(5, 150, 105))
    draw_bullets(d, 102, 348, 686, always_do, load_font(19, bold=True), load_font(19), (6, 78, 59), (15, 23, 42), item_gap=7)

    d.rounded_rectangle((842, 282, PAGE_W - 78, 644), radius=16, fill=(254, 242, 242), outline=(220, 38, 38), width=3)
    draw_badge(d, 866, 298, "NEVER DO (AVOID)", font=load_font(18, bold=True), bg=(220, 38, 38), fg=(255, 255, 255), outline=(220, 38, 38))
    draw_bullets(d, 866, 348, 686, never_do, load_font(19, bold=True), load_font(19), (153, 27, 27), (15, 23, 42), item_gap=7)

    # ============================================================
    # SECTION 2: VISUAL WIREFRAME (SPEECH BUBBLES + HOLOGRAPHIC HUD)
    # ============================================================
    draw_rounded_card(d, (46, 698, PAGE_W - 46, 1546), fill=(255, 255, 255))
    d.text((78, 720), "2. VISUAL LAYOUT SPEC: MOBILE SPEECH BUBBLES & HOLOGRAPHIC HUD DIAGRAMS", font=load_font(31, bold=True), fill=(15, 23, 42))

    # Left Wireframe: 9:16 Portrait Page Rhythm + Pure White Speech Bubble Mockup
    d.rounded_rectangle((78, 770, 776, 1506), radius=18, fill=(241, 245, 249), outline=(15, 23, 42), width=3)
    d.text((106, 790), "9:16 PORTRAIT PAGE WIREFRAME (3-5 PANELS/PAGE)", font=load_font(21, bold=True), fill=(15, 23, 42))

    d.rounded_rectangle((106, 834, 748, 1020), radius=12, fill=(226, 232, 240), outline=(15, 23, 42), width=3)
    for angle_i in range(6):
        d.line([(114, 842 + angle_i * 18), (195, 868 + angle_i * 10)], fill=(100, 116, 139), width=2)
        d.line([(740, 842 + angle_i * 18), (659, 868 + angle_i * 10)], fill=(100, 116, 139), width=2)
    d.rounded_rectangle((190, 854, 664, 962), radius=24, fill=(255, 255, 255), outline=(15, 23, 42), width=3)
    d.polygon([(380, 962), (410, 962), (370, 996)], fill=(255, 255, 255), outline=(15, 23, 42))
    d.text((224, 872), "Wait—why did one DEADLOCK freeze", font=load_font(22, bold=True), fill=(15, 23, 42))
    d.text((254, 906), "every thread in the KERNEL?!", font=load_font(22, bold=True), fill=(15, 23, 42))
    d.text((126, 984), "PANEL 1: Urgent Hook + Pure White Bubble (12-22 words max)", font=load_font(17, bold=True), fill=(51, 65, 85))

    d.rounded_rectangle((106, 1040, 418, 1255), radius=12, fill=(224, 242, 254), outline=(15, 23, 42), width=3)
    d.text((124, 1060), "PANEL 2: Gimi 2.0 HUD", font=load_font(19, bold=True), fill=(13, 43, 82))
    draw_wrapped_block(d, 124, 1094, 276, "Gimi tilts ear-fins (^_^), halo projects glowing 3D diagram mid-air.", load_font(18), (30, 41, 59))
    draw_badge(d, 124, 1196, "BOLD EXAM TERMS", font=load_font(17, bold=True), bg=(254, 240, 138), fg=(15, 23, 42))

    d.rounded_rectangle((436, 1040, 748, 1255), radius=12, fill=(236, 253, 245), outline=(15, 23, 42), width=3)
    d.text((454, 1060), "PANEL 3: Guest NPC", font=load_font(19, bold=True), fill=(6, 95, 70))
    draw_wrapped_block(d, 454, 1094, 276, "Contrasting palette NPC demonstrates real-world mechanism & exam trap.", load_font(18), (30, 41, 59))
    draw_badge(d, 454, 1196, "SWEAT DROP ON TRAP", font=load_font(17, bold=True), bg=(255, 255, 255), fg=(15, 23, 42))

    d.rounded_rectangle((106, 1275, 748, 1480), radius=12, fill=(254, 249, 195), outline=(15, 23, 42), width=3)
    d.text((126, 1295), "PANEL 4 (WIDE SHOWCASE): AHA! MEMORY HOOK + SPARKLES", font=load_font(19, bold=True), fill=(15, 23, 42))
    draw_wrapped_block(
        d,
        126,
        1330,
        595,
        "Nima locks the takeaway in plain English with a sparkle highlight or tiny chibi reaction inset. Final page ALWAYS ends with a full connected EXAM SUMMARY ROADMAP!",
        load_font(19),
        (30, 41, 59),
    )

    # Right Wireframe: Glowing Holographic HUD Formula & Architecture Box
    d.rounded_rectangle((812, 770, PAGE_W - 78, 1506), radius=18, fill=(11, 19, 36), outline=(0, 240, 255), width=4)
    d.text((844, 796), "GIMI 2.0 HOLOGRAPHIC HUD DIAGRAM STANDARD", font=load_font(23, bold=True), fill=(0, 240, 255))
    d.text((844, 830), "Flat, front-facing, horizontal, unwarped, 100% legible on phones:", font=load_font(19), fill=(203, 213, 225))

    d.rounded_rectangle((844, 876, PAGE_W - 110, 1140), radius=14, fill=(15, 28, 54), outline=(0, 240, 255), width=2)
    draw_badge(d, 868, 894, "FORMULA HUD EXAMPLE (ZERO SHORTCUTS)", font=load_font(17, bold=True), bg=(0, 240, 255), fg=(11, 13, 18), outline=(0, 240, 255))
    d.text((868, 946), "STEP 1 (Formula):   X_norm = (X - X_min) / (X_max - X_min)", font=load_font(20, bold=True, mono=True), fill=(255, 255, 255))
    d.text((868, 990), "STEP 2 (Plug In):   (56,000 - 10,000) / (150,000 - 10,000)", font=load_font(20, bold=False, mono=True), fill=(186, 230, 253))
    d.text((868, 1034), "STEP 3 (Compute):   46,000 / 140,000  =  0.3286", font=load_font(20, bold=True, mono=True), fill=(254, 240, 138))
    d.text((868, 1084), "-> Clean aligned monospace/sans typography. NEVER tilt or blur math!", font=load_font(18, bold=True), fill=(52, 211, 153))

    d.rounded_rectangle((844, 1168, PAGE_W - 110, 1476), radius=14, fill=(15, 28, 54), outline=(251, 191, 36), width=2)
    draw_badge(d, 868, 1188, "FINAL PAGE: EXAM SUMMARY ROADMAP NODES", font=load_font(17, bold=True), bg=(251, 191, 36), fg=(11, 13, 18), outline=(251, 191, 36))

    nodes = [
        ("TOPIC 1", "Core Definition\n& Key Formula", 872, 1252),
        ("TOPIC 2", "Architecture /\nComparison", 1094, 1252),
        ("TOPIC 3", "Algorithm Steps\n& Exam Trap", 1316, 1252),
    ]
    for idx, (nt, nb, nx, ny) in enumerate(nodes):
        d.rounded_rectangle((nx, ny, nx + 194, ny + 126), radius=12, fill=(11, 19, 36), outline=(0, 240, 255), width=2)
        d.text((nx + 16, ny + 14), nt, font=load_font(19, bold=True), fill=(254, 240, 138))
        d.text((nx + 16, ny + 48), nb, font=load_font(18), fill=(241, 245, 249))
        if idx < 2:
            d.line([(nx + 194, ny + 63), (nx + 222, ny + 63)], fill=(251, 191, 36), width=4)
    d.text((872, 1408), "Every weekly issue ends with connected HUD recap cards so students", font=load_font(19, bold=True), fill=(241, 245, 249))
    d.text((872, 1436), "can review the entire module in 60 seconds before entering the exam hall!", font=load_font(19), fill=(186, 230, 253))

    # ============================================================
    # SECTION 3: GUEST NPC VISUAL CONTRAST RULES (driven from canon JSON)
    # ============================================================
    draw_rounded_card(d, (46, 1574, PAGE_W - 46, 2278), fill=(255, 255, 255))
    d.text((78, 1600), "3. GUEST NPC DESIGN & VISUAL CONTRAST RULE (1-2 PER MODULE)", font=load_font(32, bold=True), fill=(15, 23, 42))
    draw_wrapped_block(d, 78, 1652, PAGE_W - 156, npcs["visualContrastRule"], load_font(21), (30, 41, 59), line_gap=7)

    positions = [
        (78, 1762, 804, 1995),
        (838, 1762, PAGE_W - 78, 1995),
        (78, 2022, 804, 2248),
        (838, 2022, PAGE_W - 78, 2248),
    ]
    for ex, box in zip(npcs.get("examples", [])[:4], positions):
        x0, y0, x1, y1 = box
        hx = ex.get("hex", "#059669")
        d.rounded_rectangle(box, radius=16, fill=(248, 250, 252), outline=(15, 23, 42), width=3)
        d.rounded_rectangle((x0 + 16, y0 + 18, x0 + 44, y1 - 18), radius=8, fill=hex_to_rgb(hx), outline=(15, 23, 42), width=2)
        d.text((x0 + 66, y0 + 22), ex["npc"], font=load_font(26, bold=True), fill=(15, 23, 42))
        # Dynamic right-pinned badge so Linux/macOS/Windows fonts never clip or collide
        draw_badge_right(
            d,
            x1 - 18,
            y0 + 20,
            f"{ex['module']}  {hx}",
            font=load_font(15, bold=True),
            bg=hex_to_rgb(hx),
            fg=(255, 255, 255),
            outline=(15, 23, 42),
            pad_x=10,
            pad_y=5,
        )
        draw_wrapped_block(d, x0 + 66, y0 + 76, (x1 - x0) - 92, ex["palette"], load_font(20), (51, 65, 85), line_gap=6)

    d.text((54, PAGE_H - 42), "SC-StoryTimes Creator Kit  •  creator-kit/notebooklm-sources/SC-StoryTimes_Cast_Sheet.pdf  •  Page 2 of 2", font=load_font(17), fill=(100, 116, 139))

    selectable_lines = [
        "SC-STORYTIMES ART STYLE, HUD & GUEST NPC SPECIFICATION - PAGE 2 OF 2",
        f"Style Target: {art['styleName']} - {art['summary']}",
        f"Aspect Ratio: {art['aspectRatio']} | Linework: {art['linework']} | Coloring: {art['coloring']}",
        *[f"ALWAYS DO - {lbl}: {txt}" for lbl, txt in always_do],
        *[f"NEVER DO - {lbl}: {txt}" for lbl, txt in never_do],
        f"Speech Bubbles: {art['readabilityRules']['speechBubbles']}",
        f"Exam Keywords: {art['readabilityRules']['examKeywords']}",
        f"HUD Diagrams: {art['readabilityRules']['diagrams']}",
        f"Guest NPC Contrast Rule: {npcs['visualContrastRule']}",
        *[f"Guest NPC Example - {ex['npc']} ({ex['module']}, {ex.get('hex', '')}): {ex['palette']}" for ex in npcs.get("examples", [])],
    ]
    return im, selectable_lines


def _pdf_escape_ascii(text: str) -> str:
    """Convert Unicode punctuation cleanly to PDF WinAnsi/ASCII literal string."""
    replacements = {
        "—": "-",
        "–": "-",
        "•": "*",
        "“": '"',
        "”": '"',
        "’": "'",
        "‘": "'",
        "→": "->",
        "×": "x",
    }
    for k, v in replacements.items():
        text = text.replace(k, v)
    ascii_safe = text.encode("ascii", errors="ignore").decode("ascii")
    return ascii_safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _make_invisible_text_stream(lines: list[str], page_height_pt: float) -> bytes:
    """Build a standard PDF content stream with invisible selectable text (3 Tr)."""
    wrapped_lines: list[str] = []
    for raw in lines:
        words = raw.split()
        if not words:
            continue
        cur = words[0]
        for w in words[1:]:
            if len(cur) + 1 + len(w) <= 105:
                cur = f"{cur} {w}"
            else:
                wrapped_lines.append(cur)
                cur = w
        wrapped_lines.append(cur)

    cmds = [
        "q",
        "BT",
        "3 Tr",  # Invisible text rendering mode (100% selectable/searchable, zero visual overlap)
        "/FCanon 7 Tf",
        f"1 0 0 1 24 {page_height_pt - 24:.2f} Tm",
        "9 TL",
    ]
    for line in wrapped_lines:
        cmds.append(f"({_pdf_escape_ascii(line)}) Tj T*")
    cmds.extend(["ET", "Q"])
    return "\n".join(cmds).encode("ascii")


def build_cast_sheet_pdf(
    page1: Image.Image,
    page1_text: list[str],
    page2: Image.Image,
    page2_text: list[str],
) -> Path:
    """Save 2 crisp visual pages + embedded real selectable text layer (< 2 MB)."""
    NLM_DIR.mkdir(parents=True, exist_ok=True)
    out_pdf = NLM_DIR / "SC-StoryTimes_Cast_Sheet.pdf"

    # Step 1: Render razor-sharp 2-page JPEG-in-PDF via Pillow into memory
    buf = io.BytesIO()
    page1.convert("RGB").save(
        buf,
        format="PDF",
        resolution=200.0,
        save_all=True,
        append_images=[page2.convert("RGB")],
        quality=86,
        optimize=True,
    )
    buf.seek(0)

    # Step 2: Inject real selectable invisible Type1 Helvetica text layer onto each page via pypdf
    reader = PdfReader(buf)
    writer = PdfWriter()

    helvetica_font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
            NameObject("/Encoding"): NameObject("/WinAnsiEncoding"),
        }
    )
    font_ref = writer._add_object(helvetica_font)

    for page, text_lines in zip(reader.pages, (page1_text, page2_text)):
        writer.add_page(page)
        wpage = writer.pages[-1]

        resources = wpage.get("/Resources")
        if resources is None:
            resources = DictionaryObject()
            wpage[NameObject("/Resources")] = resources
        else:
            resources = resources.get_object()

        fonts = resources.get("/Font")
        if fonts is None:
            fonts = DictionaryObject()
            resources[NameObject("/Font")] = fonts
        else:
            fonts = fonts.get_object()
        fonts[NameObject("/FCanon")] = font_ref

        stream_obj = DecodedStreamObject()
        stream_obj.set_data(_make_invisible_text_stream(text_lines, float(wpage.mediabox.height)))
        stream_ref = writer._add_object(stream_obj)

        existing_contents = wpage.get("/Contents")
        if isinstance(existing_contents, ArrayObject):
            existing_contents.append(stream_ref)
        elif existing_contents is not None:
            wpage[NameObject("/Contents")] = ArrayObject([existing_contents, stream_ref])
        else:
            wpage[NameObject("/Contents")] = stream_ref

    writer.add_metadata(
        {
            "/Title": "SC-StoryTimes Official Visual & Character Cast Sheet",
            "/Author": "Nimna (SC-StoryTimes Creator Kit)",
            "/Subject": "Locked Nima & Gimi 2.0 Character Canon, Clean Shonen-Tech Colored Manga Style & Guest NPC Rules",
        }
    )

    with out_pdf.open("wb") as f:
        writer.write(f)
    return out_pdf


def main() -> int:
    if not CANON_JSON.is_file():
        print(f"ERROR: Missing canon file: {CANON_JSON}", file=sys.stderr)
        return 1

    canon = json.loads(CANON_JSON.read_text(encoding="utf-8"))
    face_path, body_path = extract_nima_references()
    gimi_path = ensure_gimi_concept(canon)
    board_path = build_style_board(canon, face_path, body_path, gimi_path)

    p1, p1_text = render_pdf_page_1(canon, face_path, body_path, gimi_path)
    p2, p2_text = render_pdf_page_2(canon)
    pdf_path = build_cast_sheet_pdf(p1, p1_text, p2, p2_text)

    size_kb = pdf_path.stat().st_size / 1024
    verify_reader = PdfReader(str(pdf_path))
    p1_chars = len(verify_reader.pages[0].extract_text() or "")
    p2_chars = len(verify_reader.pages[1].extract_text() or "")

    print(f"OK: nima-locked-face.png   -> {face_path} ({face_path.stat().st_size / 1024:.1f} KB)")
    print(f"OK: nima-locked-body.png   -> {body_path} ({body_path.stat().st_size / 1024:.1f} KB)")
    print(f"OK: gimi-v2-concept.png    -> {gimi_path} ({gimi_path.stat().st_size / 1024:.1f} KB)")
    print(f"OK: cast-and-style-board   -> {board_path} ({board_path.stat().st_size / 1024:.1f} KB)")
    print(
        f"OK: SC-StoryTimes_Cast_Sheet.pdf -> {pdf_path} "
        f"({size_kb:.1f} KB, 2 pages, selectable_text=[p1:{p1_chars} chars, p2:{p2_chars} chars])"
    )
    if size_kb >= 2048:
        print("WARNING: Cast Sheet PDF exceeded 2 MB target!", file=sys.stderr)
        return 1
    if p1_chars < 200 or p2_chars < 200:
        print("WARNING: Selectable PDF text layer looks too short!", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
