"""The home page's picture, in the look of the logo's carved stone: the logo's mihrab cut out of one white stone,
its gold gem inside a true cavity, and an open mushaf in front, against a blue wall.
The mihrab stands on the left; the right half is calm wall, for the site's name and the buttons.
The pages carry plain lines only: no Quran text is imitated."""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

import icon_kit as k
import real_kit as r
import shapes as s
from mushaf import open_mushaf
from palette import COLOR as C

CX = -2.55  # the middle of the mihrab
BASE, WIDE, HIGH = 0.3, 3.35, 4.25  # the step, and the mihrab on it
FRONT, BACK, DEEP = -0.78, 0.05, 0.6


def grow(pts, d):
    """Pushes an outline out (d > 0) or in (d < 0) by the same distance all round."""
    out, n = [], len(pts)
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) < 0:
        pts = pts[::-1]
    for i in range(n):
        a, b, c = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        u, v = (b - a).normalized(), (c - b).normalized()
        n1, n2 = Vector((u.y, -u.x)), Vector((v.y, -v.x))
        m = (n1 + n2).normalized()
        out.append(tuple(b + m * (d / max(m.dot(n1), 0.3))))
    return out


def loft(sections, mat):
    """A solid through outlines at given depths, front to back: (outline, y)."""
    bm = bmesh.new()
    rows = [[bm.verts.new((x, y, z)) for x, z in pts] for pts, y in sections]
    n = len(rows[0])
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1][::-1])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("Stone")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("Stone", me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat)
    return o


def soften(o, angle=26):
    """Smooth where the stone curves, crisp where it was cut."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < math.radians(angle)
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(o.data)
    bm.free()


def outline(w, h, z0):
    pts = s.mihrab(w, h, z0, CX)
    out = [pts[0]]
    for p in pts[1:]:
        if math.dist(p, out[-1]) > 0.01:
            out.append(p)
    return out


def mihrab(stone):
    out, inn = outline(WIDE, HIGH, BASE), outline(WIDE * 0.7, HIGH * 0.76, BASE + 0.22)
    b, c = 0.03, 0.1
    block = loft([(grow(out, -b), FRONT), (grow(out, -b * 0.3), FRONT + b * 0.3), (out, FRONT + b), (out, BACK)], stone)
    cut = loft([(grow(inn, c + 0.03), FRONT - 0.03), (inn, FRONT + c), (inn, FRONT + DEEP)], stone)
    m = block.modifiers.new("Niche", "BOOLEAN")
    m.object, m.operation, m.solver = cut, "DIFFERENCE", "EXACT"
    bpy.context.view_layer.objects.active = block
    block.select_set(True)
    bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(cut)
    soften(block)
    return block


def gem(mat, cx, cz, w, y):
    """The logo's own gem: a small mihrab in flat facets, w wide, its back at depth y."""
    shape = [(0, 1.545), (0.62, 0.97), (1, 0.19), (1, -1.03), (0.62, -1.42), (-0.62, -1.42), (-1, -1.03), (-1, 0.19), (-0.62, 0.97)]
    h = w / 2
    ring = lambda q: [(cx + x * h * q, cz + z * h * q) for x, z in shape]  # noqa: E731
    o = loft([(ring(0.5), y - 0.94 * w), (ring(0.76), y - 0.84 * w), (ring(1.0), y - 0.62 * w), (ring(1.0), y - 0.46 * w), (ring(0.8), y)], mat)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    top = min(bm.faces, key=lambda f: f.calc_center_median().y)
    v = list(top.verts)
    bmesh.ops.delete(bm, geom=[top], context="FACES_ONLY")
    ridge = bm.verts.new((cx, y - 1.08 * w, cz + 0.1 * w))
    for a, b in zip(v, v[1:] + v[:1]):
        bm.faces.new((a, b, ridge))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def wall(mat_scale=5.2):
    """Blue plaster, brightest round the mihrab and dark toward the words."""
    m = r.plaster(C["wall_dark"], C["wall_dark"])
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    co, d, q = (nt.nodes.new(f"ShaderNode{n}") for n in ("NewGeometry", "VectorMath", "ValToRGB"))
    d.operation = "DISTANCE"
    d.inputs[1].default_value = (CX, 0, 2.9)
    nt.links.new(co.outputs["Position"], d.inputs[0])
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "DIVIDE"
    mul.inputs[1].default_value = mat_scale
    nt.links.new(d.outputs["Value"], mul.inputs[0])
    nt.links.new(mul.outputs[0], q.inputs[0])
    e = q.color_ramp.elements
    e[0].position, e[0].color = 0.25, k.lin(C["wall_light"])
    e[1].position, e[1].color = 1.0, k.lin(C["wall_dark"])
    q.color_ramp.interpolation = "EASE"
    nt.links.new(q.outputs[0], b.inputs["Base Color"])
    return m


