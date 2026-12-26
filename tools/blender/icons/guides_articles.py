"""The guides: a scroll and a pen."""
import math

import real_kit as r
import shapes as s


def build(c):
    W, prof = 1.95, []
    for i in range(41):  # the upper roll, turning backward
        t = i / 40
        a, q = math.radians(-60 + 400 * (1 - t)), 0.13 + 0.12 * t
        prof.append((0.25 - q * math.cos(a) + 0.0, 2.55 + q * math.sin(a)))
    y0, z0 = prof[-1]
    y1, z1 = 0.0, 0.5
    for i in range(1, 30):
        t = i / 30
        prof.append((y0 + (y1 - y0) * t + 0.06 * math.sin(math.pi * 2 * t), z0 + (z1 - z0) * t))
    for i in range(41):  # the lower roll, turning toward the reader
        t = i / 40
        a, q = math.radians(0 - 400 * t), 0.26 - 0.12 * t
        prof.append((y1 - 0.26 + q * math.cos(a), z1 - 0.12 + q * math.sin(a)))
    verts = [(x, y, z) for y, z in prof for x in (-W / 2, W / 2)]
    sheet = r.mesh(verts, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)], c["stone"])
    m = sheet.modifiers.new("Thick", "SOLIDIFY")
    m.thickness = 0.07
    o = [sheet]
    for z, x0, x1, mat in ((2.12, -0.4, 0.4, "blue"), (1.8, -0.7, 0.7, "blue"), (1.5, -0.7, 0.7, "blue"), (1.2, -0.7, 0.35, "blue")):
        o.append(s.line(x0, x1, z, -0.1, c[mat], 0.12))
    for x in (-W / 2, W / 2):
        o += [r.ball(0.16, (x * 1.04, 0.25, 2.55), c["shade"]), r.ball(0.16, (x * 1.04, -0.26, 0.38), c["shade"])]
    return o + s.place(s.pen(c, 2.3), (0.35, -0.42, 0.75), (0, 34, 0))
