"""The hadith: three leather volumes with raised bands and gold tooling on the spine."""
import math

import icon_kit as k
import real_kit as r

VIEW, CENTER, REAL = 3.75, (0.05, 0, 1.12), True


def spine(t, z0, z1, off, bulge, mat, soften=0.0, n=28):
    """A strip that follows the rounded spine, standing `off` in front of it."""
    verts, faces = [], []
    rows = [(z0, 0), (z0 + soften, off), (z1 - soften, off), (z1, 0)] if off else [(z0, 0), (z1, 0)]
    for z, o in rows:
        for i in range(n + 1):
            a = math.pi * i / n
            verts.append((-(t / 2 + o) * math.cos(a), -(bulge + o) * math.sin(a), z))
    for j in range(len(rows) - 1):
        for i in range(n):
            q = j * (n + 1) + i
            faces.append((q, q + 1, q + n + 2, q + n + 1))
    return r.mesh(verts, faces, mat)


def book(x, t, d, h, cover, gold, block, top, label):
    o = []
    b, bulge = 0.06, 0.13
    for sx in (-1, 1):
        o.append(k.box((b, d, h), (sx * (t / 2 - b / 2), d / 2, h / 2), cover, 0.022, 4))
    o.append(k.box((t - 2 * b, d - 0.1, h - 0.14), (0, d / 2 - 0.03, h / 2), block, 0.01, 2))
    o.append(k.box((t - 2 * b - 0.004, d - 0.12, 0.012), (0, d / 2 - 0.03, h - 0.068), top, 0.003, 2))
    o.append(spine(t, 0, h, 0, bulge, cover))
    cap = [(-(t / 2) * math.cos(math.pi * i / 24), -bulge * math.sin(math.pi * i / 24), 0) for i in range(25)]
    o.append(r.mesh(cap, [tuple(range(25))], cover, (0, 0, h - 0.004)))
    o.append(r.tube([(p[0] * 0.95, p[1] * 0.95, h - 0.01) for p in cap], 0.035, cover))
    bands = [0.1, 0.27, 0.73, 0.9]
    for f in bands:
        z = h * f
        o.append(spine(t, z - 0.045, z + 0.045, 0.035, bulge, cover, 0.022))
        for s in (-1, 1):
            o.append(spine(t, z + s * 0.075 - 0.011, z + s * 0.075 + 0.011, 0.006, bulge, gold, 0.002))
    z0, z1 = h * 0.27 + 0.13, h * 0.73 - 0.13
    o.append(spine(t * 0.985, z0, z1, 0.009, bulge, label, 0.003))
    # a pointed arch in gold on the label
    w = t * 0.3
    arch = [(-w, z0 + 0.09), (-w, z1 - 0.3)] + [(-w * math.cos(u), z1 - 0.3 + 0.2 * math.sin(u) ** 0.8) for u in (0.35, 0.7, 1.05, 1.3)]
    arch += [(0, z1 - 0.07)] + [(-x2, z) for x2, z in reversed(arch)]
    arch += [(w - 2 * w * i / 12, z0 + 0.09) for i in range(1, 12)]
    pts = [(ax, -(bulge + 0.018) * math.sqrt(max(0, 1 - (ax / (t / 2 + 0.018)) ** 2)), z) for ax, z in arch]
    o.append(r.tube(pts, 0.014, gold, True))
    for q in o:
        q.location.x += x
    return o


def build(m):
    gold = r.brass()
    block, top = r.paper(edge="x"), r.paper(edge="x")
    o = book(-0.68, 0.62, 1.45, 2.2, r.leather("#5a0f16", "#8c1f26"), gold, block, top, r.leather("#3d090e", "#560e14"))
    o += book(-0.03, 0.62, 1.45, 2.2, r.leather("#9a5a22", "#c98a45"), gold, block, top, r.leather("#6b1118", "#7d1820"))
    o += book(0.62, 0.62, 1.45, 2.2, r.leather("#0c3a2c", "#14624a"), gold, block, top, r.leather("#072419", "#0b3325"))
    # the frame pressed into the cover that faces us
    k_frame = k.plate(k.rounded_rect(1.12, 1.86, 0.05), 0.02, (0, 0, 0), gold, 0.006, k.rounded_rect(1.06, 1.8, 0.04))
    star = k.plate(k.star8(0.3), 0.02, (0, 0, 0), gold, 0.006, k.star8(0.25))
    for q in (k_frame, star):
        q.rotation_euler = (math.pi / 2, 0, math.pi / 2)
        q.location = (0.935, 0.74, 1.1)
    k.turn(o + [k_frame, star], -34)
