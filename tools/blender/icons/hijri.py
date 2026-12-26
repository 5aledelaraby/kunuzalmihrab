"""The Hijri calendar: a desk calendar with the new moon that starts each Hijri month, lit low on the
right as it is seen after sunset. No date, month name or other text on it."""
import icon_kit as k
import shapes as s


def build(c):
    W, H = 2.75, 2.45
    mid = H / 2
    o = [k.plate(k.rounded_rect(W, H, 0.3, 0, mid), 0.26, (0, 0, 0), c["stone"], 0.06)]
    o.append(k.plate(k.rounded_rect(W - 0.18, H - 0.18, 0.24, 0, mid), 0.12, (0, -0.13, 0), c["stone"], 0.03))
    hh = 0.64
    hz = H - 0.07 - hh / 2
    o.append(k.plate(k.rounded_rect(W - 0.12, hh, 0.24, 0, hz, corners=(0, 1, 1, 0)), 0.12, (0, -0.16, 0), c["blue"], 0.05))
    o.append(k.box((W - 0.14, 0.1, 0.08), (0, -0.26, hz - hh / 2), c["shade"], 0.03))
    for x in (-0.8, 0, 0.8):
        o.append(k.ring(0.24, 0.07, (x, -0.14, H - 0.06), c["stone"]))
    o.append(k.crescent_solid(0.7, 0, 0.9, -0.34, c["gold"], 0.36))
    o.append(k.plate(k.star8(0.24, -0.24, 1.12), 0.18, (0, -0.3, 0), c["blue"], 0.04))
    return s.place(o, turn=(-10, 0, 0))
