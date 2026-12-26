"""The prayer times: a clock carved in the shape of the logo's mihrab."""
import math

import icon_kit as k
import real_kit as r
import shapes as s


def build(c):
    o = [k.plate(s.mihrab(2.5, 3.1, 0.2), 0.7, (0, 0, 0), c["stone"], 0.07)]
    o.append(k.box((2.95, 1.0, 0.3), (0, -0.05, 0.12), c["stone"], 0.06))
    cz = 1.42
    o.append(k.plate(k.circle(0.98, 0, cz, 96), 0.2, (0, -0.4, 0), c["stone"], 0.07, k.circle(0.8, 0, cz, 96)))
    o.append(k.plate(k.circle(0.86, 0, cz, 96), 0.06, (0, -0.35, 0), c["blue"], 0.01))
    for i in range(4):
        a = math.pi / 2 * i
        o.append(r.ball(0.085, (0.6 * math.sin(a), -0.39, cz + 0.6 * math.cos(a)), c["stone"]))
    for deg, length, w in ((-52, 0.36, 0.085), (52, 0.52, 0.07)):
        a = math.radians(deg)
        tip = (length * math.sin(a), -0.46, cz + length * math.cos(a))
        o += [r.tube([(0, -0.46, cz), tip], w, c["gold"]), r.ball(w, tip, c["gold"])]
    return o + [r.ball(0.13, (0, -0.47, cz), c["gold"])]
