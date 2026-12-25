"""The Hijri calendar: a desk calendar with the new moon that starts each Hijri month, lit low on the
right as it is seen after sunset. No date, month name or other text on it."""
import icon_kit as k
import real_kit as r

VIEW, CENTER, REAL = 3.75, (0, 0, 1.38), True


def build(_):
    m = dict(
        main=r.leather("#07402c", "#0f6a49", 70),
        deep=r.leather("#052c1f", "#0a4a34", 70),
        gold=r.brass(),
        cream=r.paper("#ffe9c0"),
        cream2=r.paper("#e9cfa0"),
        star=r.lacquer("#0a5a3d"),
    )
    W, H = 2.75, 2.45
    o = []
    mid = H / 2
    # green board with a gold rim, then the paper stack
    o.append(k.plate(k.rounded_rect(W, H, 0.3, 0, mid), 0.2, (0, 0, 0), m["main"], 0.06))
    o.append(k.plate(k.rounded_rect(W - 0.12, H - 0.12, 0.26, 0, mid), 0.1, (0, -0.09, 0), m["gold"], 0.035))
    o.append(k.plate(k.rounded_rect(W - 0.24, H - 0.24, 0.22, 0, mid), 0.12, (0, -0.13, 0), m["cream2"], 0.03))
    o.append(k.plate(k.rounded_rect(W - 0.27, H - 0.3, 0.2, 0, mid + 0.02), 0.1, (0, -0.2, 0), m["cream"], 0.035))
    # header
    hh = 0.62
    hz = H - 0.13 - hh / 2
    o.append(k.plate(k.rounded_rect(W - 0.24, hh, 0.22, 0, hz, corners=(0, 1, 1, 0)), 0.2, (0, -0.22, 0), m["main"], 0.05))
    o.append(k.box((W - 0.26, 0.1, 0.075), (0, -0.29, hz - hh / 2), m["gold"], 0.03))
    for x in (-0.84, -0.28, 0.28, 0.84):
        o.append(k.ring(0.22, 0.062, (x, -0.16, H - 0.09), m["gold"]))

    # a large gold crescent and a star on the page
    o.append(k.crescent_solid(0.72, 0, 0.93, -0.36, m["gold"], 0.36))
    o.append(k.plate(k.star8(0.25, -0.24, 1.15), 0.2, (0, -0.32, 0), m["star"], 0.04))
    # the stand behind
    back = k.plate(k.rounded_rect(W - 0.1, H - 0.1, 0.3, 0, mid), 0.14, (0, 0, 0), m["deep"], 0.05)
    k.turn(o, 0, -13)
    back.location.y = 1.15
    back.rotation_euler.x += 0.26
    k.turn(o + [back], -20)
