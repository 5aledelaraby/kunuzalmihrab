"""The topics of the Quran: two labels on one ring."""
import icon_kit as k
import shapes as s


def _tag(c, mat, w=2.5, h=1.25):
    """The hole is at the origin; the label runs to the right."""
    p = [(-0.38, -0.2), (0.12, -h / 2), (w - 0.18, -h / 2), (w - 0.05, -h / 2 + 0.05), (w, -h / 2 + 0.18), (w, h / 2 - 0.18), (w - 0.05, h / 2 - 0.05), (w - 0.18, h / 2), (0.12, h / 2), (-0.38, 0.2)]
    o = [k.plate(p, 0.2, (0, 0, 0), c[mat], 0.05, k.circle(0.15))]
    o.append(k.ring(0.19, 0.055, (0, -0.09, 0), c["gold"], "Z"))
    o[-1].rotation_euler = (1.5708, 0, 0)
    return o


def build(c):
    front = _tag(c, "stone")
    front += [k.plate(k.star8(0.42, 1.3, 0), 0.1, (0, -0.12, 0), c["gold"], 0.035), k.plate(k.star8(0.2, 1.3, 0), 0.1, (0, -0.17, 0), c["blue"], 0.03)]
    back = _tag(c, "shade")
    back += [s.line(0.75, 2.1, 0.17, -0.11, c["blue"], 0.13), s.line(0.75, 1.7, -0.17, -0.11, c["blue"], 0.13)]
    s.place(front, (-1.0, -0.17, 1.75), (0, -20, 0))
    s.place(back, (-1.0, 0.13, 1.75), (0, 30, 0))
    ring = k.ring(0.34, 0.06, (-1.2, -0.02, 1.9), c["gold"])
    ring.rotation_euler = (0.35, 0.5, 0.5)
    return front + back + [ring]
