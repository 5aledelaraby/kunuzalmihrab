"""Understand: an open page with a gold star of understanding above it, for the «understand» group."""
import icon_kit as k
import real_kit as r
import shapes as s


def build(c):
    o = [
        k.plate(k.rounded_rect(2.5, 2.0, 0.16, 0, 1.0), 0.2, (0, 0, 0), c["stone"], 0.06),
        k.plate(k.rounded_rect(2.2, 1.7, 0.12, 0, 1.0), 0.1, (0, -0.12, 0), c["stone"], 0.03),
    ]
    for i, z in enumerate((1.32, 1.0, 0.68)):
        o.append(k.box((1.55 - i * 0.22, 0.08, 0.11), (-0.12, -0.2, z), c["blue"], 0.04))
    star = k.plate(k.star8(0.5, 0.0, 2.32, inner=0.42), 0.16, (0, -0.05, 0), c["gold"], 0.03)
    o.append(star)
    o.append(r.tube([(0, -0.05, 1.78), (0, -0.05, 1.95)], 0.06, c["gold"]))
    return s.place(o, turn=(-10, 0, 0))
