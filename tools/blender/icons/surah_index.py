"""The surah index: a page of entries, each with a gold rosette, and tabs at its open edge."""
import icon_kit as k
import shapes as s


def build(c):
    W, H, mid = 2.0, 2.65, 1.36
    o = [k.plate(k.rounded_rect(W + 0.24, H + 0.2, 0.14, 0, mid), 0.4, (0, 0.13, 0), c["shade"], 0.05)]
    for i in range(3):
        o.append(k.box((W, 0.03, H), (0.02 * (i - 1), -0.09 - i * 0.035, mid), c["stone"], 0.008, 2))
    for i, mat in enumerate(("stone", "stone", "stone")):
        o.append(k.plate(k.rounded_rect(0.6, 0.5, 0.1, -W / 2 - 0.1, H - 0.3 - i * 0.68), 0.06, (0, -0.1, 0), c[mat], 0.02))
    for i in range(4):
        z = H - 0.24 - i * 0.6
        o.append(k.plate(k.star8(0.23, 0.66, z), 0.07, (0, -0.2, 0), c["gold"], 0.022))
        o.append(k.plate(k.circle(0.1, 0.66, z, 32), 0.06, (0, -0.235, 0), c["blue"], 0.02))
        o.append(s.line(-0.55, 0.3, z + 0.02, -0.19, c["blue"], 0.15))
    return s.place(o, turn=(-8, 0, 0))
