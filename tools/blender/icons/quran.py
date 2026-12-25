"""The Quran: an open mushaf on its carved stand. The pages carry plain lines only, no imitated text."""
import math

import bpy
from mathutils import Matrix

import icon_kit as k
import real_kit as r
from mushaf import open_mushaf

VIEW, CENTER, REAL = 3.3, (0, 0, 1.05), True


def build(_):
    group = open_mushaf(
        r.paper("#fff0c8"),
        r.paper("#f3dfb4", "z"),
        r.plain("#5a4526", 0.8),
        r.brass(k.BRAND["gold"], 0.32),
        r.leather(k.BRAND["emerald"], "#17705c", 40),
        r.wood("#4a2a17", "#8a5730"),
        bold=True,
    )
    bpy.context.view_layer.update()
    place = Matrix.Translation((0, 0, 0.95)) @ Matrix.Rotation(math.radians(26), 4, "X")
    for o in group:
        o.matrix_world = place @ o.matrix_world
    k.set_angle(group)
