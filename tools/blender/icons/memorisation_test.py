"""The memorisation test: a target with an arrow in its middle."""
import math

import icon_kit as k
import real_kit as r
import shapes as s


def build(c):
    z = 1.45
    o = [k.plate(k.circle(1.42, 0, z, 120), 0.4, (0, 0, 0), c["stone"], 0.08)]
    for i, (rad, mat) in enumerate(((1.2, "blue"), (0.9, "stone"), (0.6, "blue"), (0.32, "stone"))):
        o.append(k.plate(k.circle(rad, 0, z, 110), 0.14, (0, -0.17 - 0.045 * i, 0), c[mat], 0.035))
    arrow = [r.lathe([(0.0, 0.0), (0.055, 0.02), (0.055, 1.9), (0.0, 1.9)], c["gold"], 32)]
    for a in (0, 90):
        for d in (-1, 1):
            f = k.plate([(0.03 * d, 1.35), (0.3 * d, 1.6), (0.3 * d, 2.15), (0.03 * d, 1.95)][::d], 0.06, (0, 0, 0), c["stone"], 0.015)
            f.rotation_euler = (math.pi / 2, 0, math.radians(a))
            arrow.append(f)
    return o + s.place(arrow, (0, -0.3, z), (52, 0, 52))
