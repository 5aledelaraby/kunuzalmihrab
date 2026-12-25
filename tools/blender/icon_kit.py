"""Shared studio for the site's 3D icons: one camera, one light set, one set of materials,
so every icon made with it matches the others. The icons themselves are in icons/."""
import math
import re
from pathlib import Path

import bpy
import bmesh  # comes with bpy, so after it
from mathutils import Matrix, Vector

# the site's own colours, read from the design system: emerald, jade, gold, ivory
_TOKENS = (Path(__file__).resolve().parents[2] / "packages/design-system/src/tokens.ts").read_text("utf-8")
BRAND = dict(re.findall(r'(\w+): "(#[0-9A-Fa-f]{6})"', _TOKENS[_TOKENS.index("export const brand") : _TOKENS.index("export interface")]))

THEMES = {
    # main, main-dark, gold, cream, cream-dark (sRGB hex)
    "site": dict(main="#004630", deep="#003324", gold="#d6a75c", cream="#f6e7cf", cream2="#dcc4a0"),
    "light": dict(main="#2b8a68", deep="#1c6a4f", gold="#e0b055", cream="#fbf0de", cream2="#e6d2b2"),
}


def lin(h):
    c = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


def material(name, color, rough=0.4, metal=0.0, coat=0.0, spec=0.5):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"].inputs
    b["Base Color"].default_value = lin(color)
    b["Roughness"].default_value = rough
    b["Metallic"].default_value = metal
    b["Coat Weight"].default_value = coat
    b["Specular IOR Level"].default_value = spec
    b["Coat Roughness"].default_value = 0.25
    return m


def _aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


def _area(name, loc, size, energy, color=(1, 1, 1), target=(0, 0, 1.2)):
    d = bpy.data.lights.new(name, "AREA")
    d.energy, d.size, d.color = energy, size, color
    o = bpy.data.objects.new(name, d)
    o.location = loc
    bpy.context.scene.collection.objects.link(o)
    _aim(o, target)


def studio(theme="site", size=1024, samples=128, view=3.7, center=(0, 0, 1.3)):
    """Fresh scene. Objects stand on z=0 and face -Y. `view` is the width of the picture in units."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.render.resolution_x = s.render.resolution_y = size
    s.render.film_transparent = True
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.view_settings.view_transform = "Standard"

    w = bpy.data.worlds.new("World")
    if not w.node_tree:
        w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (1.0, 0.95, 0.88, 1)
    bg.inputs["Strength"].default_value = 0.4
    s.world = w

    _area("Key", (-4.5, -5.5, 6.5), 3.5, 520, (1, 0.97, 0.92))
    _area("Fill", (5, -5, 2.5), 5, 130, (1, 0.96, 0.9))
    _area("Rim", (3, 5, 5.5), 3, 320, (1, 0.93, 0.82))

    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    dist = 14
    el = math.radians(16)
    cam.location = Vector(center) + Vector((0, -math.cos(el), math.sin(el))) * dist
    cam.data.sensor_width = 36
    cam.data.lens = 36 * dist / view
    s.collection.objects.link(cam)
    _aim(cam, center)
    s.camera = cam

    t = THEMES[theme]
    return dict(
        main=material("Main", t["main"], 0.45, 0, 0.1, 0.22),
        deep=material("Deep", t["deep"], 0.55, spec=0.2),
        gold=material("Gold", t["gold"], 0.3, 0.85),
        cream=material("Cream", t["cream"], 0.6),
        cream2=material("Cream shade", t["cream2"], 0.65),
    )


def _finish(o, mat, smooth=40):
    o.data.materials.append(mat)
    if o.type == "MESH":
        for p in o.data.polygons:
            p.use_smooth = True
        bpy.context.view_layer.objects.active = o
    return o


def box(size, loc, mat, bevel=0.05, seg=5):
    """Box whose edges are all rounded."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    m = o.modifiers.new("Bevel", "BEVEL")
    m.width, m.segments = bevel, seg
    m.harden_normals = True
    return _finish(o, mat)


