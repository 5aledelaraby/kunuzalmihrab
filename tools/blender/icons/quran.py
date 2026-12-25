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
        r.paper("#fff6e2"),
        r.paper("#f3dfb4", "z"),
        r.plain(k.BRAND["emerald"], 0.8),
        r.brass("#ecc987", 0.26),
        r.leather("#0b5948", k.BRAND["jade"], 40),
        r.wood("#3F2D0C", "#94672f"),
        bold=True,
    )
    bpy.context.view_layer.update()
    place = Matrix.Translation((0, 0, 0.95)) @ Matrix.Rotation(math.radians(36), 4, "X")
    for o in group:
        o.matrix_world = place @ o.matrix_world
    k.set_angle(group)
