"""The tajweed practice: a gold bulb over a card of answers."""
import math

import icon_kit as k
import real_kit as r
import shapes as s


def build(c):
    lit = c["gold"]
    o = [k.plate(k.rounded_rect(2.7, 1.25, 0.24, 0, 0.62), 0.3, (0, 0, 0), c["stone"], 0.08)]
    for z, mat, x1 in ((0.84, "blue", 0.6), (0.4, "blue", 0.25)):
        o.append(k.plate(k.circle(0.15, 0.9, z, 40), 0.1, (0, -0.16, 0), c[mat], 0.035))
        o.append(s.line(-0.9 + (0.6 - x1), 0.58, z, -0.15, c["blue"], 0.13))
    b = [r.lathe(r.soft([(0.24, 0.0), (0.27, 0.12), (0.56, 0.5), (0.7, 0.92), (0.58, 1.36), (0.3, 1.58), (0.0, 1.64)], 9), lit, 96, (0, 0, 0.42))]
    b.append(r.lathe(r.soft([(0.0, 0.0), (0.16, 0.0), (0.26, 0.1), (0.28, 0.42), (0.24, 0.5), (0.0, 0.5)], 5), c["stone"], 64))
    b += [k.ring(0.275, 0.035, (0, 0, z), c["stone"], "Z") for z in (0.14, 0.26, 0.38)]
    for q in b[2:]:
        q.rotation_euler = (0, 0, 0)
    s.place(b, (0, 0.05, 1.12))
    for a in (-62, -31, 0, 31, 62):
        x, z = math.sin(math.radians(a)), math.cos(math.radians(a))
        b.append(r.tube([(0.95 * x, 0.05, 2.45 + 0.95 * z), (1.22 * x, 0.05, 2.45 + 1.22 * z)], 0.07, c["stone"]))
    return o + b