def plate(points, depth, loc, mat, bevel=0.03, hole=None):
    """A flat outline (x, z points) given thickness and soft edges; its face looks to -Y."""
    c = bpy.data.curves.new("Plate", "CURVE")
    c.dimensions, c.fill_mode = "2D", "BOTH"
    for ring in [points] + ([hole] if hole else []):
        sp = c.splines.new("POLY")
        sp.points.add(len(ring) - 1)
        for p, (x, z) in zip(sp.points, ring):
            p.co = (x, z, 0, 1)
        sp.use_cyclic_u = True
    c.extrude = max(depth / 2 - bevel, 0.0005)
    c.bevel_depth, c.bevel_resolution, c.offset = bevel, 5, -bevel
    o = bpy.data.objects.new("Plate", c)
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = loc
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(mat)
    return o


def rounded_rect(w, h, r, cx=0, cz=0, n=14, corners=(1, 1, 1, 1)):
    """Outline with rounded corners: bottom-right, top-right, top-left, bottom-left."""
    out = []
    spec = [(w / 2, -h / 2, -90), (w / 2, h / 2, 0), (-w / 2, h / 2, 90), (-w / 2, -h / 2, 180)]
    for (x, z, a0), on in zip(spec, corners):
        if not on:
            out.append((cx + x, cz + z))
            continue
        ox, oz = x - math.copysign(r, x), z - math.copysign(r, z)
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            out.append((cx + ox + r * math.cos(a), cz + oz + r * math.sin(a)))
    return out


def circle(r, cx=0, cz=0, n=72):
    return [(cx + r * math.cos(2 * math.pi * i / n), cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def crescent_solid(r, cx, cz, y, mat, thick=0.3, puff=1.0, open_deg=130, shift=0.42, inner=0.8, n=96, m=24):
    """A full, rounded crescent with clean pointed tips (an oval swept along the moon's middle line)."""
    ri, d = r * inner, r * shift
    x = (d * d + r * r - ri * ri) / (2 * d)
    a, b = math.acos(x / r), math.acos(max(-1, min(1, (x - d) / ri)))
    t = math.radians(open_deg)
    verts, faces = [], []
    half = (r - (ri - d)) / 2
    for i in range(n + 1):
        u = i / n
        pa, pb = a + (2 * math.pi - 2 * a) * u, b + (2 * math.pi - 2 * b) * u
        o, q = (r * math.cos(pa), r * math.sin(pa)), (d + ri * math.cos(pb), ri * math.sin(pb))
        mx, mz, hx, hz = (o[0] + q[0]) / 2, (o[1] + q[1]) / 2, (o[0] - q[0]) / 2, (o[1] - q[1]) / 2
        w = math.hypot(hx, hz)
        for j in range(m):
            c = 2 * math.pi * j / m
            px, pz = mx + hx * math.cos(c), mz + hz * math.cos(c)
            verts.append((cx + px * math.cos(t) - pz * math.sin(t), y + thick / 2 * puff * min(1, w / half) * math.sin(c),
                          cz + px * math.sin(t) + pz * math.cos(t)))
        if i:
            for j in range(m):
                p, k2 = (i - 1) * m, i * m
                faces.append((p + j, p + (j + 1) % m, k2 + (j + 1) % m, k2 + j))
    me = bpy.data.meshes.new("Crescent")
    me.from_pydata(verts, [], faces)
    me.validate()
    o = bpy.data.objects.new("Crescent", me)
    bpy.context.scene.collection.objects.link(o)
    _finish(o, mat)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return o


def star8(r, cx=0, cz=0, inner=0.765, rot=0):
    """Eight-pointed star (two crossed squares)."""
    return [
        (cx + (r if i % 2 == 0 else r * inner) * math.cos(rot + math.pi * i / 8), cz + (r if i % 2 == 0 else r * inner) * math.sin(rot + math.pi * i / 8))
        for i in range(16)
    ]


def ring(r, thick, loc, mat, axis="X"):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=thick, major_segments=64, minor_segments=20, location=loc,
                                     rotation=(0, math.pi / 2, 0) if axis == "X" else (math.pi / 2, 0, 0))
    return _finish(bpy.context.object, mat)


def turn(objs, yaw=0, lean=0, pivot=(0, 0, 0)):
    """Lean the group back, then turn it round the vertical, both in degrees."""
    p = Matrix.Translation(pivot)
    m = Matrix.Rotation(math.radians(yaw), 4, "Z") @ p @ Matrix.Rotation(math.radians(lean), 4, "X") @ p.inverted()
    bpy.context.view_layer.update()
    for o in objs:
        o.matrix_world = m @ o.matrix_world


SET_ANGLE = 18  # every icon of the set is turned by the same angle, in degrees


def set_angle(objs):
    turn(objs, SET_ANGLE)


def render(path):
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
