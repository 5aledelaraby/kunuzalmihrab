"""The saved verses: an open mushaf with a large marker over its page."""
import icon_kit as k
import shapes as s
from mushaf import open_mushaf


def build(c):
    o = s.place(open_mushaf(dict(page=c["stone"], pages=c["stone"], ink=c["blue"], rim=c["shade"], cover=c["shade"], panel=c["blue"]), bold=True), (0, 0, 0), (52, 0, 0))
    m = [s.ribbon(0.72, 1.5, 0, 0, 0, c["gold"], 0.13, 0.32), k.plate(k.star8(0.22, 0, -0.45), 0.08, (0, -0.08, 0), c["blue"], 0.03)]
    return o + s.place(m, (0.5, -0.38, 1.02), (-34, 0, 0))
