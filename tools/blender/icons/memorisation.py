"""Memorising: a carved brain with a gold spark."""
import math

import bpy
from mathutils import Vector, noise

import icon_kit as k
import real_kit as r
import shapes as s
from palette import COLOR as C


def _half(side, mat):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7, radius=1)
    o = bpy.context.object
    tone = o.data.attributes.new("fold", "FLOAT", "POINT")
    for v in o.data.vertices:
        d = v.co.normalized()
        p = Vector((d.x * 0.92, d.y * 1.3, d.z * 0.95))
        if p.x * side < 0:  # flat where the halves meet
            p.x *= 0.2
        q = p * 1.15 + Vector((side * 4.3, 2.1, 0.4))
        q += 0.45 * Vector((noise.noise(q * 1.2), noise.noise(q * 1.2 + Vector((9, 0, 0))), noise.noise(q * 1.2 + Vector((0, 9, 0)))))
        fold = abs(math.sin(math.pi * 4.2 * noise.noise(q))) ** 0.55
        tone.data[v.index].value = fold
        v.co = p * (0.86 + 0.2 * fold)
    o.location = (side * 0.1, 0, 0)
    return k._finish(o, mat)


def _stone(c):
    """White on the folds and blue in the grooves, so that they still show at the size of a phone's menu."""
    m, nt, b = r._mat("Brain", C["white"], Roughness=0.62, Specular_IOR_Level=0.22)
    a = nt.nodes.new("ShaderNodeAttribute")
    a.attribute_name = "fold"
    r._mix(nt, b, a.outputs["Fac"], C["blue"], C["white"], 0.12, 0.5)
    return m


def _spark(size, x, z, mat):
    p = []
    for i in range(32):
        a = 2 * math.pi * i / 32
        q = abs(math.cos(a)) ** 0.5, abs(math.sin(a)) ** 0.5
        m = 1 / (q[0] + q[1]) ** 2 * 1.0
        p.append((x + size * m * math.cos(a), z + size * m * math.sin(a)))
    return k.plate(p, 0.2, (0, -0.9, 0), mat, 0.02)


def build(c):
    stone = _stone(c)
    o = s.place([_half(-1, stone), _half(1, stone)], (0, 0, 1.35), (86, 0, 0))
    return o + [_spark(0.62, 1.05, 2.5, c["gold"])]
