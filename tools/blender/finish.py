"""Turns a render into the icon's files: the same margin and soft shadow under the object as the other
icons, a large PNG, the 512 and 256 px WebP files, and a sheet with the real sizes on light and dark; and
the home page's render into its three sizes. Every WebP is kept under its limit in bytes.
Usage: python3 tools/blender/finish.py NAME-render.png OUT_FOLDER/NAME    (needs numpy and Pillow)
       python3 tools/blender/finish.py hero hero-mihrab-render.png OUT_FOLDER/hero-mihrab"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

LARGE = 1024
ICON_SIZES, ICON_MAX = (512, 256), 40_000  # bytes; the owner's limits, 26 Dec 2026
HERO_SIZES, HERO_MAX = ((1600, 900), (800, 450), (400, 225)), 120_000


def webp(im, path, limit):
    """Saves the best quality that stays under the limit, and says what it weighs."""
    for q in (90, 86, 82, 78, 74, 70, 65, 60, 55, 50):
        im.save(path, quality=q, method=6)
        size = Path(path).stat().st_size
        if size < limit:
            print(f"{Path(path).name}: {im.width}x{im.height}, {size / 1000:.1f} KB, quality {q}")
            return
    raise SystemExit(f"{path} is over {limit} bytes")


def hero(render, out):
    im = Image.open(render).convert("RGB")
    for w, h in HERO_SIZES:
        webp(im.resize((w, h), Image.LANCZOS) if im.size != (w, h) else im, f"{out}-{w}.webp", HERO_MAX)


def finish(render, out):
    im = Image.open(render).convert("RGBA")
    im = im.crop(im.getchannel("A").point(lambda v: 255 * (v > 8)).getbbox())
    k = LARGE * 0.93 / max(im.size)
    im = ImageEnhance.Color(im).enhance(1.15)  # a little more colour, for the small sizes
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x, y = (LARGE - im.width) // 2, min(round((LARGE - im.height) * 0.45), LARGE - im.height - 50)  # room for the shadow

    # the shadow follows the object's own lower edge, so a turned object doesn't seem to float
    solid = np.array(im.getchannel("A")) > 128
    last = np.where(solid.any(1))[0][-1]
    shade = np.zeros((LARGE, LARGE), "uint8")
    for col in np.where(solid[int(last - im.height * 0.16) :].any(0))[0]:
        low = y + np.where(solid[:, col])[0][-1]
        shade[max(low - 40, 0) : low + 16, x + col] = 120
    shadow = Image.fromarray(shade, "L").filter(ImageFilter.GaussianBlur(13))
    canvas = Image.new("RGBA", (LARGE, LARGE), (45, 34, 20, 0))
    canvas.putalpha(shadow)
    canvas.alpha_composite(im, (x, y))
    px = np.array(canvas)
    px[px[..., 3] == 0] = (255, 255, 255, 0)
    canvas = Image.fromarray(px, "RGBA")

    canvas.save(f"{out}.png")
    for size in ICON_SIZES:
        webp(canvas.resize((size, size), Image.LANCZOS), f"{out}-{size}.webp", ICON_MAX)
    _sheet(canvas).save(f"{out}-preview.png")


def _sheet(icon):
    """The icon large, then as the home page, the tajweed page and the phone menu show it (3x screen)."""
    w = Image.new("RGB", (1000, 1000), "#FFFDF8")
    ImageDraw.Draw(w).rectangle((0, 500, 1000, 1000), fill="#292C31")
    for top in (0, 500):
        x = 30
        for size in (440, 159, 125, 72):
            i = icon.resize((size, size), Image.LANCZOS)
            w.paste(i, (x, top + (500 - size) // 2), i)
            x += size + 40
    return w


if __name__ == "__main__":
    if sys.argv[1] == "hero":
        hero(sys.argv[2], sys.argv[3])
    else:
        finish(sys.argv[1], sys.argv[2])
