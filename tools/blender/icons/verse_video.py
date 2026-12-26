"""The verse videos: a screen with a gold play sign."""
import icon_kit as k
import real_kit as r
import shapes as s


def build(c):
    W, H = 3.0, 2.15
    o = [k.plate(k.rounded_rect(W, H, 0.34, 0, H / 2), 0.5, (0, 0.07, 0), c["stone"], 0.08)]
    o.append(k.plate(k.rounded_rect(W - 0.42, H - 0.42, 0.2, 0, H / 2), 0.06, (0, -0.19, 0), c["blue"], 0.035))
    z = 1.28
    o.append(k.plate([(-0.38, z - 0.5), (-0.38, z + 0.5), (-0.33, z + 0.52), (0.5, z + 0.06), (0.5, z - 0.06), (-0.33, z - 0.52)], 0.24, (0, -0.28, 0), c["gold"], 0.06))
    o.append(s.line(-1.1, 1.1, 0.42, -0.23, c["stone"], 0.13))
    o.append(r.ball(0.16, (0.1, -0.25, 0.42), c["stone"]))
    return s.place(o, turn=(-8, 0, 0))