def build(width=1600, height=900, samples=128, middle=False):
    """middle: the mihrab stands in the middle, for a page that puts its words under the picture."""
    k.studio(size=64, samples=samples)
    r.studio_light()
    sc = bpy.context.scene
    sc.render.film_transparent = False
    sc.render.resolution_x, sc.render.resolution_y = width, height
    sc.cycles.max_bounces = 6
    for o in list(sc.objects):
        if o.type == "LIGHT":
            bpy.data.objects.remove(o)
    sc.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.34
    sc.view_settings.exposure = 0.1

    c = r.set_materials()
    stone = c["stone"]
    gold = r._mat("Gem", C["hero_gem"], Metallic=0.85, Roughness=0.24)[0]
    k.box((40, 0.1, 20), (0, 0.1, 5), wall(), 0.01)
    k.box((40, 20, 0.1), (0, -9.9, -0.05), r.plain(C["floor"], 0.35), 0.01)
    k.box((4.2, 3.0, BASE), (CX, -1.05, BASE / 2), stone, 0.035)
    k.box((4.6, 3.4, BASE * 0.45), (CX, -1.05, BASE * 0.225), stone, 0.03)
    mihrab(stone)
    r.tube([(x, FRONT - 0.005, z) for x, z in outline(WIDE * 0.86, HIGH * 0.885, BASE + 0.1)], 0.018, c["gold"], True)
    gem(gold, CX, 2.72, 0.92, FRONT + DEEP)

    group = open_mushaf(dict(page=stone, pages=c["shade"], ink=c["blue"], rim=c["gold"], cover=stone, panel=c["blue"], stand=stone))
    bpy.context.view_layer.update()
    place = Matrix.Translation((CX, -1.75, BASE + 0.8)) @ Matrix.Rotation(math.radians(20), 4, "X") @ Matrix.Scale(1.0, 4)
    for o in group:
        o.matrix_world = place @ o.matrix_world

    # one clear light from the upper left cuts the edges; soft cards only the gold sees
    k._area("Key", (CX - 4.2, -6.2, 6.8), 1.6, 760, (1, 0.98, 0.95), (CX, 0, 2.0))
    k._area("Fill", (CX + 5.5, -6.0, 2.2), 4.0, 120, (0.86, 0.92, 1), (CX, 0, 2.0))
    k._area("Side", (4.5, -5.5, 6.5), 6.0, 120, (0.85, 0.9, 1), (2.5, 0, 2))
    for i, (x, y, z, size, watt) in enumerate(((-0.3, -5.0, 2.4, 2.6, 70), (-2.4, -4.6, 3.6, 3.0, 110), (2.7, -4.4, 3.2, 2.2, 90), (0.9, -4.6, 5.4, 2.0, 70), (-1.6, -5.2, 1.2, 2.4, 90))):
        card = k._area(f"Card{i}", (CX + x, y, z), size, watt, (1, 0.9, 0.74), (CX, 0, 2.7))
        card.visible_diffuse = False
        card.data.use_shadow = False

    glow = bpy.data.objects.new("Glow", bpy.data.lights.new("Glow", "POINT"))
    glow.data.energy, glow.data.shadow_soft_size, glow.data.color = 9, 0.25, (1, 0.78, 0.42)
    glow.location, glow.visible_camera, glow.visible_glossy = (CX, FRONT + 0.1, 1.55), False, False
    sc.collection.objects.link(glow)

    cam = sc.camera
    dist = 17  # straight in front of the mihrab; the shift of the lens brings in the wall beside it
    cam.data.sensor_width, cam.data.lens = 36, 36 * dist / 9.9
    cam.location, cam.rotation_euler = (CX, -dist, 3.3), (math.pi / 2, 0, 0)
    cam.data.shift_x, cam.data.shift_y = (0 if middle else -CX / 9.9 * 1.02), -0.1
    return sc
