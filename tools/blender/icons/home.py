"""Home: a white house with a blue roof and a gold door in the shape of the mihrab."""
import icon_kit as k
import real_kit as r
import shapes as s


def build(c):
    o = [k.box((2.7, 2.2, 0.16), (0, 0, 0.08), c["stone"], 0.05), k.box((2.2, 1.8, 1.4), (0, 0, 0.8), c["stone"], 0.05)]
    a, b, z0, z1 = 1.42, 1.2, 1.46, 2.75
    verts = [(-a, -b, z0), (a, -b, z0), (a, b, z0), (-a, b, z0), (-0.45, 0, z1), (0.45, 0, z1)]
    roof = r.mesh(verts, [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)], c["shade"], smooth=False)
    m = roof.modifiers.new("Soft", "BEVEL")
    m.width, m.segments = 0.06, 4
    o += [roof, k.box((2.9, 2.46, 0.12), (0, 0, z0), c["stone"], 0.04), r.tube([(-0.45, 0, z1 - 0.01), (0.45, 0, z1 - 0.01)], 0.07, c["stone"])]
    o += [r.ball(0.1, (x, 0, z1), c["stone"]) for x in (-0.45, 0.45)]
    o.append(k.plate(s.mihrab(0.86, 1.16, 0.16), 0.1, (0, -0.92, 0), c["gold"], 0.035))
    o.append(k.plate(s.mihrab(0.6, 0.92, 0.16), 0.1, (0, -0.96, 0), c["blue"], 0.03))
    o.append(r.ball(0.05, (0.16, -1.03, 0.55), c["gold"]))
    for x in (-0.78, 0.78):
        o.append(k.plate(s.mihrab(0.4, 0.6, 0.62, x), 0.08, (0, -0.91, 0), c["stone"], 0.025))
        o.append(k.plate(s.mihrab(0.26, 0.44, 0.68, x), 0.06, (0, -0.94, 0), c["blue"], 0.02))
    for y in (-0.42, 0.42):
        w = k.plate(s.mihrab(0.42, 0.62), 0.08, (-1.11, y, 0.6), c["blue"], 0.025)
        w.rotation_euler = (1.5708, 0, -1.5708)
        o.append(w)
    return o
