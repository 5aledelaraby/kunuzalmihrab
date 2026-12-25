"""The reciters: a studio microphone on a desk stand, blue lacquer, brass and a woven wire head."""
import math

import bpy
from mathutils import Matrix

import icon_kit as k
import real_kit as r

VIEW, CENTER, REAL = 3.6, (0, 0, 1.55), True


def build(m):
    brass, steel = r.brass(), r.brass("#e6dfd2", 0.26)
    blue, dark = r.lacquer("#0f4aa8"), r.plain("#181a22", 0.7)
    # the microphone, upright; z = 0 is where the clip holds it
    mic = []
    head = [(0.7 * math.sin(math.radians(a)), 1.12 - 0.76 * math.cos(math.radians(a))) for a in range(36, 178, 7)]
    mic.append(r.wire_mesh(head, steel, 36, 0.04))
    mic.append(r.lathe(r.soft([(0.34, 0.42), (0.58, 0.75), (0.61, 1.1), (0.46, 1.55), (0.01, 1.8)]), dark, 64))
    mic.append(r.lathe(r.soft([(0.0, 1.02), (0.73, 1.02), (0.755, 1.07), (0.755, 1.19), (0.73, 1.24), (0.0, 1.24)], 5), brass))
    mic.append(r.lathe(r.soft([(0.0, 0.34), (0.46, 0.34), (0.5, 0.39), (0.5, 0.52), (0.46, 0.57), (0.0, 0.57)], 5), brass))
    mic.append(r.lathe(r.soft([(0.0, -0.98), (0.24, -0.98), (0.29, -0.92), (0.32, -0.5), (0.41, 0.2), (0.43, 0.36)], 6), blue))
    mic.append(r.lathe(r.soft([(0.27, -0.84), (0.31, -0.83), (0.315, -0.74), (0.29, -0.72)], 5), brass))
    clip = r.lathe(r.soft([(0.34, -0.2), (0.45, -0.2), (0.47, -0.16), (0.48, 0.1), (0.46, 0.14), (0.36, 0.14)], 5), brass)
    mic.append(clip)
    bpy.context.view_layer.update()
    t = Matrix.Translation((-0.16, 0, 1.42)) @ Matrix.Rotation(math.radians(27), 4, "Y")
    for o in mic:
        o.matrix_world = t @ o.matrix_world
    # the stand
    r.lathe(r.soft([(0.0, 0), (0.84, 0), (0.88, 0.06), (0.85, 0.15), (0.5, 0.25), (0.2, 0.31), (0.0, 0.32)], 6), blue, 128)
    r.lathe(r.soft([(0.84, 0.0), (0.905, 0.0), (0.92, 0.06), (0.9, 0.11), (0.85, 0.12)], 4), brass, 128)
    r.lathe(r.soft([(0.0, 0.24), (0.2, 0.28), (0.13, 0.4), (0.1, 0.62), (0.1, 0.95), (0.16, 1.02), (0.0, 1.06)], 6), brass, 64)
    r.tube([(0, 0, 0.95), (0.0, 0, 1.12), (-0.06, 0, 1.24), (-0.14, 0, 1.36)], 0.13, brass)
