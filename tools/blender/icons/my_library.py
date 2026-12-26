"""My library: a folder of saved pages, with the mihrab on its front."""
import icon_kit as k
import shapes as s


def build(c):
    W = 2.7
    back = [(-W / 2, 0), (W / 2, 0), (W / 2, 1.95), (0.1, 1.95), (-0.12, 2.25), (-W / 2 + 0.1, 2.25), (-W / 2, 2.15)]
    o = [k.plate(back, 0.14, (0, 0.32, 0), c["shade"], 0.045)]
    for i, (x, top, a) in enumerate(((0.12, 2.42, 2.5), (-0.05, 2.25, -1.5))):
        q = [k.plate(k.rounded_rect(W - 0.5, top, 0.08, x, top / 2 + 0.05), 0.06, (0, 0, 0), c["stone"], 0.02)]
        q.append(s.line(-0.7, 0.75, top - 0.22, -0.035, c["blue"], 0.1))
        o += s.place(q, (0, 0.18 - i * 0.12, 0), (0, a, 0))
    front = [k.plate(k.rounded_rect(W + 0.06, 1.72, 0.16, 0, 0.86), 0.15, (0, 0, 0), c["stone"], 0.055)]
    front.append(s.outline(s.mihrab(0.86, 1.15, 0.27), 0.045, 0, -0.09, c["gold"]))
    front.append(k.plate(s.mihrab(0.5, 0.72, 0.38), 0.08, (0, -0.08, 0), c["blue"], 0.03))
    return o + s.place(front, (0, -0.12, 0), (13, 0, 0))
