"""Shapes that several icons share: the logo's own mihrab outline, ticks, arrows, pens and written lines."""
import math

import bpy
from mathutils import Euler, Matrix

import icon_kit as k
import real_kit as r


def _bezier(p, q, n=14):
    a, (b, c, d) = p, q
    out = []
    for i in range(1, n + 1):
        t = i / n
        u = 1 - t
        out.append(tuple(u**3 * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t**3 * d[j] for j in (0, 1)))
    return out


def mihrab(w, h, z0=0.0, cx=0.0):
    """The outline of the logo's mihrab, w wide and h high, standing on z0."""
    right = [(1.0, 0.0), (1.0, 0.53)]
    for q in (((1.0, 0.67), (0.72, 0.735), (0.41, 0.81)), ((0.19, 0.867), (0.075, 0.922), (0.0, 1.0))):
        right += _bezier(right[-1], q)
    right = [p for p in right if p[1] < 0.9] + [(0.0, 0.985)]  # a finer point would fold when its edge is softened
    pts = right + [(-x, z) for x, z in reversed(right[:-1])]
    return [(cx + x * w / 2, z0 + z * h) for x, z in pts]


def place(objs, at=(0, 0, 0), turn=(0, 0, 0)):
    """Turns a group about its own origin (degrees about x, y, z), then moves it."""
    bpy.context.view_layer.update()
    m = Matrix.Translation(at) @ Euler([math.radians(a) for a in turn]).to_matrix().to_4x4()
    for o in objs:
        o.matrix_world = m @ o.matrix_world
    return objs


def outline(points, wide, depth, y, mat):
    """A raised line round a shape, for example gold tooling."""
    return r.tube([(x, y, z) for x, z in points], wide, mat, True)


def tick(size, cx, cz, y, mat, thick=0.13):
    p = [(cx - 0.42 * size, y, cz + 0.02 * size), (cx - 0.12 * size, y, cz - 0.3 * size), (cx + 0.46 * size, y, cz + 0.36 * size)]
    return [r.tube(p, thick * size, mat)] + [r.ball(thick * size, q, mat) for q in p]


def line(x0, x1, z, y, mat, high=0.1):
    return k.plate(k.rounded_rect(x1 - x0, high, high * 0.48, (x0 + x1) / 2, z), 0.05, (0, y, 0), mat, 0.014)


def pen(c, length=2.0):
    """A gold fountain pen along z, its nib at the origin."""
    s = length / 2.0
    prof = lambda pts: [(a * s, b * s) for a, b in r.soft(pts, 5)]  # noqa: E731
    return [
        r.lathe(prof([(0.0, 0.0), (0.03, 0.03), (0.1, 0.24), (0.105, 0.36), (0.0, 0.37)]), c["gold"], 40),
        r.lathe(prof([(0.0, 0.34), (0.13, 0.35), (0.165, 0.6), (0.18, 1.05), (0.0, 1.06)]), c["gold"], 48),
        r.lathe(prof([(0.0, 1.03), (0.195, 1.03), (0.2, 1.08), (0.195, 1.14), (0.0, 1.14)]), c["gold"], 48),
        r.lathe(prof([(0.0, 1.12), (0.185, 1.13), (0.19, 1.5), (0.165, 1.9), (0.1, 1.98), (0.0, 2.0)]), c["gold"], 48),
    ]


def ribbon(w, h, cx, z_top, y, mat, depth=0.09, notch=0.28):
    p = [(cx - w / 2, z_top), (cx - w / 2, z_top - h), (cx, z_top - h + w * notch * 1.6), (cx + w / 2, z_top - h), (cx + w / 2, z_top)]
    return k.plate(p, depth, (0, y, 0), mat, 0.025)


def melt(objs, voxel=0.035, smooth=12):
    """Joins overlapping solids into one carved piece."""
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    o = bpy.context.object
    m = o.modifiers.new("Melt", "REMESH")
    m.mode, m.voxel_size, m.use_smooth_shade = "VOXEL", voxel, True
    m = o.modifiers.new("Soft", "SMOOTH")
    m.factor, m.iterations = 0.5, smooth
    return o


def limb(p, q, r0, r1, mat, n=14):
    """A rounded bar from p to q that goes from radius r0 to r1."""
    out = []
    for i in range(n + 1):
        t = i / n
        out.append(r.ball(r0 + (r1 - r0) * t, tuple(a + (b - a) * t for a, b in zip(p, q)), mat))
    return out
