#!/usr/bin/env python3
"""Generate small WebP thumbnails for the guide.

The original portraits and map images are several thousand pixels wide. The
Home page (and later pages) must not load those originals, so this script
writes:

  assets/thumbs/portraits/<name>-sq.webp   480 x 480 square head/shoulders crop
  assets/thumbs/portraits/<name>-hero.webp 840 x 1050 (4:5) upper-body hero crop
  assets/thumbs/maps/<room>.webp           720 px wide, original aspect ratio
  assets/thumbs/maps/<room>-md.webp        <=1600 px wide, for the inline map viewer
  assets/thumbs/maps/<area>-card.webp      604 x 300 card preview crop
  assets/thumbs/maps/card-crops.json       card crop fractions of the source map
  assets/thumbs/maps/card-crops.js         card crop fractions for the static page

Portrait crop rules: take the alpha bounding box, use a square whose side is
min(bbox width, bbox height), centre it horizontally on the bbox and start at
the bbox top. The hero crop uses a 4:5 box: the character fills about 76% of
the width, centred on the bbox, with a 2.5% gap above the head. Transparent
padding is added when the box reaches outside the source image.

Requirements:
    pip install pillow

Usage (from the guide folder):
    python3 tools/make-thumbs.py
    python3 tools/make-thumbs.py --force   # rebuild even when up to date
"""

from __future__ import annotations

import argparse
import json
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
HERO_WIDTH = 840
HERO_HEIGHT = 1050
HERO_QUALITY = 82
HERO_FILL = 0.76
HERO_TOP_GAP = 0.025
MAP_WIDTH = 720
MAP_QUALITY = 80
MAP_MD_WIDTH = 1600
MAP_MD_QUALITY = 82
CARD_WIDTH = 604
CARD_HEIGHT = 300
CARD_QUALITY = 80
CARD_CROP_LEFT = 0.03
CARD_CROP_RIGHT = 0.10
CARD_CROP_TOP = 0.06
CARD_CROP_EDGE = 0.03
CARD_CHEST_MARGIN = 0.04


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


def make_hero(source: Path, target: Path) -> None:
    with Image.open(source) as image:
        rgba = image.convert("RGBA")
        alpha = rgba.getchannel("A")
        bbox = alpha.getbbox()
        if bbox is None:
            raise ValueError("image has no opaque pixels")
        left, top, right, _bottom = bbox
        width = right - left
        # Keep the same breathing room as the design: the character fills about
        # three quarters of the 4:5 hero width, with a small gap above the head.
        crop_width = max(1, round(width / HERO_FILL))
        crop_height = round(crop_width * 5 / 4)
        crop_left = left + (width - crop_width) // 2
        crop_top = top - round(crop_height * HERO_TOP_GAP)
        pad_left = max(0, -crop_left)
        pad_right = max(0, crop_left + crop_width - rgba.width)
        pad_top = max(0, -crop_top)
        pad_bottom = max(0, crop_top + crop_height - rgba.height)
        canvas = Image.new("RGBA", (rgba.width + pad_left + pad_right, rgba.height + pad_top + pad_bottom), (0, 0, 0, 0))
        canvas.paste(rgba, (pad_left, pad_top))
        crop_left += pad_left
        crop_top += pad_top
        cropped = canvas.crop((crop_left, crop_top, crop_left + crop_width, crop_top + crop_height))
        resized = cropped.resize((HERO_WIDTH, HERO_HEIGHT), Image.Resampling.LANCZOS)
        resized.save(target, "WEBP", quality=HERO_QUALITY, method=6)


def make_map(source: Path, target: Path) -> None:
    with Image.open(source) as image:
        rgba = image.convert("RGBA")
        width, height = rgba.size
        new_height = max(1, round(height * MAP_WIDTH / width))
        resized = rgba.resize((MAP_WIDTH, new_height), Image.Resampling.LANCZOS)
        resized.save(target, "WEBP", quality=MAP_QUALITY, method=6)


def make_map_md(source: Path, target: Path) -> None:
    with Image.open(source) as image:
        rgba = image.convert("RGBA")
        width, height = rgba.size
        out_width = min(MAP_MD_WIDTH, width)
        out_height = max(1, round(height * out_width / width))
        resized = rgba.resize((out_width, out_height), Image.Resampling.LANCZOS)
        resized.save(target, "WEBP", quality=MAP_MD_QUALITY, method=6)


