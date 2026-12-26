"""The supplications: two hands raised in prayer, carved in white stone, with a gold band on each sleeve."""
import real_kit as r
import shapes as s


def _hand(side, c):
    """side 1 is the hand on the right; the little fingers meet in the middle and the thumbs are outside."""
    X = lambda x: side * x  # noqa: E731
    p = []
    for x0, x1, z0, z1, r0, r1 in ((0.46, 0.27, 0.9, 1.62, 0.26, 0.23), (0.62, 0.62, 0.86, 1.66, 0.3, 0.25), (0.8, 0.95, 0.92, 1.6, 0.25, 0.24)):
        p += s.limb((X(x0), 0.08, z0), (X(x1), 0, z1), r0, r1, c["stone"])
    for x0, x1, z1, rad in ((0.17, 0.12, 2.34, 0.13), (0.45, 0.42, 2.64, 0.145), (0.75, 0.74, 2.72, 0.15), (1.03, 1.05, 2.54, 0.145)):  # little to index
        p += s.limb((X(x0), 0, 1.6), (X((x0 + x1) / 2), 0.02, 1.6 + (z1 - 1.6) * 0.5), rad * 1.08, rad, c["stone"], 8)
        p += s.limb((X((x0 + x1) / 2), 0.02, 1.6 + (z1 - 1.6) * 0.5), (X(x1), -0.36, z1 - 0.05), rad, rad * 0.86, c["stone"], 8)
    p += s.limb((X(0.86), 0.0, 1.0), (X(1.27), -0.2, 1.58), 0.22, 0.165, c["stone"], 8)
    p += s.limb((X(1.27), -0.2, 1.58), (X(1.35), -0.32, 1.98), 0.165, 0.13, c["stone"], 8)
    p += s.limb((X(0.62), 0.05, 0.5), (X(0.62), 0.05, 1.0), 0.33, 0.36, c["stone"], 6)
    hand = s.melt(p, 0.024, 9)
    cuff = r.lathe(r.soft([(0.3, 0.72), (0.45, 0.72), (0.47, 0.64), (0.52, 0.1), (0.5, 0.0), (0.0, 0.0)], 6), c["stone"], 72, (X(0.62), 0.05, 0))
    band = r.lathe(r.soft([(0.44, 0.5), (0.5, 0.5), (0.53, 0.57), (0.49, 0.64), (0.44, 0.64)], 5), c["gold"], 72, (X(0.62), 0.05, 0))
    return s.place([hand, cuff, band], at=(-side * 0.05, 0, 0), turn=(-16, side * 1, side * -15))


def build(c):
    return _hand(-1, c) + _hand(1, c)
