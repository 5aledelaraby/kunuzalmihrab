"""The hadith: three carved volumes standing together, with an arch on each spine."""
from volumes import move, volume


def build(c):
    size, o = (0.86, 1.1, 2.5), []
    for x, cover, band, label in ((-0.9, "stone", "blue", "blue"), (0, "shade", "gold", "gold"), (0.9, "stone", "blue", "blue")):
        o += move(volume(*size, c[cover], c[band], c["stone"], c[label], thick=0.045), x)
    return o
