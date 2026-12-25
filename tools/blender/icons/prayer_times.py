"""The prayer times: a clock in the shape of the mihrab, with a gold crescent on top."""
import math

import icon_kit as k
import real_kit as r

VIEW, CENTER, REAL = 3.6, (0, 0, 1.4), True


def arch(w, spring, top, z0=0.0, n=24):
    """A pointed arch: half width w up to the spring, then two arcs that meet at the top."""
    h = top - spring
    rad = (w * w + h * h) / (2 * w)
    right = [(w, z0)]
    for i in range(n + 1):
        z = spring + h * math.sin(math.pi / 2 * i / n)
        right.append((max(0.0, math.sqrt(max(0.0, rad * rad - (z - spring) ** 2)) - (rad - w)), z))
    return right + [(-x, z) for x, z in reversed(right[:-1])]


def build(_):
    c = r.set_materials()
    o = [k.plate(arch(1.12, 1.25, 2.55, 0.2), 0.62, (0, 0, 0), c["emerald"], 0.07)]
    o.append(k.plate(arch(1.12, 1.25, 2.55, 0.2), 0.12, (0, -0.29, 0), c["gold"], 0.045, arch(0.99, 1.25, 2.38, 0.33)))
    o.append(k.box((2.6, 0.95, 0.26), (0, 0, 0.13), c["gold"], 0.06))
    # the dial: big, with four thick marks and two thick hands
    cz = 1.28
    o.append(k.plate(k.circle(0.86, 0, cz), 0.16, (0, -0.33, 0), c["gold"], 0.05))
    o.append(k.plate(k.circle(0.75, 0, cz), 0.1, (0, -0.4, 0), c["page"], 0.03))
    for i in range(12):
        a, big = math.radians(30 * i), i % 3 == 0
        x, z = 0.61 * math.sin(a), cz + 0.61 * math.cos(a)
        if big:
            o.append(k.plate(k.circle(0.07, x, z, 32), 0.05, (0, -0.46, 0), c["emerald_line"], 0.018))
    for deg, length, w in ((-52, 0.4, 0.075), (52, 0.55, 0.055)):
        a = math.radians(deg)
        tip = (length * math.sin(a), -0.49, cz + length * math.cos(a))
        o.append(r.tube([(-0.1 * math.sin(a), -0.49, cz - 0.1 * math.cos(a)), tip], w, c["emerald_line"]))
        o.append(r.ball(w, tip, c["emerald_line"]))
    o.append(r.ball(0.12, (0, -0.5, cz), c["gold"]))
    # the crescent
    o.append(r.ball(0.12, (0, 0, 2.6), c["gold"]))
    o.append(k.crescent_solid(0.33, 0, 3.0, 0, c["gold"], 0.17, open_deg=70, shift=0.5, inner=0.82))
    k.set_angle(o)
