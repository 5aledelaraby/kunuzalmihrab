"""The tajweed lessons: a graduation cap on a book."""
import math
import random

import icon_kit as k
import real_kit as r
import shapes as s
from volumes import move, volume


def build(c):
    o = move(volume(0.62, 1.6, 2.5, c["shade"], c["blue"], c["stone"], bands=(0.17, 0.83)), -1.25, -0.8, 0.31, True)
    cap = [r.lathe(r.soft([(0.0, 0.0), (0.74, 0.0), (0.78, 0.05), (0.8, 0.5), (0.8, 0.62), (0.0, 0.64)], 6), c["stone"], 96)]
    cap.append(r.lathe(r.soft([(0.75, 0.0), (0.81, 0.02), (0.82, 0.13), (0.77, 0.15)], 4), c["blue"], 96))
    board = k.box((2.05, 2.05, 0.13), (0, 0, 0.7), c["stone"], 0.045)
    board.rotation_euler = (0, 0, math.radians(38))
    cap += [board, r.ball(0.13, (0, 0, 0.79), c["gold"], 0.7)]
    a = math.radians(-76)
    ex, ey = 1.3 * math.cos(a), 1.3 * math.sin(a)
    a2 = math.radians(-7)
    ex, ey = 1.3 * math.cos(a2), 1.3 * math.sin(a2)
    cap.append(r.tube([(0, 0, 0.8), (ex * 0.5, ey * 0.5, 0.81), (ex, ey, 0.8), (ex * 1.05, ey * 1.05, 0.7), (ex * 1.06, ey * 1.06, 0.2)], 0.045, c["gold"]))
    cap.append(r.ball(0.12, (ex * 1.06, ey * 1.06, 0.18), c["gold"]))
    rnd = random.Random(3)
    for _ in range(60):
        t, f = rnd.uniform(0, 2 * math.pi), math.sqrt(rnd.random())
        x, y = ex * 1.06 + 0.07 * f * math.cos(t), ey * 1.06 + 0.07 * f * math.sin(t)
        cap.append(r.tube([(x, y, 0.12), (x + 0.1 * f * math.cos(t), y + 0.1 * f * math.sin(t), -0.42)], 0.024, c["gold"]))
    return o + s.place(cap, (-0.05, 0, 0.68), (24, 0, 0))