def load_json(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def find_card_area() -> dict | None:
    """Return the first map area with at least two chests and an image."""
    chest_data = load_json(ROOT / "data" / "chests.json")
    map_data = load_json(ROOT / "data" / "maps.json")
    for group in chest_data.get("records", []):
        chests = [chest for chest in group.get("chests", []) if chest.get("position")]
        if len(chests) < 2:
            continue
        area_id = group.get("room")
        for map_record in map_data.get("records", []):
            for area in map_record.get("areas", []):
                image = area.get("image") or {}
                if area.get("id") == area_id and image.get("path"):
                    return {
                        "id": area_id,
                        "image": image["path"],
                        "size": area.get("size") or group.get("size"),
                        "chests": chests,
                    }
    return None


def card_crop(width: int, height: int, chests: list[dict]) -> dict:
    """Choose a 2:1 crop that hides the legend and keeps the low chests."""
    left = round(CARD_CROP_LEFT * width)
    crop_width = round((1 - CARD_CROP_LEFT - CARD_CROP_RIGHT) * width)
    crop_height = round(crop_width / 2)
    max_chest_y = max(
        max(0.0, min(1.0, float(chest["position"]["y"]) / height))
        for chest in chests
    )
    top = round(max_chest_y * height + CARD_CHEST_MARGIN * height - crop_height)
    top = max(round(CARD_CROP_TOP * height), top)
    top = min(top, round((1 - CARD_CROP_EDGE) * height) - crop_height)
    top = max(0, top)
    return {
        "x": left,
        "y": top,
        "w": crop_width,
        "h": crop_height,
    }


def make_card(source: Path, target: Path, crop: dict) -> dict:
    with Image.open(source) as image:
        rgba = image.convert("RGB")
        width, height = rgba.size
        box = (crop["x"], crop["y"], crop["x"] + crop["w"], crop["y"] + crop["h"])
        resized = rgba.crop(box).resize((CARD_WIDTH, CARD_HEIGHT), Image.Resampling.LANCZOS)
        resized.save(target, "WEBP", quality=CARD_QUALITY, method=6)
        return {
            "x": round(crop["x"] / width, 6),
            "y": round(crop["y"] / height, 6),
            "w": round(crop["w"] / width, 6),
            "h": round(crop["h"] / height, 6),
        }


def write_if_changed(path: Path, text: str) -> None:
    if path.exists() and path.read_text(encoding="utf-8") == text:
        return
    path.write_text(text, encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="rebuild every thumbnail")
    args = parser.parse_args()

    PORTRAIT_OUT.mkdir(parents=True, exist_ok=True)
    MAP_OUT.mkdir(parents=True, exist_ok=True)

    built = skipped = 0
    for source in sorted(ICON_DIR.glob("spr_picture_*.png")):
        name = portrait_name(source.name)
        target = PORTRAIT_OUT / f"{name}-sq.webp"
        if not needs_build(source, target, args.force):
            skipped += 1
        else:
            make_portrait(source, target)
            built += 1
            print(f"portrait {source.name} -> {target.relative_to(ROOT)}")
        hero = PORTRAIT_OUT / f"{name}-hero.webp"
        if not needs_build(source, hero, args.force):
            skipped += 1
            continue
        make_hero(source, hero)
        built += 1
        print(f"hero     {source.name} -> {hero.relative_to(ROOT)}")

    for source in sorted(MAP_DIR.glob("*.png")):
        target = MAP_OUT / f"{source.stem}.webp"
        if needs_build(source, target, args.force):
            make_map(source, target)
            built += 1
            print(f"map      {source.name} -> {target.relative_to(ROOT)}")
        else:
            skipped += 1
        md_target = MAP_OUT / f"{source.stem}-md.webp"
        if needs_build(source, md_target, args.force):
            make_map_md(source, md_target)
            built += 1
            print(f"map-md   {source.name} -> {md_target.relative_to(ROOT)}")
        else:
            skipped += 1

    area = find_card_area()
    if area:
        source = ROOT / area["image"]
        target = MAP_OUT / f"{area['id']}-card.webp"
        with Image.open(source) as image:
            source_width, source_height = image.size
        crop = card_crop(source_width, source_height, area["chests"])
        fractions = make_card(source, target, crop)
        built += 1
        print(f"card     {source.name} -> {target.relative_to(ROOT)}")
        payload = {area["id"]: fractions}
        text = json.dumps(payload, indent=2, sort_keys=True) + "\n"
        write_if_changed(MAP_OUT / "card-crops.json", text)
        script = "window.GUIDE = window.GUIDE || {};\nwindow.GUIDE.cardCrops = " + json.dumps(payload, indent=2, sort_keys=True) + ";\n"
        write_if_changed(MAP_OUT / "card-crops.js", script)

    print(f"Done: {built} written, {skipped} up to date.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
