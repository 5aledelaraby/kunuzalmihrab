"""The hadith: three leather volumes standing together, with raised gold bands and an arch on each spine."""
import icon_kit as k
import real_kit as r
from books import move, volume

VIEW, CENTER, REAL = 3.6, (0, 0, 1.1), True


def build(_):
    c = r.set_materials()
    size = (0.72, 1.3, 2.25)
    o = move(volume(*size, c["emerald"], c["gold"], c["pages"], c["gold"], frame=True), -0.75)
    o += move(volume(*size, c["ivory"], c["gold"], c["pages"], c["emerald_line"]), 0)
    o += move(volume(*size, c["jade"], c["gold"], c["pages"], c["gold"]), 0.75)
    k.set_angle(o)
