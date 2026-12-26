"""The khatma: the whole mushaf, with a gold seal that says it is done."""
import icon_kit as k
import shapes as s
from volumes import tome


def build(c):
    o = tome(c, 2.0, 2.6, 0.72)
    o.append(s.outline(s.mihrab(0.95, 1.35, 0.78), 0.045, 0, -0.38, c["blue"]))
    o.append(k.plate(k.circle(0.78, 0.92, 0.7), 0.24, (0, -0.56, 0), c["gold"], 0.08))
    o.append(k.plate(k.circle(0.6, 0.92, 0.7), 0.1, (0, -0.66, 0), c["blue"], 0.03))
    return o + s.tick(0.72, 0.92, 0.68, -0.73, c["stone"], 0.125)
