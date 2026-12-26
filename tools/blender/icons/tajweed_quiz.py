"""The tajweed quiz: a clipboard with three answers ticked, and a pen."""
import icon_kit as k
import shapes as s


def build(c):
    W, H = 2.1, 2.75
    o = [k.plate(k.rounded_rect(W, H, 0.2, 0, H / 2), 0.18, (0, 0, 0), c["shade"], 0.055)]
    o.append(k.plate(k.rounded_rect(W - 0.28, H - 0.36, 0.1, 0, H / 2 - 0.05), 0.08, (0, -0.1, 0), c["stone"], 0.02))
    o.append(k.plate(k.rounded_rect(0.95, 0.34, 0.1, 0, H - 0.08), 0.24, (0, -0.1, 0), c["shade"], 0.06))
    o.append(k.plate(k.circle(0.24, 0, H + 0.1), 0.16, (0, -0.1, 0), c["shade"], 0.045, k.circle(0.1, 0, H + 0.1, 32)))
    for i in range(3):
        z = 2.02 - i * 0.62
        o += s.tick(0.42, 0.56, z, -0.18, c["blue"], 0.15)
        o.append(s.line(-0.68, 0.2, z, -0.14, c["blue"], 0.13))
    return o + s.place(s.pen(c, 2.0), (-0.75, -0.38, 0.18), (0, -24, 0))
