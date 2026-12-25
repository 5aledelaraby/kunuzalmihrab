"""Turns a render into the icon's files: the same margin and soft shadow under the object as the other
icons, a large PNG, the site's 160 px WebP, and a sheet with the real sizes on light and dark.
Usage: python3 tools/blender/finish.py NAME-render.png OUT_FOLDER/NAME    (needs numpy and Pillow)"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LARGE, SITE = 1024, 160


def finish(render, out):
    im = Image.open(render).convert("RGBA")
    im = im.crop(im.getchannel("A").point(lambda v: 255 * (v > 8)).getbbox())
    k = LARGE * 0.85 / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x, y = (LARGE - im.width) // 2, round((LARGE - im.height) * 0.45)

    solid = np.array(im.getchannel("A")) > 128
    last = np.where(solid.any(1))[0][-1]
    foot = np.where(solid[int(last - im.height * 0.16) : last + 1].any(0))[0]
    shadow = Image.new("L", (LARGE, LARGE), 0)
    ImageDraw.Draw(shadow).ellipse((x + foot[0] + 10, y + last - 62, x + foot[-1] - 10, y + last + 18), fill=85)
    canvas = Image.new("RGBA", (LARGE, LARGE), (45, 34, 20, 0))
    canvas.putalpha(shadow.filter(ImageFilter.GaussianBlur(17)))
    canvas.alpha_composite(im, (x, y))
    px = np.array(canvas)
    px[px[..., 3] == 0] = (255, 255, 255, 0)
    canvas = Image.fromarray(px, "RGBA")

    canvas.save(f"{out}.png")
    canvas.resize((SITE, SITE), Image.LANCZOS).save(f"{out}.webp", quality=88, method=6)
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
    finish(sys.argv[1], sys.argv[2])
