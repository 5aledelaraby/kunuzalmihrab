"""The books and the encyclopedia: a stack of lying volumes, one on top of the other, a little out of line."""
import icon_kit as k
import real_kit as r
from books import move, volume

VIEW, CENTER, REAL = 3.6, (0, 0, 1.1), True


def build(_):
    c = r.set_materials()
    o = []
    z = 0.0
    for t, h, x, yaw, cover in ((0.7, 2.5, 0.0, 0, "jade"), (0.6, 2.3, 0.08, 5, "ivory"), (0.7, 2.4, -0.06, -4, "emerald")):
        z += t / 2
        o += move(volume(t, 1.55, h, c[cover], c["gold"], c["pages"], bands=(0.15, 0.3, 0.7, 0.85)), -h / 2 + x, -0.75, z, True, 0)
        z += t / 2
    k.set_angle(o)
