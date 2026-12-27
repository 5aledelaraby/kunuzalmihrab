"""The encyclopedia: a globe on a large volume."""
import math

import real_kit as r
import shapes as s
from volumes import move, volume


def _globe_stone(c):
    from palette import COLOR as C

    m, nt, b = r._mat("Globe", C["white"], Roughness=0.62, Specular_IOR_Level=0.22)
    r._mix(nt, b, r._noise(nt, r._coords(nt), 1.25, 3, 0.45), C["white"], C["blue"], 0.535, 0.555)
    return m


def build(c):
    o = move(volume(0.78, 1.6, 2.7, c["stone"], c["blue"], c["shade"], bands=(0.13, 0.26, 0.74, 0.87)), -1.35, -0.8, 0.39, True)
    g = [r.ball(0.92, (0, 0, 0), _globe_stone(c))]
    ring = [(1.06 * math.sin(math.radians(a)), 0, 1.06 * math.cos(math.radians(a))) for a in range(-12, 193, 5)]
    g += [r.tube(ring, 0.06, c["gold"]), r.ball(0.12, (0, 0, 0.98), c["gold"]), r.ball(0.12, (0, 0, -0.98), c["gold"])]
    s.place(g, (0, 0, 2.24), (0, 22, 0))
    o.append(r.lathe(r.soft([(0.0, 0.0), (0.62, 0.0), (0.66, 0.06), (0.6, 0.14), (0.2, 0.2), (0.13, 0.34), (0.16, 0.44), (0.0, 0.46)], 6), c["stone"], 96, (0, 0, 0.78)))
    return o + g
