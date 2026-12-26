"""An open mushaf on its folding stand (rehal), for the icons and the home page's picture.
The pages carry plain lines only: no Quran text is imitated."""
import math

import bpy
from mathutils import Matrix, Vector

import icon_kit as k
import real_kit as r


def open_mushaf(c, bold=False):
    """All its parts; the hinge of the stand is at (0, 0, 0) and runs away from the reader.
    c: the materials of its page, pages (their edge), ink, rim, cover, panel, and stand (left out: the book alone).
    bold: for small sizes, with fewer and thicker lines, a wider cover and a heavier stand."""
    parts, tilt, pw, ph = _book(c["page"], c["pages"], c["ink"], c["rim"], c["cover"], c["panel"], bold)
    return parts + (_stand(tilt, ph, c["stand"], bold) if "stand" in c else [])


def _book(paper, edge, ink, gold, cover, panel, bold):
    """x is across the pages, y toward the reader is negative. The spine is at x = 0."""
    PW, PH, tilt = 0.98, 1.36, math.radians(21)
    lap = 0.13 if bold else 0.07  # how far the cover shows round the pages
    rim_w = 0.035 if bold else 0.022
    o = []

    def top(u):  # height of the page above its board, u = 0 at the spine
        return 0.05 + 0.15 * (1 - math.exp(-u / 0.13)) - 0.05 * (u / PW) ** 2

    def at(s, u, v, off=0.0):
        x, z = u, top(u) + off
        return (s * (x * math.cos(tilt) - z * math.sin(tilt) * 0.55), v, x * math.sin(tilt) + z * math.cos(tilt))

    def strip(s, u0, u1, v0, v1, off, mat, n=24):
        verts = [at(s, u0 + (u1 - u0) * i / n, v, off) for i in range(n + 1) for v in (v0, v1)]
        faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)]
        return r.mesh(verts, faces, mat)

    for s in (-1, 1):
        o.append(strip(s, 0, PW, -PH / 2, PH / 2, 0, paper, 48))
        for v in (-PH / 2, PH / 2):  # the block of pages seen from its ends
            n = 32
            verts = []
            for i in range(n + 1):
                u = PW * i / n
                verts += [at(s, u, v), (s * u * math.cos(tilt), v, u * math.sin(tilt))]
            o.append(r.mesh(verts, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], edge))
        a, b = at(s, PW, -PH / 2), at(s, PW, PH / 2)
        e = PW * math.cos(tilt), PW * math.sin(tilt)
        o.append(r.mesh([a, b, (s * e[0], PH / 2, e[1]), (s * e[0], -PH / 2, e[1])], [(0, 1, 2, 3)], edge))
        # the cover board, a little larger than the pages
        c = k.box((PW + lap, PH + 2 * lap - 0.02, 0.045), ((PW + lap) / 2, 0, -0.022), cover, 0.015, 3)
        rim = k.box((rim_w, PH + 2 * lap - 0.01, 0.055), (PW + lap if s == 1 else 0, 0, -0.022), gold, 0.008, 2)
        near = k.box((PW + lap + 0.01, rim_w, 0.055), ((PW + lap) / 2, -(PH + 2 * lap - 0.02) / 2, -0.022), gold, 0.008, 2)
        shift = Matrix.Translation((0 if s == 1 else -(PW + lap), 0, 0))
        bpy.context.view_layer.update()
        for q in (c, rim, near):
            q.matrix_world = Matrix.Rotation(-s * tilt, 4, "Y") @ shift @ q.matrix_world
            o.append(q)
        # a gold frame, a head panel, and plain lines
        m0, m1, v0, v1 = 0.15, PW - 0.09, -PH / 2 + 0.1, PH / 2 - 0.1
        w, off = (0.026 if bold else 0.016), 0.004
        if not bold:
            o += [strip(s, m0, m1, v0, v0 + w, off, gold), strip(s, m0, m1, v1 - w, v1, off, gold)]
            o += [strip(s, m0, m0 + w, v0, v1, off, gold, 2), strip(s, m1 - w, m1, v0, v1, off, gold, 4)]
        o.append(strip(s, m0 + 0.04, m1 - 0.04, v1 - (0.2 if bold else 0.17), v1 - 0.045, 0.03 if bold else 0.004, panel))
        if not bold:
            o.append(strip(s, m0 + 0.2, m1 - 0.2, v1 - 0.125, v1 - 0.09, 0.006, gold))
        rows, gap, half = (4, 0.23, 0.045) if bold else (9, 0.1, 0.014)
        for i in range(rows):
            v = v1 - (0.33 if bold else 0.245) - i * gap
            o.append(strip(s, m0 + 0.05, m1 - 0.05 - (0.2 if i == rows - 1 else 0), v - half, v + half, 0.03 if bold else 0.004, ink))
    return o, tilt, PW, PH


def _stand(tilt, PH, mat, bold):
    """The rehal: two boards that cross at the hinge; each holds one page and is the other side's leg."""
    o = []
    ln, leg = PH * 0.86, 1.2 if bold else 0.98
    for s in (-1, 1):
        up = [(-ln / 2, 0), (ln / 2, 0), (ln / 2, 0.86), (ln / 2 - 0.1, 0.96), (-ln / 2 + 0.1, 0.96), (-ln / 2, 0.86)]
        thick = 0.1 if bold else 0.06
        a = k.plate(up, thick, (0, 0, 0), mat, 0.012)
        # the leg, with a pointed arch cut out of it
        cut = [(0.3, -leg), (0.3, -0.6), (0.24, -0.46), (0.12, -0.35), (0, -0.27), (-0.12, -0.35), (-0.24, -0.46), (-0.3, -0.6), (-0.3, -leg)]
        dn = [(-ln / 2, 0.02), (-ln / 2, -leg)] + cut[::-1] + [(ln / 2, -leg), (ln / 2, 0.02)]
        b = k.plate(dn[::-1], thick, (0, 0, 0), mat, 0.012)
        for q, steep in ((a, tilt), (b, math.radians(38))):
            # the plate's first axis runs along the hinge (y), its second climbs outward
            out = Vector((math.cos(steep), 0, math.sin(steep)))
            n = Vector((-math.sin(steep) * s, 0, math.cos(steep)))
            q.matrix_world = Matrix(((0, out.x * s, n.x, -n.x * (thick / 2 + 0.02)), (1, 0, 0, 0), (0, out.z, n.z, -n.z * (thick / 2 + 0.02)), (0, 0, 0, 1)))
            o.append(q)
    o.append(r.tube([(0, -ln / 2 - 0.02, -0.05), (0, ln / 2 + 0.02, -0.05)], 0.055, mat))
    return o
