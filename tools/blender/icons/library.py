"""Your library: a stone shelf with two volumes and a third leaning, and a gold ribbon marking a place."""
import icon_kit as k
import shapes as s


def build(c):
    o = [
        k.box((2.7, 1.0, 0.18), (0, 0, 0.09), c["stone"], 0.05),
        k.box((0.62, 0.9, 1.85), (-0.85, 0, 1.1), c["stone"], 0.05),
        k.box((0.58, 0.86, 1.55), (-0.2, 0, 0.95), c["stone"], 0.05),
    ]
    lean = k.box((0.56, 0.84, 1.7), (0.62, 0, 1.02), c["shade"], 0.05)
    lean.rotation_euler = (0, 0.28, 0)
    o.append(lean)
    o.append(k.box((0.2, 0.05, 0.5), (-0.85, -0.47, 1.55), c["gold"], 0.02))
    o.append(k.plate(k.rounded_rect(0.3, 0.5, 0.06, 0, 1.5), 0.06, (-0.85, -0.5, 0), c["gold"], 0.02))
    return s.place(o, turn=(-10, 0, 0))
