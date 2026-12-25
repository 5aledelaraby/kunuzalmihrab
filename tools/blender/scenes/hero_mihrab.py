"""The home page's picture: a mushaf on its stand in front of a lit mihrab, on an emerald wall.
The mihrab stands on the left; the right half is calm wall, for the site's name and the buttons.
The pages carry plain lines only: no Quran text is imitated."""
import math

import bpy
from mathutils import Matrix

import icon_kit as k
import real_kit as r
from mushaf import open_mushaf
from palette import COLOR as C

CX = -2.55  # the middle of the mihrab
W0, SPRING, APEX, DEPTH = 1.42, 2.35, 4.3, 1.15


def arch_half(z, grow=0.0):
    """Half the width of the pointed arch at height z."""
    w, top = W0 + grow, APEX + grow * 1.35
    if z <= SPRING:
        return w
    h = top - SPRING
    R = (w * w + h * h) / (2 * w)  # each side is an arc that meets the other in a point
    return max(0.0, math.sqrt(max(0.0, R * R - (z - SPRING) ** 2)) - (R - w))


def arch_outline(grow=0.0, z0=0.0, n=40):
    top = APEX + grow * 1.35
    zs = [z0, SPRING] + [SPRING + (top - SPRING) * math.sin(math.pi / 2 * i / n) for i in range(1, n + 1)]
    right = [(CX + arch_half(z, grow), z) for z in zs]
    return right + [(2 * CX - x, z) for x, z in reversed(right[:-1])]


def niche(mat, base, n=48, m=60):
    verts, faces = [], []
    zs = [base + (SPRING - base) * j / 12 for j in range(12)] + [SPRING + (APEX - SPRING) * math.sin(math.pi / 2 * j / m) for j in range(m + 1)]
    for z in zs:
        w = arch_half(z)
        for i in range(n + 1):
            a = math.pi * i / n
            verts.append((CX + w * math.cos(a), DEPTH * (w / W0) * math.sin(a), z))
    for j in range(len(zs) - 1):
        for i in range(n):
            q = j * (n + 1) + i
            faces.append((q, q + 1, q + n + 2, q + n + 1))
    return r.mesh(verts, faces, mat)


def band(g0, g1, depth, y, mat, bevel):
    """A moulding that runs round the arch between two sizes of it, down to the floor."""
    out, inn = arch_outline(g1), arch_outline(g0)
    return k.plate(out + inn[::-1], depth, (0, y, 0), mat, bevel)


def lattice(mat, base):
    """Stars and crosses in low relief on the back of the niche: the stars touch, the crosses are what is left."""
    o = []
    step = 0.46
    for row in range(9):
        z = base + 0.5 + row * step
        w, d = arch_half(z), DEPTH * arch_half(z) / W0
        if w < 0.6:
            break
        # equal steps along the curve of the wall, counted from the middle of the back
        a, run = math.pi / 2, 0.0
        places = [a]
        while a > 0.28:
            a -= 0.002
            run += 0.002 * math.hypot(w * math.sin(a), d * math.cos(a))
            if run >= step:
                run = 0.0
                places += [a, math.pi - a]
        for a in places:
            dx, dy = -w * math.sin(a), d * math.cos(a)
            rib = k.plate(k.star8(step / 2), 0.03, (0, 0, 0), mat, 0.008, k.star8(step / 2 - 0.034))
            rib.rotation_euler = (math.pi / 2, 0, math.atan2(-dy, -dx))
            rib.location = (CX + (w - 0.022) * math.cos(a), (d - 0.022) * math.sin(a), z)
            o.append(rib)
    return o


