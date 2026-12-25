"""Gives the green parts of an existing icon another colour; gold, cream, wood and skin stay as they are.
Usage: python recolor.py IN.webp OUT_BASE HEX    HEX = the colour the mid green turns into, like 176b50"""
import sys
import numpy as np
from PIL import Image

M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]])
M2 = np.array([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]])


def to_lab(c):
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return np.cbrt(c @ M1.T) @ M2.T


def to_rgb(lab):
    c = ((lab @ np.linalg.inv(M2).T) ** 3) @ np.linalg.inv(M1).T
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def recolor(im, target):
    im = im.convert("RGBA")
    a = np.asarray(im).astype(float) / 255
    lab = to_lab(a[..., :3])
    L, C, h = lab[..., 0], np.hypot(lab[..., 1], lab[..., 2]), np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360
    # how green a pixel is: hue near 165 degrees and not grey, with soft edges
    w = np.clip((62 - np.abs(h - 165)) / 22, 0, 1) * np.clip((C - 0.012) / 0.022, 0, 1)
    mask = (w > 0.9) & (a[..., 3] > 0.9)
    L0, C0 = np.median(L[mask]), np.median(C[mask])
    tl = to_lab(np.array([int(target.lstrip("#")[i : i + 2], 16) / 255 for i in (0, 2, 4)]))
    Lt, Ct, ht = tl[0], np.hypot(tl[1], tl[2]), np.arctan2(tl[2], tl[1])
    # keep the light and shade of the picture, moved around the new colour
    Ln = np.clip(Lt + (L - L0) * 0.9, 0.02, 0.97)
    Cn = Ct * np.clip(C / C0, 0, 1.05)
    new = np.stack([Ln, Cn * np.cos(ht), Cn * np.sin(ht)], -1)
    out = a.copy()
    out[..., :3] = to_rgb(lab * (1 - w[..., None]) + new * w[..., None])
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype("uint8"), "RGBA")


if __name__ == "__main__":
    r = recolor(Image.open(sys.argv[1]), sys.argv[3])
    r.save(sys.argv[2] + ".webp", quality=90, method=6)
