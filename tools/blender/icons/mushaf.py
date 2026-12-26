"""The mushaf by pages: the closed book, with a star on its cover and a gold marker."""
import icon_kit as k
import shapes as s
from volumes import tome


def build(c):
    o = tome(c, 2.0, 2.6, 0.72)
    o.append(k.plate(k.star8(0.58, 0, 1.3, 0.8), 0.12, (0, -0.37, 0), c["gold"], 0.04))
    o.append(k.plate(k.star8(0.36, 0, 1.3, 0.8), 0.1, (0, -0.42, 0), c["blue"], 0.03))
    o.append(s.ribbon(0.26, 0.5, -0.55, 0.12, 0.0, c["gold"]))
    return o
