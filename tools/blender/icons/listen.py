"""Listen: a stone speaker with three gold sound arcs leaving it, for the «listen and read» group."""
import math

import icon_kit as k
import real_kit as r
import shapes as s


def build(c):
    o = [k.box((1.25, 1.1, 1.35), (-0.85, 0, 0.7), c["stone"], 0.09)]
    o.append(k.plate(k.rounded_rect(0.9, 0.62, 0.14, -0.85, 0.72), 0.12, (0, -0.56, 0), c["blue"], 0.03))
    horn = r.lathe(r.soft([(0.0, 0.0), (0.34, 0.12), (0.55, 0.34), (0.62, 0.5)], 5), c["shade"], 64)
    horn.rotation_euler = (0, math.radians(-90), 0)
    horn.location = (-0.24, 0, 0.7)
    o.append(horn)
    # three arcs, the near one gold, the far two stone
    for i, (rad, mat, thick) in enumerate([(0.62, c["gold"], 0.075), (1.05, c["stone"], 0.065), (1.48, c["stone"], 0.055)]):
        pts = [
            (0.62 + rad * math.cos(math.radians(a)), -0.1, 0.7 + rad * math.sin(math.radians(a)))
            for a in range(-42, 43, 6)
        ]
        o.append(r.tube(pts, thick, mat))
    return s.place(o, turn=(-10, 0, 0))
