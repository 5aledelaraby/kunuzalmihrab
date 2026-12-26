"""Explore: a pocket compass."""
import icon_kit as k
import real_kit as r


def build(c):
    z = 1.35
    o = [k.plate(k.circle(1.35, 0, z, 120), 0.5, (0, 0, 0), c["stone"], 0.12)]
    o.append(k.plate(k.circle(1.3, 0, z, 120), 0.16, (0, -0.24, 0), c["stone"], 0.06, k.circle(1.08, 0, z, 120)))
    o.append(k.plate(k.circle(1.12, 0, z, 120), 0.08, (0, -0.22, 0), c["blue"], 0.02))
    for x, q in ((0, 0.92), (0, -0.92), (0.92, 0), (-0.92, 0)):
        o.append(k.plate(k.circle(0.085, x, z + q, 32), 0.06, (0, -0.28, 0), c["stone"], 0.02))
    for a, mat in ((0, "gold"), (3.14159, "stone")):  # the needle
        n = r.mesh([(-0.3, 0, 0), (0, -0.14, 0), (0.3, 0, 0), (0, 0, 0.92), (0, 0.02, 0)], [(0, 1, 3), (1, 2, 3), (2, 4, 3), (4, 0, 3), (0, 4, 2, 1)], c[mat], smooth=False)
        n.location, n.rotation_euler = (0, -0.34, z), (0, 0.62 + a, 0)
        o.append(n)
    o.append(r.ball(0.13, (0, -0.46, z), c["gold"]))
    o += [k.box((0.36, 0.36, 0.26), (0, 0, z + 1.42), c["stone"], 0.06), k.ring(0.32, 0.09, (0, 0, z + 1.8), c["stone"], "Z")]
    return o
