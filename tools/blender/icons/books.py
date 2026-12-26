"""The books and the encyclopedia: a stack of lying volumes, one on top of the other, a little out of line."""
from volumes import move, volume


def build(c):
    o = []
    z = 0.0
    for t, h, x, yaw, cover in ((0.7, 2.5, 0.0, 0, "stone"), (0.6, 2.3, 0.08, 5, "shade"), (0.7, 2.4, -0.06, -4, "stone")):
        z += t / 2
        o += move(volume(t, 1.55, h, c[cover], c["gold" if cover == "shade" else "blue"], c["stone"], bands=(0.15, 0.3, 0.7, 0.85)), -h / 2 + x, -0.75, z, True, 0)
        z += t / 2
    return o
