"""Shared studio for the site's 3D icons: one camera, one light set, one set of materials,
so every icon made with it matches the others. The icons themselves are in icons/."""
import math

import bpy
import bmesh  # comes with bpy, so after it
from mathutils import Matrix, Vector

def lin(h):
    c = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


def _aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


def _area(name, loc, size, energy, color=(1, 1, 1), target=(0, 0, 1.2)):
    d = bpy.data.lights.new(name, "AREA")
    d.energy, d.size, d.color = energy, size, color
    o = bpy.data.objects.new(name, d)
    o.location = loc
    bpy.context.scene.collection.objects.link(o)
    _aim(o, target)
    return o


TILT = 8  # the camera looks down on every icon by this angle, in degrees


def studio(size=1024, samples=128, center=(0, 0, 1.3)):
    """Fresh scene. Objects stand on z=0 and face -Y; relief() mounts them on their ground afterwards."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 5
    s.render.resolution_x = s.render.resolution_y = size
    s.render.film_transparent = True
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"

    w = bpy.data.worlds.new("World")
    if not w.node_tree:
        w.use_nodes = True
    s.world = w

    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    dist = 14
    el = math.radians(TILT)
    cam.location = Vector(center) + Vector((0, -math.cos(el), math.sin(el))) * dist
    cam.data.sensor_width = 36
    cam.data.lens = 36 * dist / 3.7
    s.collection.objects.link(cam)
    _aim(cam, center)
    s.camera = cam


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


def _extent(objs, m):
    """The box round some objects, measured in another frame of axes."""
    deps = bpy.context.evaluated_depsgraph_get()
    lo, hi = [1e9] * 3, [-1e9] * 3
    for o in objs:
        e = o.evaluated_get(deps)
        me = e.to_mesh()
        w = m @ e.matrix_world
        step = max(1, len(me.vertices) // 1500)
        for i in range(0, len(me.vertices), step):
            p = w @ me.vertices[i].co
            for a in range(3):
                lo[a], hi[a] = min(lo[a], p[a]), max(hi[a], p[a])
        e.to_mesh_clear()
    return Vector(lo), Vector(hi)


GROUND, FILL, RELIEF = 2.0, 0.76, 0.62  # half the ground's side; how much of it the object takes; the depth of the carving


def relief(objs, ground):
    """Mounts an object on its blue ground like the logo's own stone: the object is fitted to the ground, its depth is
    pressed together as in a carved relief, and its back is sunk into the ground. Then the light and the crop."""
    s, cam = bpy.context.scene, bpy.context.scene.camera
    bpy.context.view_layer.update()
    # x and y as the camera sees them, z toward the camera
    view = cam.matrix_world.to_3x3().to_4x4().inverted()
    lo, hi = _extent(objs, view)
    mid = (lo + hi) / 2
    f = 2 * GROUND * FILL / max(hi.x - lo.x, hi.y - lo.y)
    deep = f * min(RELIEF, 1.35 / (f * (hi.z - lo.z)))
    m = Matrix.Diagonal((f, f, deep, 1)) @ Matrix.Translation((-mid.x, -mid.y, -lo.z)) @ view
    turned = Matrix.Rotation(math.pi / 2, 4, "X")  # the ground stands in the x-z plane and faces -Y
    sink = Matrix.Translation((0, 0.1, 0))
    # an object can't hold a slant of its own, so the shapes themselves are moved
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        if o.data.users > 1:
            o.data = o.data.copy()
    s.view_layers[0].objects.active = objs[0]
    bpy.ops.object.convert(target="MESH")
    for o in objs:
        o.data.transform(sink @ turned @ m @ o.matrix_world)
        o.matrix_world = Matrix()
    g = plate(rounded_rect(2 * GROUND, 2 * GROUND, 0.92, n=24), 0.34, (0, 0.17, 0), ground, 0.05)

    k = GROUND  # the logo's light, for an object of this size
    az, el, r = math.radians(42), math.radians(34), 5.2 * k
    _area("Key", (-r * math.sin(az) * math.cos(el), -r * math.cos(az) * math.cos(el), r * math.sin(el) + 0.3 * k), 1.5 * k, 225 * k * k, (1, 1, 1), (0, 0, 0))
    fill = _area("Fill", (4.2 * k, -3.2 * k, 0.2 * k), 3.0 * k, 26 * k * k, (1, 1, 1), (0, 0, 0))
    fill.data.use_shadow = False
    for i, (x, y, z, size, watt) in enumerate(((-0.3, -5.0, -0.3, 3.0, 85), (-2.4, -4.6, 0.8, 3.3, 120), (2.7, -4.4, 0.5, 1.8, 24), (-3.4, -2.6, 0.9, 2.2, 95), (0.9, -4.6, 2.6, 1.6, 26), (3.4, -2.2, -0.6, 1.6, 45), (-0.5, -3.4, -3.0, 2.0, 60))):
        card = _area(f"Card{i}", (x * k, y * k, z * k), size * k, watt * k * k * 0.72, (1, 0.9, 0.74), (0, 0, 0))
        card.data.use_shadow = False
        card.visible_diffuse = False  # soft panels that only the gold sees
    bg = s.world.node_tree.nodes["Background"].inputs
    bg["Color"].default_value, bg["Strength"].default_value = (0.86, 0.91, 1, 1), 0.27
    s.view_settings.view_transform = "Standard"
    s.view_settings.exposure = 0.18

    cam.location, cam.rotation_euler = (0, -24, 0), (math.pi / 2, 0, 0)
    cam.data.lens = 36 * 24 / (2 * GROUND * 1.03)
    return g


def render(path):
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
