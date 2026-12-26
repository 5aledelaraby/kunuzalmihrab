"""Install the app: a phone with a gold arrow that goes down into a tray."""
import icon_kit as k
import real_kit as r
import shapes as s


def build(c):
    W, H = 1.62, 2.95
    o = [k.plate(k.rounded_rect(W, H, 0.3, 0, H / 2), 0.56, (0, 0.1, 0), c["stone"], 0.07)]
    o.append(k.plate(k.rounded_rect(W - 0.36, H - 0.4, 0.16, 0, H / 2), 0.06, (0, -0.19, 0), c["blue"], 0.015))
    o.append(s.line(-0.22, 0.22, H - 0.36, -0.21, c["stone"], 0.11))
    z = 1.5
    arrow = [(-0.17, z + 0.62), (-0.17, z), (-0.45, z), (0, z - 0.5), (0.45, z), (0.17, z), (0.17, z + 0.62)]
    o.append(k.plate(arrow, 0.2, (0, -0.25, 0), c["gold"], 0.05))
    o.append(r.tube([(-0.5, -0.24, 0.95), (-0.5, -0.24, 0.66), (0.5, -0.24, 0.66), (0.5, -0.24, 0.95)], 0.075, c["stone"]))
    for x, q in ((-0.5, 0.95), (0.5, 0.95), (-0.5, 0.66), (0.5, 0.66)):
        o.append(r.ball(0.075, (x, -0.24, q), c["stone"]))
    return s.place(o, turn=(-8, 0, 0))
