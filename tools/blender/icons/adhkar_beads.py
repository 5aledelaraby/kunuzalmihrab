"""The adhkar: a misbaha of large jade beads, gold spacers and head, and a silk tassel."""
import math
import random

import icon_kit as k
import real_kit as r

VIEW, CENTER, REAL = 3.9, (0, 0, 1.45), True
BEADS = 11  # the short misbaha, three rounds of which make 33; more beads can't be told apart on a phone


def build(_):
    c = r.set_materials()
    rnd = random.Random(7)
    cx, cz, ring = 0.0, 1.95, 1.0
    o = []
    start, gap = math.radians(-58), math.radians(17)
    span = 2 * math.pi - 2 * gap
    for i in range(BEADS):
        a = start + gap + span * (i + 0.5) / BEADS
        o.append(r.ball(0.262, (cx + ring * math.cos(a), 0, cz + ring * math.sin(a)), c["jade_stone"]))
    for i in range(BEADS + 1):  # a gold disc between every two beads
        a = start + gap + span * i / BEADS
        d = r.lathe(r.soft([(0.0, -0.035), (0.13, -0.035), (0.16, 0), (0.13, 0.035), (0.0, 0.035)], 4), c["gold"], 40)
        d.rotation_euler = (0, -a, 0)
        d.location = (cx + ring * math.cos(a), 0, cz + ring * math.sin(a))
        o.append(d)
    # the head and the tassel, hanging outward
    ux, uz = math.cos(start), math.sin(start)
    head = [r.lathe(r.soft([(0.0, 0.26), (0.13, 0.24), (0.21, 0.08), (0.19, -0.1), (0.12, -0.2), (0.17, -0.3), (0.25, -0.42), (0.24, -0.52), (0.0, -0.54)], 6), c["gold"], 64)]
    for q in range(170):
        a, f = rnd.uniform(0, 2 * math.pi), math.sqrt(rnd.random())
        x, y = 0.2 * f * math.cos(a), 0.2 * f * math.sin(a)
        spread, length = rnd.uniform(1.7, 2.2), rnd.uniform(0.74, 0.86)
        pts = [(x * (1 + (spread - 1) * (j / 6) ** 1.3) + 0.03 * math.sin(j + q) * j / 6, y * (1 + (spread - 1) * j / 6), -0.5 - length * j / 6) for j in range(7)]
        head.append(r.tube(pts, 0.025, c["silk"]))
    for p in head:
        p.rotation_euler = (0, math.atan2(-ux, -uz), 0)
        p.location = (cx + ring * ux, 0, cz + ring * uz)
    k.set_angle(o + head)
