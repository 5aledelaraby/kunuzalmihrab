"""The adhkar: a misbaha of 33 polished amethyst beads in three elevens, brass caps and a silk tassel."""
import math
import random

import icon_kit as k
import real_kit as r

VIEW, CENTER, REAL = 3.9, (0.1, 0, 1.45), True


def build(m):
    brass, bead, silk = r.brass(), r.stone("#2c0b57", "#7a35bd"), r.silk("#52208c")
    cord = r.silk("#d9b25c")
    rnd = random.Random(7)
    cx, cz = -0.15, 1.75

    def at(t):  # the strand laid down in two turns that cross once; t = 0 is at the bottom right, where the tassel hangs
        a = math.radians(-50) + t * 4 * math.pi
        turn = 0.5 - 0.5 * math.cos(2 * math.pi * t)  # 0 on the outer turn, 1 on the inner one
        turn = turn * turn * (3 - 2 * turn)
        w = 1.24 - 0.47 * turn + 0.02 * math.sin(3 * a)
        return (cx + 1.04 * w * math.cos(a), -0.2 * math.sin(2 * math.pi * t), cz + 0.98 * w * math.sin(a))

    # walk the strand in equal steps: bead, bead, ... with a brass spacer after 11 and after 22
    fine = [at(i / 4000) for i in range(4001)]
    dist = [0]
    for p, q in zip(fine, fine[1:]):
        dist.append(dist[-1] + math.dist(p, q))
    kinds = ["cap"] + ["bead"] * 11 + ["ring"] + ["bead"] * 11 + ["ring"] + ["bead"] * 11
    size = {"bead": 2.0, "ring": 1.05, "cap": 1.9}
    unit = dist[-1] / sum(size[x] for x in kinds)
    rb = unit * 1.0
    pos, i = 0, 0
    for n, kind in enumerate(kinds):
        mid = pos + size[kind] * unit / 2 if n else 0
        pos = size["cap"] * unit / 2 if n == 0 else pos + size[kind] * unit
        while dist[i] < mid:
            i += 1
        p = fine[i]
        if kind == "bead":
            r.ball(rb * rnd.uniform(0.985, 1.015), (p[0], p[1] + rnd.uniform(-0.012, 0.012), p[2]), bead)
        elif kind == "ring":
            q = fine[min(i + 5, 4000)]
            o = r.lathe(r.soft([(0.0, -0.5), (0.7, -0.5), (1.02, -0.25), (1.02, 0.25), (0.7, 0.5), (0.0, 0.5)], 5), brass, 48)
            o.scale = (rb, rb, rb)
            o.rotation_euler = (0, math.atan2(q[0] - p[0], q[2] - p[2]), 0)
            o.location = p
    r.tube(fine[::40], 0.035, cord, True)

    # the head: a long bead, a brass cap and the tassel, hanging outward from the loop
    s = at(0)
    d = math.radians(-58)
    ux, uz = math.cos(d), math.sin(d)
    parts = [r.lathe(r.soft([(0.0, 0.12), (0.12, 0.1), (0.17, 0.0), (0.12, -0.1), (0.1, -0.14), (0.15, -0.2), (0.165, -0.34), (0.13, -0.46), (0.17, -0.52), (0.2, -0.62), (0.19, -0.7), (0.0, -0.72)], 6), brass, 64)]
    for q in range(190):
        a, f = rnd.uniform(0, 2 * math.pi), math.sqrt(rnd.random())
        x0, y0 = 0.15 * f * math.cos(a), 0.15 * f * math.sin(a)
        spread, length = rnd.uniform(1.7, 2.3), rnd.uniform(0.66, 0.8)
        pts = [(x0 * (1 + (spread - 1) * (j / 6) ** 1.3) + 0.03 * math.sin(j + q) * j / 6, y0 * (1 + (spread - 1) * j / 6), -0.68 - length * j / 6) for j in range(7)]
        parts.append(r.tube(pts, 0.019, silk))
    for o in parts:
        o.rotation_euler = (0, math.atan2(-ux, -uz), 0)
        o.location = (s[0] + ux * 0.05, s[1] - 0.02, s[2] + uz * 0.05)
