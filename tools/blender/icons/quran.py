"""The Quran: an open mushaf on its carved stand. The pages carry plain lines only, no imitated text."""
import math

import bpy
from mathutils import Matrix

import icon_kit as k
import real_kit as r
from mushaf import open_mushaf
from palette import COLOR as C

VIEW, CENTER, REAL = 3.3, (0, 0, 1.05), True


def build(_):
    group = open_mushaf(
        r.paper(C["page"]),
        r.paper(C["pages_z"], "z"),
        r.plain(C["emerald"], 0.8),
        r.brass(C["metal"], 0.26),
        r.leather(C["jade_deep"], C["jade"], 40),
        r.wood(C["wood_dark"], C["wood_light"]),
        bold=True,
    )
    bpy.context.view_layer.update()
    place = Matrix.Translation((0, 0, 0.95)) @ Matrix.Rotation(math.radians(36), 4, "X")
    for o in group:
        o.matrix_world = place @ o.matrix_world
    k.set_angle(group)
