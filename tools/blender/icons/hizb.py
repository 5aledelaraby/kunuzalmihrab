"""The sixty hizbs: two cards in the shape of the mihrab, with a gold marker."""
import icon_kit as k
import shapes as s


def build(c):
    back = s.place([k.plate(s.mihrab(1.75, 2.7), 0.4, (0, 0.12, 0), c["shade"], 0.05), s.outline(s.mihrab(1.45, 2.3, 0.14), 0.035, 0, -0.09, c["blue"])], (0.55, 0.22, 0.1), (0, 11, 0))
    front = [k.plate(s.mihrab(1.75, 2.7), 0.16, (0, 0, 0), c["stone"], 0.05), s.outline(s.mihrab(1.5, 2.36, 0.14), 0.045, 0, -0.09, c["blue"])]
    front.append(k.plate(k.star8(0.25, 0, 1.72), 0.08, (0, -0.1, 0), c["blue"], 0.03))
    for z, w in ((1.22, 0.5), (0.95, 0.5), (0.68, 0.3)):
        front.append(s.line(-w, w, z, -0.09, c["blue"], 0.13))
    front.append(s.ribbon(0.36, 0.75, 0.42, 0.3, -0.14, c["gold"]))
    return s.place(back + s.place(front, (-0.35, 0, 0), (0, -5, 0)), turn=(-8, 0, 0))
