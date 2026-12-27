#!/usr/bin/env python3
"""
Minimal editorial card framer for Pollinations.ai artwork (Python + Pillow).

Wraps a generated image in a clean matte gallery frame with rounded corners,
subtle drop shadow, accent rule, crisp header/footer typography, and delicate
film grain — zero neon slop, works identically on macOS and Ubuntu CI.
"""

from __future__ import annotations

import argparse
import io
import os
import random
import textwrap
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps


FONT_CANDIDATES_BOLD = [
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
]

FONT_CANDIDATES_REG = [
    "/System/Library/Fonts/Supplemental/Arial.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
]

FONT_CANDIDATES_MONO = [
    "/System/Library/Fonts/Supplemental/Courier New Bold.ttf",
    "/System/Library/Fonts/Menlo.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf",
]


def load_font(candidates: list[str], size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def hex_to_rgb(hex_color: str, fallback: tuple[int, int, int] = (217, 119, 6)) -> tuple[int, int, int]:
    s = (hex_color or "").strip().lstrip("#")
    if len(s) == 6:
        try:
            return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))
        except ValueError:
            pass
    return fallback


def rounded_mask(size: tuple[int, int], radius: int) -> Image.Image:
    w, h = size
    scale = 2
    mask = Image.new("L", (w * scale, h * scale), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle((0, 0, w * scale, h * scale), radius=radius * scale, fill=255)
    return mask.resize(size, Image.Resampling.LANCZOS)


def add_subtle_grain(img: Image.Image, strength: int = 8) -> Image.Image:
    rng = random.Random(42)
    gw, gh = max(1, img.width // 3), max(1, img.height // 3)
    noise = bytes(128 + rng.randint(-strength, strength) for _ in range(gw * gh))
    grain_l = Image.frombytes("L", (gw, gh), noise).resize(img.size, Image.Resampling.BILINEAR)
    grain_rgb = Image.merge("RGB", (grain_l, grain_l, grain_l))
    return ImageChops.overlay(img.convert("RGB"), grain_rgb) if hasattr(ImageChops, "overlay") else img


def build_background(size: tuple[int, int], top_rgb: tuple[int, int, int], bot_rgb: tuple[int, int, int]) -> Image.Image:
    w, h = size
    grad = Image.new("RGB", (1, h))
    px = grad.load()
    for y in range(h):
        t = y / max(1, h - 1)
        px[0, y] = (
            int(top_rgb[0] + (bot_rgb[0] - top_rgb[0]) * t),
            int(top_rgb[1] + (bot_rgb[1] - top_rgb[1]) * t),
            int(top_rgb[2] + (bot_rgb[2] - top_rgb[2]) * t),
        )
    bg = grad.resize((w, h), Image.Resampling.BILINEAR)
    # Soft corner glow from top-right
    return add_subtle_grain(bg, strength=5)


def save_optimized_jpeg(img: Image.Image, out_path: Path, max_bytes: int = 920_000) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if out_path.suffix.lower() == ".png":
        img.save(out_path, format="PNG", optimize=True)
        return
    rgb = img.convert("RGB")
    for q in (92, 86, 80, 74, 68):
        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=q, optimize=True, progressive=True)
        if buf.tell() <= max_bytes or q == 68:
            out_path.write_bytes(buf.getvalue())
            return


def polish_card(args: argparse.Namespace) -> None:
    canvas_w, canvas_h = (1200, 675)
    accent = hex_to_rgb(args.accent, (217, 119, 6))
    bg_top = hex_to_rgb(args.bg_top, (14, 16, 22))
    bg_bot = hex_to_rgb(args.bg_bot, (22, 26, 36))

    canvas = build_background((canvas_w, canvas_h), bg_top, bg_bot).convert("RGBA")

    # Outer gallery card surface (drawn with alpha_composite for true translucency)
    margin = 26
    frame_rect = (margin, margin, canvas_w - margin, canvas_h - margin)
    frame_layer = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    fd = ImageDraw.Draw(frame_layer)
    fd.rounded_rectangle(
        frame_rect,
        radius=26,
        fill=(14, 16, 22, 235),
        outline=(255, 255, 255, 34),
        width=1,
    )
    canvas = Image.alpha_composite(canvas, frame_layer)

    # Artwork area (top ~65% inside frame so typography stays clean underneath)
    art_pad = 22
    art_x = margin + art_pad
    art_y = margin + art_pad
    art_w = canvas_w - 2 * (margin + art_pad)
    art_h = 438

    src = Image.open(args.input).convert("RGB")
    art = ImageOps.fit(src, (art_w, art_h), method=Image.Resampling.LANCZOS, centering=(0.5, 0.45))

    # Soft shadow under artwork
    shadow = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((art_x, art_y + 8, art_x + art_w, art_y + art_h + 8), radius=18, fill=(0, 0, 0, 140))
    shadow = shadow.filter(ImageFilter.GaussianBlur(16))
    canvas = Image.alpha_composite(canvas, shadow)

    # Paste rounded artwork
    mask = rounded_mask((art_w, art_h), 18)
    canvas.paste(art.convert("RGBA"), (art_x, art_y), mask)

    # Overlay layer for true alpha hairline border + pills + badges
    ui = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(ui)
    draw.rounded_rectangle((art_x, art_y, art_x + art_w, art_y + art_h), radius=18, outline=(255, 255, 255, 38), width=1)

    font_mono = load_font(FONT_CANDIDATES_MONO, 14)
    font_eyebrow = load_font(FONT_CANDIDATES_MONO, 13)
    font_headline = load_font(FONT_CANDIDATES_BOLD, 30)
    font_sub = load_font(FONT_CANDIDATES_REG, 17)
    font_footer = load_font(FONT_CANDIDATES_MONO, 14)

    # Top-left minimal frosted pill badge on artwork
    pill_text = (args.eyebrow or "DAILYLOGS · AI ART").upper()[:36]
    pb = draw.textbbox((0, 0), pill_text, font=font_mono)
    pw = pb[2] - pb[0]
    pill_h = 34
    pill_x, pill_y = art_x + 18, art_y + 18
    pill_mid_y = pill_y + pill_h // 2
    draw.rounded_rectangle(
        (pill_x, pill_y, pill_x + pw + 42, pill_y + pill_h),
        radius=999,
        fill=(10, 12, 16, 200),
        outline=(accent[0], accent[1], accent[2], 150),
        width=1,
    )
    draw.ellipse((pill_x + 13, pill_mid_y - 3, pill_x + 19, pill_mid_y + 3), fill=(accent[0], accent[1], accent[2], 255))
    draw.text((pill_x + 28, pill_mid_y), pill_text, font=font_mono, fill=(244, 244, 246, 255), anchor="lm")

    # Footer metadata strip below artwork
    meta_y = art_y + art_h + 24
    draw.rounded_rectangle((art_x, meta_y + 2, art_x + 4, meta_y + 98), radius=2, fill=(accent[0], accent[1], accent[2], 255))

    text_x = art_x + 20
    raw_head = (args.headline or "Daily Build Log").strip()
    head_lines = textwrap.wrap(raw_head, width=42)[:2]
    cur_y = meta_y + 1
    for line in head_lines:
        draw.text((text_x, cur_y), line, font=font_headline, fill=(246, 246, 248, 255))
        cur_y += 37

    raw_sub = (args.subtext or "Building in public · consistent daily systems").strip()
    sub_line = textwrap.shorten(raw_sub, width=84, placeholder="…")
    draw.text((text_x, max(cur_y + 10, meta_y + 72)), sub_line, font=font_sub, fill=(172, 178, 192, 255))

    # Right column: date + translucent accent badge + handle
    right_x = art_x + art_w
    date_txt = (args.date or "").strip()
    badge_txt = (args.badge or "pollinations.ai").upper()
    handle_txt = (args.footer_left or "@Daiylogs").strip()

    draw.text((right_x, meta_y + 8), date_txt, font=font_footer, fill=(224, 226, 232, 255), anchor="rm")

    bb = draw.textbbox((0, 0), badge_txt, font=font_eyebrow)
    bw = bb[2] - bb[0]
    badge_h = 28
    bx1 = right_x - bw - 26
    by1 = meta_y + 34
    draw.rounded_rectangle(
        (bx1, by1, right_x, by1 + badge_h),
        radius=999,
        fill=(accent[0], accent[1], accent[2], 42),
        outline=(accent[0], accent[1], accent[2], 165),
        width=1,
    )
    draw.text((bx1 + (right_x - bx1) // 2, by1 + badge_h // 2), badge_txt, font=font_eyebrow, fill=(246, 248, 252, 255), anchor="mm")

    draw.text((right_x, meta_y + 83), handle_txt, font=font_footer, fill=(142, 148, 162, 255), anchor="rm")

    canvas = Image.alpha_composite(canvas, ui)
    save_optimized_jpeg(canvas, Path(args.output))
    print(f"POLISHED_OK {args.output} {canvas.width}x{canvas.height}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--output", required=True)
    ap.add_argument("--eyebrow", default="DAILYLOGS")
    ap.add_argument("--headline", default="Daily Build Log")
    ap.add_argument("--subtext", default="")
    ap.add_argument("--badge", default="POLLINATIONS.AI")
    ap.add_argument("--date", default="")
    ap.add_argument("--footer-left", default="@Daiylogs")
    ap.add_argument("--accent", default="#d97706")
    ap.add_argument("--bg-top", default="#0f172a")
    ap.add_argument("--bg-bot", default="#1e293b")
    polish_card(ap.parse_args())


if __name__ == "__main__":
    main()
