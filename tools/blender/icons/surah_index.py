"""The surah index: thick paper with a turned corner, enamel rosettes and plain lines, coloured tabs at
the open edge, on a leather board with brass corners."""
import math

import icon_kit as k
import real_kit as r

VIEW, CENTER, REAL = 3.6, (-0.05, 0, 1.36), True


def curled(w, h, cx, z0, y, mat, lift=0.34, reach=0.85, n=60):
    """A sheet whose lower left corner turns up toward the reader."""
    verts, faces = [], []
    for j in range(n + 1):
        for i in range(n + 1):
            x, z = w * i / n, h * j / n
            d = max(0.0, reach - (x + z) * 0.72)
            verts.append((cx - w / 2 + x + d * d * 0.22, y - lift * (d / reach) ** 2, z0 + z + d * d * 0.22))
    for j in range(n):
        for i in range(n):
            q = j * (n + 1) + i
            faces.append((q, q + 1, q + n + 2, q + n + 1))
    o = r.mesh(verts, faces, mat)
    s = o.modifiers.new("Solid", "SOLIDIFY")
    s.thickness = 0.014
    return o


def build(m):
    brass = r.brass("#e0a83e", 0.32)
    board = r.leather("#064650", "#0c7784", 30)
    sheet, ink = r.paper("#ffe3ab"), r.plain("#5a4420", 0.8)
    enamel = r.plain("#075a66", 0.55)
    W, H, mid = 2.0, 2.6, 1.36
    o = [k.plate(k.rounded_rect(W + 0.24, H + 0.2, 0.12, 0, mid), 0.13, (0, 0, 0), board, 0.045)]
    for i, dx in enumerate((0.025, -0.015, 0.018, -0.008, 0.01)):
        o.append(k.box((W, 0.02, H), (dx, -0.085 - i * 0.026, mid + (0.008 if i % 2 else -0.006)), sheet, 0.006, 2))
    o.append(curled(W, H, 0, mid - H / 2, -0.222, sheet))
    for i, (c1, c2) in enumerate((("#7d1119", "#b5262f"), ("#b5690c", "#e39a2a"), ("#0a5a3c", "#17895e"), ("#17357a", "#2a57b0"))):
        o.append(k.plate(k.rounded_rect(0.62, 0.44, 0.1, -W / 2 - 0.08, H - 0.2 - i * 0.56), 0.045, (0, -0.1 - (3 - i) * 0.026, 0), r.leather(c1, c2, 40), 0.016))
    front = -0.245
    for i in range(4):
        z = H - 0.24 - i * 0.6
        o.append(k.plate(k.star8(0.235, 0.66, z), 0.05, (0, front, 0), brass, 0.016))
        o.append(k.plate(k.circle(0.135, 0.66, z), 0.05, (0, front - 0.022, 0), enamel, 0.02))
        o.append(k.plate(k.rounded_rect(0.92, 0.105, 0.05, -0.12, z + 0.07), 0.02, (0, front + 0.012, 0), ink, 0.006))
        o.append(k.plate(k.rounded_rect(0.56, 0.075, 0.035, 0.06, z - 0.11), 0.02, (0, front + 0.012, 0), brass, 0.006))
    for s in (-1, 1):  # brass corners on the bound side
        x, z = W / 2 + 0.135, mid + s * (H / 2 + 0.115)
        o.append(k.plate([(x, z), (x, z - s * 0.42), (x - 0.42, z)][:: s], 0.17, (0, 0, 0), brass, 0.02))
    k.turn(o, 0, -10)
    k.turn(o, 24)
