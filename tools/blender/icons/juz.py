"""The thirty parts: thin volumes in their case, one of them taken half out."""
import icon_kit as k
from volumes import move, volume


def build(c):
    o = []
    for i, mat in enumerate(("stone", "shade", "gold", "shade", "stone")):
        up = 0.62 if i == 2 else 0
        o += move(volume(0.44, 1.2, 2.0, c[mat], c["blue"], c["shade"], bands=(0.72, 0.84)), (i - 2) * 0.47, 0, 0.12 + up)
    W, D = 2.72, 1.5
    o.append(k.box((W, D, 0.14), (0, 0.55, 0.07), c["shade"], 0.04))
    o.append(k.plate(k.rounded_rect(W, 1.05, 0.12, 0, 0.525, corners=(0, 1, 1, 0)), 0.13, (0, -0.27, 0), c["stone"], 0.04))
    o.append(k.box((W + 0.02, 0.15, 0.08), (0, -0.27, 0.92), c["blue"], 0.025))
    o.append(k.plate(k.star8(0.27, 0, 0.45), 0.08, (0, -0.35, 0), c["blue"], 0.03))
    for x in (-W / 2 + 0.06, W / 2 - 0.06):
        o.append(k.box((0.12, D, 1.05), (x, 0.45, 0.525), c["shade"], 0.04))
    return o
