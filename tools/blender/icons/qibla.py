"""The qibla: the Kaaba, with its gold band and door. The band carries plain marks only, no imitated text."""
import icon_kit as k
import real_kit as r
import shapes as s
from palette import COLOR as C


def build(c):
    cloth = r.matte(C["cloth"], C["cloth_light"], 0.6)
    W, D, H = 2.1, 2.1, 2.3
    o = [k.box((W + 0.3, D + 0.3, 0.2), (0, 0, 0.1), c["stone"], 0.05), k.box((W, D, H), (0, 0, 0.2 + H / 2), cloth, 0.05)]
    z = 0.2 + H * 0.74
    for lo, hi, mat, off in ((-0.2, 0.2, "gold", 0.03),):
        o.append(k.box((W + 2 * off, D + 2 * off, hi - lo), (0, 0, z), c[mat], 0.02))
    for i in range(5):
        x = -W / 2 + 0.25 + i * 0.4
        for q in ((x, -D / 2 - 0.035, 0), (-W / 2 - 0.035, -x, -90)):
            d = k.plate(k.rounded_rect(0.26, 0.17, 0.08), 0.04, (q[0], q[1], z), cloth, 0.012)
            d.rotation_euler = (1.5708, 0, q[2] * 3.14159 / 180)
            o.append(d)
    o.append(k.plate(k.rounded_rect(0.62, 1.05, 0.05, 0.42, 0.2 + 0.72), 0.08, (0, -D / 2 - 0.02, 0), c["gold"], 0.025))
    o.append(k.plate(k.rounded_rect(0.4, 0.78, 0.04, 0.42, 0.2 + 0.72), 0.05, (0, -D / 2 - 0.07, 0), cloth, 0.015, k.rounded_rect(0.33, 0.71, 0.03, 0.42, 0.2 + 0.72)))
    return s.place(o, turn=(0, 0, 32))
