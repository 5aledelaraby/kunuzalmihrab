"""The share card of each surah: one ground made in Blender, and the name, number and count written by this script.
First the ground:   python tools/blender/make_hero.py OUT_FOLDER --card
Then the cards:     python tools/blender/make_cards.py OUT_FOLDER SURAHS.json [--only 18,36]     (needs Pillow with raqm)
SURAHS.json is data/quran/surahs.json of the site: number, nameArabic, versesCount, revelationPlace.
Writes surah-NUMBER.jpg, 1200x630, each under 150 KB. A card carries no Quran text, only the surah's name."""
import argparse
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from palette import COLOR as C

ROOT = Path(__file__).resolve().parents[2]
FONT = ROOT / "apps/website/src/assets/fonts/plex-arabic-600.woff2"
LOGO = Path(__file__).resolve().parent / "logo-ar-dark.png"
LIMIT = 150_000  # bytes; the owner's limit, 26 Dec 2026
X0, X1 = 610, 1140  # the calm part of the ground

arabic = lambda n: str(n).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))  # noqa: E731


def verses(n):
    """Three to ten take the plural, and so do 103 to 110; the rest take the singular."""
    return f"{arabic(n)} {'آيات' if 3 <= n % 100 <= 10 else 'آية'}"


def _font(size):
    return ImageFont.truetype(str(FONT), size)


def _text(d, xy, words, size, colour, anchor="rs"):
    d.text(xy, words, font=_font(size), fill=colour, anchor=anchor, direction="rtl", language="ar")


def card(ground, logo, surah):
    big = 2  # drawn twice as large, for clean edges
    im = ground.resize((1200 * big, 630 * big), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    right = X1 * big
    lw = 300 * big
    lg = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
    im.paste(lg, (right - lw, 52 * big), lg)

    _text(d, (right, 246 * big), "سورة", 58 * big, "#C9D8FF")
    name, size = surah["nameArabic"], 178
    while size > 90 and _font(size * big).getlength(name, direction="rtl", language="ar") > (X1 - X0) * big:
        size -= 2
    _text(d, (right, 418 * big), name, size * big, "#FFFFFF")

    # the number in a gold star, then the place and the count
    cx, cy, rad = right - 44 * big, 530 * big, 46 * big
    star = [(cx + (rad if i % 2 == 0 else rad * 0.8) * math.cos(math.pi * i / 8), cy + (rad if i % 2 == 0 else rad * 0.8) * math.sin(math.pi * i / 8)) for i in range(16)]
    d.polygon(star, fill=C["gold"])
    _text(d, (cx, cy + 2 * big), arabic(surah["number"]), (40 if surah["number"] < 100 else 32) * big, "#0B1440", "mm")
    place = "مكية" if surah["revelationPlace"] == "makkah" else "مدنية"
    _text(d, (cx - 66 * big, cy + 2 * big), f"{place}، {verses(surah['versesCount'])}", 44 * big, "#FFFFFF", "rm")
    return im.resize((1200, 630), Image.LANCZOS)


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("out", type=Path)
    args.add_argument("surahs", type=Path)
    args.add_argument("--only", help="numbers with commas between them")
    a = args.parse_args()
    only = {int(n) for n in a.only.split(",")} if a.only else None
    ground, logo = Image.open(a.out / "card-ground-render.png").convert("RGB"), Image.open(LOGO).convert("RGBA")
    for s in json.loads(a.surahs.read_text("utf-8")):
        if only and s["number"] not in only:
            continue
        im, path = card(ground, logo, s), a.out / f"surah-{s['number']}.jpg"
        for q in (90, 86, 82, 78, 72):
            im.save(path, quality=q, optimize=True, progressive=True)
            if path.stat().st_size < LIMIT:
                break
        else:
            raise SystemExit(f"{path} is over {LIMIT} bytes")
        print(f"{path.name}: {path.stat().st_size / 1000:.1f} KB, quality {q}")
