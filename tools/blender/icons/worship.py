"""Daily worship: the mihrab arch of the site's own logo, with a gold crescent inside it."""
import icon_kit as k
import shapes as s


def build(c):
    o = [
        k.plate(s.mihrab(2.6, 2.9, 0.0), 0.24, (0, 0, 0), c["stone"], 0.06),
        k.plate(s.mihrab(2.1, 2.5, 0.18), 0.12, (0, -0.14, 0), c["blue"], 0.03),
    ]
    o.append(k.crescent_solid(0.62, 0.0, 1.5, -0.34, c["gold"], 0.3))
    o.append(k.plate(k.rounded_rect(2.7, 0.34, 0.12, 0, 0.17), 0.24, (0, 0, 0), c["stone"], 0.05))
    return s.place(o, turn=(-10, 0, 0))
