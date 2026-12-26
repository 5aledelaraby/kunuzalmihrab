"""The stories of the Quran: an open book from which a dune and a palm rise."""
import math

import real_kit as r
import shapes as s
from mushaf import open_mushaf


def _palm(c, x, y, z, high):
    o = [r.tube([(x + 0.16 * math.sin(t * 1.5), y, z + high * t) for t in (i / 12 for i in range(13))], 0.12, c["stone"], taper=lambda t: 1.15 - 0.4 * t)]
    tx, tz = x + 0.16 * math.sin(1.5), z + high
    for i in range(9):
        a, n = 2 * math.pi * i / 9 + 0.2, 14
        verts, faces = [], []
        for j in range(n + 1):
            t = j / n
            d, up, w = 0.95 * t, 0.36 * math.sin(t * 2.0) - 0.62 * t * t, 0.19 * math.sin(math.pi * min(1, t * 0.93 + 0.07)) ** 0.7
            for q, drop in ((-w, -0.07 * w / 0.19), (0, 0.03), (w, -0.07 * w / 0.19)):
                verts.append((tx + d * math.cos(a) - q * math.sin(a), y + d * math.sin(a) + q * math.cos(a), tz + up + drop))
        for j in range(n):
            for u in (0, 1):
                f = j * 3 + u
                faces.append((f, f + 1, f + 4, f + 3))
        leaf = r.mesh(verts, faces, c["stone"])
        m = leaf.modifiers.new("Thick", "SOLIDIFY")
        m.thickness = 0.035
        o.append(leaf)
    for q in range(3):
        o.append(r.ball(0.1, (tx - 0.1 + 0.1 * q, y - 0.1, tz - 0.08), c["gold"]))
    return o


def build(c):
    book = s.place(open_mushaf(dict(page=c["stone"], pages=c["stone"], ink=c["blue"], rim=c["shade"], cover=c["shade"], panel=c["blue"]), bold=True), (0, 0, 0.3), (26, 0, 0))
    dune = []
    for x, y, a, b, h in ((-0.42, 0.0, 0.6, 0.4, 0.46), (0.36, 0.06, 0.66, 0.42, 0.36)):
        d = r.lathe([(math.sqrt(1 - q * q), q) for q in (i / 24 for i in range(25))], c["gold"], 96, (x, y, 0.5))
        d.scale = (a, b, h)
        dune.append(d)
    return book + dune + _palm(c, 0.42, 0.1, 0.6, 1.45)
