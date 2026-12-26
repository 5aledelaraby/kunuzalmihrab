"""Gives the green of the site's own section icons another colour, and leaves gold, cream, wood, skin and black as they are.
The look "stone" is for an emerald ground: green bodies become white stone, and small green details that sit on
cream or inside a gold frame become the ground's own emerald, so that they still show. "emerald" is for a white page:
all of the green takes the ground's emerald.
Usage: python recolour_pack.py LOOK OUT_FOLDER PICTURE...   (needs Pillow, numpy and scipy)"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]])
M2 = np.array([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]])

# the colour that a green of each lightness turns into: shade, body, lit side, glint
STOPS = (0.10, 0.22, 0.34, 0.46, 0.75)
RAMP = {
    "stone": ("#85847C", "#CDCDC5", "#E5E5DF", "#F4F4F0", "#FFFFFF"),
    "emerald": ("#02261F", "#074A40", "#0A6A5C", "#139080", "#BFE9E0"),
}
# where the emerald stays, in the 384 px picture: a green part that lies wholly inside the box (left, top, right, bottom)
ALL = (0, 0, 384, 384)
KEEP = {
    "tajweed-quiz": (108, 120, 184, 312), "hizb": (128, 90, 254, 184), "tajweed-practice": (98, 226, 150, 304), "quran": (84, 84, 318, 268),
    "khatmah": (230, 200, 350, 350), "memorisation-test": (118, 128, 262, 268), "explore": (112, 130, 304, 326), "rabbana": ALL, "names-of-allah": (70, 70, 314, 314),
}

# a clear lens takes no colour
GLASS = {"search": (40, 40, 270, 243)}


def to_lab(c):
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return np.cbrt(c @ M1.T) @ M2.T


def to_rgb(lab):
    c = np.clip(((lab @ np.linalg.inv(M2).T) ** 3) @ np.linalg.inv(M1).T, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def ramp(look, light):
    lab = to_lab(np.array([[int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)] for h in RAMP[look]]))
    return np.stack([np.interp(light, STOPS, lab[:, i]) for i in range(3)], -1)


def calm(light, part, reach=5, near=3.0, alike=0.07):
    """Evens out the grain of the leather inside the green, which would look like stains on white; edges and folds stay."""
    total, weight = np.zeros_like(light), np.zeros_like(light)
    for dy in range(-reach, reach + 1):
        for dx in range(-reach, reach + 1):
            other, green = (np.roll(v, (dy, dx), (0, 1)) for v in (light, part))
            w = green * np.exp(-(dx * dx + dy * dy) / (2 * near**2) - (other - light) ** 2 / (2 * alike**2)) + 1e-9
            total, weight = total + other * w, weight + w
    return total / weight


def recolour(im, name, look):
    im = im.convert("RGBA")
    px = np.asarray(im).astype(float) / 255
    lab = to_lab(px[..., :3])
    light = lab[..., 0]
    # how much green is in a pixel: only green lies on the minus side of a; edges to gold and cream hold a part of it
    part = np.clip((-lab[..., 1] - 0.006) / (0.13 * np.clip(light, 0.12, 0.5)), 0, 1)
    # a pale, cool gleam on the green is green too; cream and gold are warm
    part = np.maximum(part, np.clip((0.035 - lab[..., 2]) / 0.02, 0, 1) * np.clip((-lab[..., 1] - 0.005) / 0.008, 0, 1))
    if name in GLASS:
        x0, y0, x1, y1 = (round(v * im.width / 384) for v in GLASS[name])
        part[y0:y1, x0:x1] = 0
    # small holes in the green (its grain) are green as well, where they are not warm
    part = np.where(lab[..., 2] < 0.03, nd.median_filter(nd.grey_closing(part, 7), 5), part)
    # the soft shadow on the floor took up some green light: it becomes a plain shadow
    solid = nd.binary_dilation(px[..., 3] > 0.9, iterations=2)
    part[~solid] = 0
    lab[~solid, 1:] = to_lab(np.array([[0.23, 0.2, 0.17]]))[0, 1:]
    if look == "stone":
        light = calm(calm(light, part), part)
    new = ramp(look, light)
    if look == "stone" and name in KEEP:
        f = im.width / 384
        box = [v * f for v in KEEP[name]]
        parts, n = nd.label((part > 0.45) & (px[..., 3] > 0.5))
        kept = np.zeros(n + 1, bool)
        for i, (rows, cols) in enumerate(nd.find_objects(parts), 1):
            kept[i] = cols.start >= box[0] and rows.start >= box[1] and cols.stop <= box[2] and rows.stop <= box[3]
        near = nd.distance_transform_edt(parts == 0, return_distances=False, return_indices=True)
        stay = nd.gaussian_filter(kept[parts[tuple(near)]].astype(float), 0.6)[..., None]
        new = new * (1 - stay) + ramp("emerald", light) * stay
    out = px.copy()
    out[..., :3] = to_rgb(lab * (1 - part[..., None]) + new * part[..., None])
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype("uint8"), "RGBA")


def edge_light(im):
    """The black Kaaba's own picture with a thin soft light just outside its top and sides. White on a white page can't be
    seen; on the dark page it draws the shape."""
    im = im.convert("RGBA")
    f = im.width / 384
    solid = np.asarray(im)[..., 3] > 230
    out = nd.distance_transform_edt(~solid) / f
    line = np.clip((4.6 - out) / 2.2, 0, 1) * ~solid
    rows = np.where(solid.any(1))[0]
    y = (np.arange(im.height) - rows[0]) / (rows[-1] - rows[0])
    line = nd.gaussian_filter(line * np.clip((0.9 - y) / 0.35, 0, 1)[:, None], 0.5 * f)
    light = np.zeros((*line.shape, 4), "uint8")
    light[..., :3] = (255, 250, 238)
    light[..., 3] = (line * 185).astype("uint8")
    return Image.alpha_composite(Image.fromarray(light, "RGBA"), im)


if __name__ == "__main__":
    look, out = sys.argv[1], Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    for f in map(Path, sys.argv[3:]):
        im = Image.open(f)
        im = recolour(im, f.stem, look) if f.stem != "qibla" else edge_light(im) if look == "emerald" else im
        im.save(out / f"{f.stem}.png")
