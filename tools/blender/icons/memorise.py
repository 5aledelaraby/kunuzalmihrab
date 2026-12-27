"""Memorise: a stone tablet with a gold tick, the mark of a portion learned by heart."""
import icon_kit as k
import real_kit as r
import shapes as s


def build(c):
    o = [
        k.plate(k.rounded_rect(2.6, 2.5, 0.26, 0, 1.25), 0.22, (0, 0, 0), c["stone"], 0.07),
        k.plate(k.rounded_rect(2.3, 2.2, 0.2, 0, 1.25), 0.1, (0, -0.14, 0), c["stone"], 0.03),
        k.box((1.6, 0.08, 0.1), (0, -0.2, 1.95), c["blue"], 0.04),
        k.box((1.1, 0.08, 0.1), (-0.25, -0.2, 1.68), c["blue"], 0.04),
    ]
    tick = r.tube([(-0.62, -0.24, 0.95), (-0.16, -0.26, 0.55), (0.72, -0.26, 1.5)], 0.13, c["gold"])
    o.append(tick)
    for p in (-0.62, 0.72):
        o.append(r.ball(0.14, (p, -0.26, 0.95 if p < 0 else 1.5), c["gold"]))
    return s.place(o, turn=(-10, 0, 0))
