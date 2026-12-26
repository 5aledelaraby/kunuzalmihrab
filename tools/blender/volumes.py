"""Leather books for the icons: a volume with its spine to the reader, and a closed book seen from its cover."""
import math

from mathutils import Matrix

import icon_kit as k
import real_kit as r


def _spine(t, z0, z1, off, bulge, mat, soften=0.0, n=28):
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


def volume(t, d, h, cover, gold, block, label=None, bands=(0.17, 0.83), frame=False, thick=0.026):
    """Stands on z = 0 with its spine to the reader (-Y): t thick, d deep, h high. Gold lines are thick
    enough to show on a phone. frame: a gold frame and star on the cover to the left."""
    o = []
    b, bulge = 0.08, 0.15
    for sx in (-1, 1):
        o.append(k.box((b, d, h), (sx * (t / 2 - b / 2), d / 2, h / 2), cover, 0.028, 4))
    o.append(k.box((t - 2 * b, d - 0.12, h - 0.18), (0, d / 2 - 0.03, h / 2), block, 0.01, 2))
    o.append(_spine(t, 0, h, 0, bulge, cover))
    cap = [(-(t / 2) * math.cos(math.pi * i / 24), -bulge * math.sin(math.pi * i / 24), 0) for i in range(25)]
    for z in (0.004, h - 0.004):
        o.append(r.mesh(cap, [tuple(range(25))], cover, (0, 0, z)))
        o.append(r.tube([(p[0] * 0.95, p[1] * 0.95, z) for p in cap], 0.04, cover))
    for f in bands:
        z = h * f
        o.append(_spine(t, z - 0.055, z + 0.055, 0.028, bulge, gold, 0.02))
    if label:
        z0, z1 = h * bands[0] + 0.2, h * bands[-1] - 0.2
        w = t * 0.29
        arch = [(-w, z0), (-w, z1 - 0.32)] + [(-w * math.cos(u), z1 - 0.32 + 0.22 * math.sin(u) ** 0.8) for u in (0.35, 0.7, 1.05, 1.3)]
        arch += [(0, z1)] + [(-x, z) for x, z in reversed(arch)] + [(w - 2 * w * i / 12, z0) for i in range(1, 12)]
        pts = [(x, -(bulge + 0.02) * math.sqrt(max(0, 1 - (x / (t / 2 + 0.02)) ** 2)), z) for x, z in arch]
        o.append(r.tube(pts, thick, label, True))
    if frame:
        for q in (
            k.plate(k.rounded_rect(d - 0.3, h - 0.36, 0.06), 0.03, (0, 0, 0), gold, 0.009, k.rounded_rect(d - 0.39, h - 0.45, 0.04)),
            k.plate(k.star8(0.33), 0.03, (0, 0, 0), gold, 0.009, k.star8(0.24)),
        ):
            q.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
            q.location = (-t / 2 - 0.005, d / 2 + 0.03, h / 2)
            o.append(q)
    return o


def move(parts, x=0.0, y=0.0, z=0.0, flat=False, yaw=0.0):
    """Puts a volume in its place; flat lays it down with the spine still to the reader."""
    import bpy

    bpy.context.view_layer.update()
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(yaw), 4, "Z")
    if flat:
        m = m @ Matrix.Rotation(math.pi / 2, 4, "Y")
    for o in parts:
        o.matrix_world = m @ o.matrix_world
    return parts


def tome(c, w, h, t, frame=True):
    """A closed book that shows its cover: stands on z = 0, w wide, h high, t thick. Bound on the right, as Arabic books are."""
    b, y = 0.1, t / 2
    o = [k.box((w, b, h), (0, s * (y - b / 2), h / 2), c["stone"], 0.04, 4) for s in (-1, 1)]
    o.append(k.box((b, t, h), (w / 2 - b / 2, 0, h / 2), c["stone"], 0.045, 4))
    o.append(k.box((w - 0.16, t - 2 * b + 0.02, h - 0.2), (0.0, 0, h / 2), c["shade"], 0.01, 2))
    if frame:
        o.append(k.plate(k.rounded_rect(w - 0.3, h - 0.3, 0.1, 0, h / 2), 0.06, (0, -y, 0), c["blue"], 0.015, k.rounded_rect(w - 0.46, h - 0.46, 0.06, 0, h / 2)))
    return o
