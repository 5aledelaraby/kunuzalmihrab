"""The beautiful names: a carved rosette in an eight-pointed star. No name is written on it."""
import math

import icon_kit as k
import real_kit as r


def build(c):
    z = 1.45
    o = [k.plate(k.star8(1.5, 0, z, 0.8), 0.32, (0, 0, 0), c["stone"], 0.07)]
    o.append(k.plate(k.star8(1.26, 0, z, 0.8), 0.1, (0, -0.14, 0), c["blue"], 0.05))
    o.append(k.plate(k.star8(1.0, 0, z, 0.8, math.pi / 8), 0.12, (0, -0.2, 0), c["stone"], 0.04, k.star8(0.92, 0, z, 0.8, math.pi / 8)))
    for ring, dist, a0, length, wide, mat in ((0, 0.52, 0.0, 0.42, 0.2, "stone"), (1, 0.33, math.pi / 8, 0.3, 0.14, "gold")):
        for i in range(8):
            a = a0 + i * math.pi / 4
            p = r.ball(1, (dist * math.cos(a), -0.27 - 0.07 * ring, z + dist * math.sin(a)), c[mat])
            p.scale = (length, 0.1, wide)
            p.rotation_euler = (0, -a, 0)
            o.append(p)
    o.append(r.ball(0.17, (0, -0.38, z), c["stone"]))
    return o
