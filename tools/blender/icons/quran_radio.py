"""The Quran radio: a small set with a grille, a tuning scale and an aerial."""
import icon_kit as k
import real_kit as r


def build(c):
    W, H, z = 2.9, 1.85, 1.15
    o = [k.plate(k.rounded_rect(W, H, 0.42, 0, z), 0.95, (0, 0, 0), c["stone"], 0.12)]
    o.append(k.plate(k.circle(0.7, -0.62, z), 0.1, (0, -0.47, 0), c["stone"], 0.04))
    o.append(k.plate(k.circle(0.56, -0.62, z), 0.1, (0, -0.5, 0), c["blue"], 0.02))
    o.append(r.ball(0.06, (0.95, 0.2, z + H / 2 + 0.03), c["stone"]))
    for i in range(-2, 3):  # the grille
        half = (0.47**2 - (i * 0.17) ** 2) ** 0.5
        o.append(r.tube([(-0.62 - half, -0.57, z + i * 0.17), (-0.62 + half, -0.57, z + i * 0.17)], 0.05, c["stone"]))
    o.append(k.plate(k.rounded_rect(1.05, 0.46, 0.12, 0.66, z + 0.36), 0.1, (0, -0.47, 0), c["blue"], 0.03))
    for i in range(5):
        o.append(k.box((0.045, 0.05, 0.2 if i % 2 == 0 else 0.13), (0.28 + i * 0.19, -0.53, z + 0.36), c["stone"], 0.01, 2))
    o.append(k.box((0.075, 0.07, 0.4), (0.76, -0.55, z + 0.36), c["gold"], 0.02))
    for x in (0.38, 0.94):
        d = r.lathe(r.soft([(0.0, 0.2), (0.16, 0.2), (0.21, 0.15), (0.23, 0.0), (0.0, 0.0)], 5), c["gold"], 48, (x, -0.47, z - 0.34))
        d.rotation_euler = (1.5708, 0, 0)
        o.append(d)
    for x in (-0.95, 0.95):
        o.append(k.box((0.42, 0.7, 0.2), (x, 0, 0.18), c["shade"], 0.06))
    o += [r.ball(0.13, (0.95, 0.2, z + H / 2 + 0.03), c["stone"]), r.tube([(0.95, 0.2, z + H / 2), (-0.15, 0.2, z + H / 2 + 0.95)], 0.06, c["stone"]), r.ball(0.13, (-0.15, 0.2, z + H / 2 + 0.95), c["gold"])]
    return o
