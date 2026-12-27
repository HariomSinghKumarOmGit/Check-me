#!/usr/bin/env python3
"""
Clean gallery-grade image framer (Python + Pillow) — ZERO badges or pill tags.

Modes:
  - Default (hero card): unobstructed artwork framed in a dark matte border
    with a crisp headline, optional one-line note, date, and quiet handle.
  - --clean (secondary carousel slides / live stream stills): pure artwork
    with subtle rounded corners and hairline border, zero text overlays.
"""

from __future__ import annotations

import argparse
import io
import os
import random
import textwrap
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps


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
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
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


def add_subtle_grain(img: Image.Image, strength: int = 4) -> Image.Image:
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
    return add_subtle_grain(grad.resize((w, h), Image.Resampling.BILINEAR), strength=4)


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
    bg_top = hex_to_rgb(args.bg_top, (12, 14, 20))
    bg_bot = hex_to_rgb(args.bg_bot, (20, 24, 34))

    canvas = build_background((canvas_w, canvas_h), bg_top, bg_bot).convert("RGBA")

    margin = 22
    frame_layer = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    fd = ImageDraw.Draw(frame_layer)
    fd.rounded_rectangle(
        (margin, margin, canvas_w - margin, canvas_h - margin),
        radius=22,
        fill=(14, 16, 22, 235),
        outline=(255, 255, 255, 28),
        width=1,
    )
    canvas = Image.alpha_composite(canvas, frame_layer)

    art_pad = 16 if args.clean else 18
    art_x = margin + art_pad
    art_y = margin + art_pad
    art_w = canvas_w - 2 * (margin + art_pad)
    art_h = (canvas_h - 2 * (margin + art_pad)) if args.clean else 492

    src = Image.open(args.input).convert("RGB")
    art = ImageOps.fit(src, (art_w, art_h), method=Image.Resampling.LANCZOS, centering=(0.5, 0.45))
    # Gentle sharpening + crispness polish (keeps lines razor clean without halos)
    art = art.filter(ImageFilter.UnsharpMask(radius=1.2, percent=85, threshold=3))
    art = ImageEnhance.Sharpness(art).enhance(1.12)
    art = ImageEnhance.Contrast(art).enhance(1.04)

    shadow = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((art_x, art_y + 6, art_x + art_w, art_y + art_h + 6), radius=14, fill=(0, 0, 0, 120))
    shadow = shadow.filter(ImageFilter.GaussianBlur(12))
    canvas = Image.alpha_composite(canvas, shadow)

    canvas.paste(art.convert("RGBA"), (art_x, art_y), rounded_mask((art_w, art_h), 14))

    ui = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(ui)
    draw.rounded_rectangle((art_x, art_y, art_x + art_w, art_y + art_h), radius=14, outline=(255, 255, 255, 32), width=1)

    if not args.clean:
        font_headline = load_font(FONT_CANDIDATES_BOLD, 28)
        font_sub = load_font(FONT_CANDIDATES_REG, 17)
        font_meta = load_font(FONT_CANDIDATES_MONO, 14)

        meta_y = art_y + art_h + 22
        # Quiet accent hairline bar on the left — NO pill badges anywhere
        draw.rounded_rectangle((art_x, meta_y + 2, art_x + 3, meta_y + 66), radius=2, fill=(accent[0], accent[1], accent[2], 230))

        text_x = art_x + 18
        headline = textwrap.shorten((args.headline or "Daily Build Log").strip(), width=54, placeholder="…")
        draw.text((text_x, meta_y), headline, font=font_headline, fill=(246, 246, 248, 255))

        sub = (args.subtext or "").strip()
        if sub:
            sub_line = textwrap.shorten(sub, width=88, placeholder="…")
            sub_line = sub_line.replace(".…", "…").replace("..", ".")
            draw.text((text_x, meta_y + 42), sub_line, font=font_sub, fill=(166, 172, 186, 255))

        right_x = art_x + art_w
        date_txt = (args.date or "").strip()
        handle_txt = (args.footer_left or "@Daiylogs").strip()
        if date_txt:
            draw.text((right_x, meta_y + 14), date_txt, font=font_meta, fill=(214, 218, 226, 255), anchor="rm")
        if handle_txt:
            draw.text((right_x, meta_y + 50), handle_txt, font=font_meta, fill=(136, 142, 156, 255), anchor="rm")

    canvas = Image.alpha_composite(canvas, ui)
    save_optimized_jpeg(canvas, Path(args.output))
    print(f"POLISHED_OK {args.output} {canvas.width}x{canvas.height} clean={args.clean}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--output", required=True)
    ap.add_argument("--headline", default="Daily Build Log")
    ap.add_argument("--subtext", default="")
    ap.add_argument("--date", default="")
    ap.add_argument("--footer-left", default="@Daiylogs")
    ap.add_argument("--accent", default="#d97706")
    ap.add_argument("--bg-top", default="#0f172a")
    ap.add_argument("--bg-bot", default="#1e293b")
    ap.add_argument("--clean", action="store_true", help="Pure framed artwork with zero text overlays")
    polish_card(ap.parse_args())


if __name__ == "__main__":
    main()