def lamp(gold):
    """A mosque lamp on a chain: the light the niche seems to have."""
    z = 2.72
    glass = r.glow(C["lamp"], 1.5)
    body = r.soft([(0.1, 0.0), (0.13, 0.06), (0.25, 0.17), (0.29, 0.3), (0.24, 0.42), (0.14, 0.5), (0.17, 0.6), (0.25, 0.74)], 8)
    r.lathe(body, glass, 96, (CX, 0.3, z))
    for ring_r, ring_z, h in ((0.125, 0.03, 0.05), (0.297, 0.3, 0.03), (0.15, 0.51, 0.04), (0.255, 0.74, 0.03)):
        r.lathe(r.soft([(ring_r - 0.02, -h / 2), (ring_r + 0.012, -h / 2), (ring_r + 0.018, 0), (ring_r + 0.012, h / 2), (ring_r - 0.02, h / 2)], 4), gold, 96, (CX, 0.3, z + ring_z))
    r.lathe(r.soft([(0.0, -0.16), (0.03, -0.12), (0.045, -0.06), (0.1, 0.0), (0.12, 0.02)], 5), gold, 64, (CX, 0.3, z))
    for a in (30, 150, 270):
        x, y = 0.25 * math.cos(math.radians(a)), 0.25 * math.sin(math.radians(a))
        r.tube([(CX + x, 0.3 + y, z + 0.74), (CX, 0.3, z + 1.12)], 0.009, gold)
    r.tube([(CX, 0.3, z + 1.1), (CX, 0.3, 4.6)], 0.011, gold)


def build(width=1600, height=900, samples=128, middle=False):
    """middle: the mihrab stands in the middle, for a page that puts its words beside the picture."""
    k.studio(size=64, samples=samples)
    r.studio_light()
    s = bpy.context.scene
    s.render.film_transparent = False
    s.render.resolution_x, s.render.resolution_y = width, height
    s.cycles.max_bounces = 8
    for o in list(s.objects):
        if o.type == "LIGHT":
            bpy.data.objects.remove(o)
    s.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.16

    wall = r.plaster(C["wall_dark"], C["wall_light"])
    ivory = r.plaster(C["niche_dark"], C["niche_light"])
    gold, wood = r.brass(C["hero_metal"], 0.3), r.wood(C["hero_wood_dark"], C["hero_wood_light"])
    floor = r.lacquer(C["floor"])
    base = 0.3

    hole = arch_outline(0.0, -0.5)
    k.plate(k.rounded_rect(24, 14, 0.01, 2, 4), 0.02, (0, 0.012, 0), wall, 0.001, hole)
    niche(ivory, base - 0.02)
    lattice(ivory, base)
    lamp(gold)
    band(0.0, 0.1, 0.16, -0.05, gold, 0.03)
    band(0.1, 0.36, 0.1, -0.03, r.plaster(C["band_dark"], C["band_light"]), 0.02)
    band(0.36, 0.43, 0.14, -0.05, gold, 0.025)
    # the step in front, and the floor
    k.box((4.3, 3.2, base), (CX, -0.3, base / 2), ivory, 0.03)
    k.box((4.34, 3.24, 0.035), (CX, -0.3, base - 0.06), gold, 0.012)
    k.box((40, 20, 0.1), (0, -8, -0.05), floor, 0.01)

    paper, edge = r.paper(C["hero_page"]), r.paper(C["hero_pages"], "z")
    group = open_mushaf(paper, edge, r.plain(C["hero_ink"], 0.8), r.brass(C["hero_metal"], 0.35), r.leather(C["hero_cover_dark"], C["hero_cover_light"], 40), wood)
    bpy.context.view_layer.update()
    place = Matrix.Translation((CX, -0.95, base + 0.86)) @ Matrix.Rotation(math.radians(17), 4, "X") @ Matrix.Scale(1.12, 4)
    for o in group:
        o.matrix_world = place @ o.matrix_world

    # light: the lamp, a soft window from the left, a light on the pages, a wash along the calm wall
    d = bpy.data.lights.new("Lamp", "POINT")
    d.energy, d.shadow_soft_size, d.color = 38, 0.3, (1, 0.8, 0.55)
    o = bpy.data.objects.new("Lamp", d)
    o.location, o.visible_camera = (CX, -0.12, 3.05), False
    s.collection.objects.link(o)
    k._area("Window", (-7.5, -7, 7.5), 4.5, 260, (1, 0.95, 0.86), (CX, 0, 1.6))
    k._area("Pages", (CX - 0.6, -4.6, 5.6), 1.2, 120, (1, 0.93, 0.8), (CX, -0.95, 1.2))
    k._area("Wash", (2.2, -6, 7.5), 6, 520, (1, 0.96, 0.88), (1.6, 0, 2.2))

    cam = s.camera
    cam.location = (CX if middle else 0, -15, 3.7)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    cam.data.lens = 36 * 15 / 9.9
    cam.data.shift_y = -0.135
    cam.data.shift_x = 0.0
    s.view_settings.exposure = 0.3
