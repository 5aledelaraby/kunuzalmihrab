"""Search: a magnifying glass."""
import real_kit as r
import shapes as s


def build(c):
    lens = r.ball(1, (0, 0, 0), c["shade"])
    lens.scale = (0.95, 0.16, 0.95)
    o = [lens]
    rim = r.lathe(r.soft([(0.9, -0.12), (1.04, -0.14), (1.13, 0.0), (1.04, 0.14), (0.9, 0.12), (0.88, 0.0), (0.9, -0.12)], 6), c["stone"], 128)
    rim.rotation_euler = (1.5708, 0, 0)
    o.append(rim)
    h = [r.lathe(r.soft([(0.0, 0.0), (0.12, 0.0), (0.13, 0.3), (0.0, 0.32)], 4), c["stone"], 40, (0, 0, 0))]
    h.append(r.lathe(r.soft([(0.0, 0.2), (0.2, 0.2), (0.23, 0.26), (0.2, 0.34), (0.0, 0.34)], 5), c["gold"], 56))
    h.append(r.lathe(r.soft([(0.0, 0.32), (0.19, 0.33), (0.25, 0.7), (0.25, 1.15), (0.19, 1.36), (0.0, 1.38)], 6), c["gold"], 64))
    h.append(r.lathe(r.soft([(0.0, 1.32), (0.19, 1.33), (0.2, 1.42), (0.1, 1.5), (0.0, 1.51)], 5), c["stone"], 56))
    s.place(h, (0, 0, -1.08), (180, 0, 0))
    return s.place(o + h, (0, 0, 1.9), (0, -42, 0))
