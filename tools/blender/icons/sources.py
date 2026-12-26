"""The sources: a document with a gold seal, for texts that were checked against their origin."""
import math

import icon_kit as k
import shapes as s


def build(c):
    o = [k.plate(k.rounded_rect(2.05, 2.7, 0.16, 0, 1.35), 0.4, (0, 0.24, 0), c["shade"], 0.045)]
    o.append(k.plate(k.rounded_rect(1.8, 2.45, 0.1, 0, 1.35), 0.1, (0, 0.0, 0), c["stone"], 0.02))
    o.append(k.plate(s.mihrab(0.42, 0.55, 1.86), 0.06, (0, -0.05, 0), c["blue"], 0.02))
    for z, x0, x1 in ((1.62, -0.62, 0.62), (1.36, -0.62, 0.62), (1.1, -0.62, 0.3)):
        o.append(s.line(x0, x1, z, -0.05, c["blue"], 0.12))
    x, z = 0.62, 0.62
    for a in (-16, 16):
        o += s.place([s.ribbon(0.36, 0.95, 0, 0, 0, c["shade"], 0.08)], (x, -0.1, z), (0, -a, 0))
    n = 24
    gear = [(x + (0.62 if i % 2 else 0.54) * math.cos(math.pi * i / n), z + (0.62 if i % 2 else 0.54) * math.sin(math.pi * i / n)) for i in range(2 * n)]
    o.append(k.plate(gear, 0.2, (0, -0.2, 0), c["gold"], 0.05))
    o.append(k.plate(k.circle(0.4, x, z), 0.08, (0, -0.31, 0), c["blue"], 0.03))
    return s.place(o + s.tick(0.5, x, z - 0.01, -0.37, c["stone"], 0.13), turn=(-8, 0, 0))
