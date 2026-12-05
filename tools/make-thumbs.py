#!/usr/bin/env python3
"""Generate small WebP thumbnails for the guide.

The original portraits and map images are several thousand pixels wide. The
Home page (and later pages) must not load those originals, so this script
writes:

  assets/thumbs/portraits/<name>-sq.webp   480 x 480 square head/shoulders crop
  assets/thumbs/maps/<room>.webp           720 px wide, original aspect ratio

Portrait crop rules: take the alpha bounding box, use a square whose side is
min(bbox width, bbox height), centre it horizontally on the bbox and start at
the bbox top.

Requirements:
    pip install pillow

Usage (from the guide folder):
    python3 tools/make-thumbs.py
    python3 tools/make-thumbs.py --force   # rebuild even when up to date
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:  # pragma: no cover - depends on the local environment
    sys.exit("Pillow is required: pip install pillow")

ROOT = Path(__file__).resolve().parent.parent
ICON_DIR = ROOT / "assets" / "icons"
MAP_DIR = ROOT / "assets" / "maps"
PORTRAIT_OUT = ROOT / "assets" / "thumbs" / "portraits"
MAP_OUT = ROOT / "assets" / "thumbs" / "maps"

PORTRAIT_SIZE = 480
PORTRAIT_QUALITY = 82
MAP_WIDTH = 720
MAP_QUALITY = 80


def needs_build(source: Path, target: Path, force: bool) -> bool:
    if force or not target.exists():
        return True
    return source.stat().st_mtime > target.stat().st_mtime


def portrait_name(filename: str) -> str:
    stem = Path(filename).stem
    prefix = "spr_picture_"
    return stem[len(prefix):] if stem.startswith(prefix) else stem


def make_portrait(source: Path, target: Path) -> None:
    with Image.open(source) as image:
        rgba = image.convert("RGBA")
        alpha = rgba.getchannel("A")
        bbox = alpha.getbbox()
        if bbox is None:
            raise ValueError("image has no opaque pixels")
        left, top, right, bottom = bbox
        width = right - left
        height = bottom - top
        side = min(width, height)
        crop_left = left + (width - side) // 2
        crop_top = top
        cropped = rgba.crop((crop_left, crop_top, crop_left + side, crop_top + side))
        resized = cropped.resize((PORTRAIT_SIZE, PORTRAIT_SIZE), Image.Resampling.LANCZOS)
        resized.save(target, "WEBP", quality=PORTRAIT_QUALITY, method=6)


def make_map(source: Path, target: Path) -> None:
    with Image.open(source) as image:
        rgba = image.convert("RGBA")
        width, height = rgba.size
        new_height = max(1, round(height * MAP_WIDTH / width))
        resized = rgba.resize((MAP_WIDTH, new_height), Image.Resampling.LANCZOS)
        resized.save(target, "WEBP", quality=MAP_QUALITY, method=6)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="rebuild every thumbnail")
    args = parser.parse_args()

    PORTRAIT_OUT.mkdir(parents=True, exist_ok=True)
    MAP_OUT.mkdir(parents=True, exist_ok=True)

    built = skipped = 0
    for source in sorted(ICON_DIR.glob("spr_picture_*.png")):
        target = PORTRAIT_OUT / f"{portrait_name(source.name)}-sq.webp"
        if not needs_build(source, target, args.force):
            skipped += 1
            continue
        make_portrait(source, target)
        built += 1
        print(f"portrait {source.name} -> {target.relative_to(ROOT)}")

    for source in sorted(MAP_DIR.glob("*.png")):
        target = MAP_OUT / f"{source.stem}.webp"
        if not needs_build(source, target, args.force):
            skipped += 1
            continue
        make_map(source, target)
        built += 1
        print(f"map      {source.name} -> {target.relative_to(ROOT)}")

    print(f"Done: {built} written, {skipped} up to date.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
