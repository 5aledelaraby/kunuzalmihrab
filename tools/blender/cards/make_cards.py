"""The share card of each surah: the logo's carved stone on the site's emerald, with the surah's name, number, place and
count. A card carries no Quran text.
Usage: python tools/blender/cards/make_cards.py OUT_FOLDER SURAHS.json [--only 18,36]     (needs numpy, and Pillow with raqm)
SURAHS.json is data/quran/surahs.json of the site: number, nameArabic, versesCount, revelationPlace.
Writes surah-NUMBER.jpg, 1200x630, each under 120 KB. mark.webp and mark-shadow.webp are the logo's own render in Blender."""
import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
FONT = str(HERE.parents[2] / "apps/website/src/assets/fonts/plex-arabic-600.woff2")
LIMIT = 120_000  # bytes; as the owner set it for these cards on 23 Dec 2026
BIG = 2  # drawn twice as large, for clean edges
W, H = 1200 * BIG, 630 * BIG
RIGHT, LEFT = 1130 * BIG, 600 * BIG  # the edges of the words
EMERALD = ((0, "#1AAC95"), (0.30, "#0E8A79"), (0.66, "#086B5F"), (1, "#05514A"))
WORDS = dict(direction="rtl", language="ar")

arabic = lambda n: str(n).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))  # noqa: E731
font = lambda size: ImageFont.truetype(FONT, size * BIG)  # noqa: E731


def verses(n):
    """Three to ten take the plural, and so do 103 to 110; the rest take the singular."""
    return f"{arabic(n)} {'آيات' if 3 <= n % 100 <= 10 else 'آية'}"


def ground():
    """Emerald, brightest behind the stone and deep at the far corner, with the logo's mark and name on it."""
    y, x = np.mgrid[0:H, 0:W]
    far = np.clip(np.hypot((x / W - 0.24) * 1.55, y / H - 0.34) / 1.12, 0, 1)
    rgb = [[int(c[i : i + 2], 16) for i in (1, 3, 5)] for _, c in EMERALD]
    out = np.stack([np.interp(far, [s for s, _ in EMERALD], [c[i] for c in rgb]) for i in range(3)], -1)
    out += np.random.default_rng(3).normal(0, 1.1, (H, W, 1))  # keeps the colour from showing steps
    im = Image.fromarray(np.clip(out, 0, 255).astype("uint8")).convert("RGBA")
    mark, shadow = (Image.open(HERE / f"{n}.webp").convert("RGBA") for n in ("mark", "mark-shadow"))
    x0, y0, x1, y1 = mark.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
    k = 478 * BIG / (y1 - y0)
    at = (round(310 * BIG - (x0 + x1) / 2 * k), round(318 * BIG - (y0 + y1) / 2 * k))
    for part in (shadow, mark):
        layer = Image.new("RGBA", im.size)
        layer.paste(part.resize((round(mark.width * k),) * 2, Image.LANCZOS), at)
        im = Image.alpha_composite(im, layer)
    name = Image.open(HERE / "name.webp").convert("RGBA")
    wide = 250 * BIG
    im.alpha_composite(name.resize((wide, round(name.height * wide / name.width)), Image.LANCZOS), (RIGHT - wide, 56 * BIG))
    return im.convert("RGB")


def star(rad):
    """An eight-pointed star with smooth edges and slightly soft points, as a mask."""
    fine, soft = 8, 0.05 * rad
    side, r = 2 * rad * fine, (rad - soft - 1) * fine
    pts = []
    for i in range(16):
        q, a = (r if i % 2 == 0 else r * 0.765), math.pi * i / 8
        pts.append((side / 2 + q * math.cos(a), side / 2 + q * math.sin(a)))
    m = Image.new("L", (side, side))
    d, w = ImageDraw.Draw(m), soft * fine
    d.polygon(pts, fill=255)
    d.line([*pts, *pts[:2]], fill=255, width=round(2 * w))
    for x, y in pts:
        d.ellipse((x - w, y - w, x + w, y + w), fill=255)
    return m.resize((2 * rad,) * 2, Image.BOX)


def card(base, surah):
    im = base.copy()
    d = ImageDraw.Draw(im)
    d.text((RIGHT, 262 * BIG), "سورة", font=font(54), fill="#BFE9E0", anchor="rs", **WORDS)
    name, size = surah["nameArabic"], 176
    while font(size).getlength(name, **WORDS) > RIGHT - LEFT:
        size -= 2
    ink = d.textbbox((0, 0), name, font=font(size), anchor="rs", **WORDS)  # the letters themselves end on the right line
    d.text((RIGHT - ink[2], 424 * BIG), name, font=font(size), fill="#FFFFFF", anchor="rs", **WORDS)
    # the number in a gold star, then the place and the count
    cx, cy, rad = RIGHT - 46 * BIG, 532 * BIG, 47 * BIG
    im.paste(Image.new("RGB", (2 * rad,) * 2, "#F7AC1F"), (cx - rad, cy - rad), star(rad))
    d.text((cx, cy + 2 * BIG), arabic(surah["number"]), font=font(40 if surah["number"] < 100 else 32), fill="#04332E", anchor="mm", **WORDS)
    place = "مكية" if surah["revelationPlace"] == "makkah" else "مدنية"
    d.text((cx - 70 * BIG, cy + 2 * BIG), f"{place}، {verses(surah['versesCount'])}", font=font(42), fill="#FFFFFF", anchor="rm", **WORDS)
    return im.resize((1200, 630), Image.LANCZOS)


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("out", type=Path)
    args.add_argument("surahs", type=Path)
    args.add_argument("--only", help="numbers with commas between them")
    a = args.parse_args()
    only = {int(n) for n in a.only.split(",")} if a.only else None
    a.out.mkdir(parents=True, exist_ok=True)
    base = ground()
    for s in json.loads(a.surahs.read_text("utf-8")):
        if only and s["number"] not in only:
            continue
        im, path = card(base, s), a.out / f"surah-{s['number']}.jpg"
        for q in (92, 88, 84, 80, 76):
            im.save(path, quality=q, optimize=True, progressive=True, subsampling=0 if q > 88 else 2)
            if path.stat().st_size < LIMIT:
                break
        else:
            raise SystemExit(f"{path} is over {LIMIT} bytes")
        print(f"{path.name}: {path.stat().st_size / 1000:.1f} KB, quality {q}")
