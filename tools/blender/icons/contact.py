"""Contact: a letter closed with a gold seal."""
import icon_kit as k


def build(c):
    W, H = 2.95, 2.0
    o = [k.plate(k.rounded_rect(W, H, 0.16, 0, H / 2), 0.34, (0, 0, 0), c["stone"], 0.08)]
    o.append(k.plate([(-W / 2 + 0.06, 0.1), (W / 2 - 0.06, 0.1), (0.16, 1.02), (-0.16, 1.02)], 0.1, (0, -0.15, 0), c["stone"], 0.03))
    flap = [(-W / 2 + 0.02, H - 0.1), (-W / 2 + 0.12, H - 0.01), (W / 2 - 0.12, H - 0.01), (W / 2 - 0.02, H - 0.1), (0.14, 0.76), (0, 0.7), (-0.14, 0.76)]
    o.append(k.plate(flap[::-1], 0.14, (0, -0.21, 0), c["shade"], 0.045))
    o.append(k.plate(k.circle(0.4, 0, 0.86), 0.16, (0, -0.32, 0), c["gold"], 0.06))
    o.append(k.plate(k.star8(0.22, 0, 0.86), 0.08, (0, -0.42, 0), c["blue"], 0.03))
    return o
