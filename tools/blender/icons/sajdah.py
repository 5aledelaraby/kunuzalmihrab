"""The verses of prostration: a prayer rug with the mihrab on it."""
import icon_kit as k
import real_kit as r
import shapes as s


def build(c):
    W, H = 2.1, 2.9
    o = [k.plate(k.rounded_rect(W, H, 0.05, 0, H / 2), 0.4, (0, 0.14, 0), c["stone"], 0.04)]
    o.append(k.plate(k.rounded_rect(W - 0.2, H - 0.2, 0.05, 0, H / 2), 0.05, (0, -0.06, 0), c["blue"], 0.015, k.rounded_rect(W - 0.32, H - 0.32, 0.04, 0, H / 2)))
    o.append(k.plate(s.mihrab(W - 0.56, H - 0.62, 0.3), 0.06, (0, -0.06, 0), c["blue"], 0.02))
    o.append(k.plate(s.mihrab(W - 0.8, H - 0.95, 0.4), 0.06, (0, -0.09, 0), c["stone"], 0.02))
    o.append(k.plate(k.star8(0.32, 0, 1.2), 0.05, (0, -0.13, 0), c["gold"], 0.018))
    o.append(r.tube([(0, -0.13, 1.45), (0, -0.13, 1.95)], 0.025, c["gold"]))
    for z, d in ((0, -1), (H, 1)):
        for i in range(13):
            x = -W / 2 + 0.07 + i * (W - 0.14) / 12
            o.append(r.tube([(x, 0, z), (x, 0, z + d * 0.2)], 0.04, c["stone"]))
    return s.place(o, turn=(-8, 0, 0))
