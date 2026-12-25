"""Real-looking materials and shapes on top of icon_kit: leather, paper, brass, lacquer, polished stone,
wire mesh, silk. An icon that wants them sets REAL = True and calls these from its build()."""
import math

import bpy

from icon_kit import _finish, lin
from palette import COLOR as C


def studio_light():
    """A photo studio around the object: bright softbox above, dim floor. Metal and polish need it to reflect."""
    s = bpy.context.scene
    nt = s.world.node_tree
    n, ln = nt.nodes, nt.links
    bg = n["Background"]
    co, sep, ramp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeValToRGB")
    ln.new(co.outputs["Generated"], sep.inputs[0])
    ln.new(sep.outputs["Z"], ramp.inputs[0])
    ln.new(ramp.outputs[0], bg.inputs["Color"])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (0.24, 0.2, 0.165, 1)
    e[1].position, e[1].color = 0.95, (1, 0.98, 0.95, 1)
    for pos, c in ((0.42, (0.26, 0.23, 0.2, 1)), (0.52, (0.5, 0.47, 0.43, 1)), (0.75, (0.62, 0.6, 0.57, 1))):
        e.new(pos).color = c
    bg.inputs["Strength"].default_value = 0.85
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.view_settings.exposure = 0.45


def _mat(name, color, **kw):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(color)
    for k, v in kw.items():
        b.inputs[k.replace("_", " ")].default_value = v
    return m, m.node_tree, b


def _coords(nt, scale=(1, 1, 1)):
    co, mp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    nt.links.new(co.outputs["Object"], mp.inputs["Vector"])
    return mp.outputs[0]


def _noise(nt, vec, scale, detail=6, rough=0.55, distortion=0.0):
    t = nt.nodes.new("ShaderNodeTexNoise")
    for k, v in (("Scale", scale), ("Detail", detail), ("Roughness", rough), ("Distortion", distortion)):
        t.inputs[k].default_value = v
    nt.links.new(vec, t.inputs["Vector"])
    return t.outputs[0]


def _bump(nt, b, height, strength, distance):
    n = nt.nodes.new("ShaderNodeBump")
    n.inputs["Strength"].default_value, n.inputs["Distance"].default_value = strength, distance
    nt.links.new(height, n.inputs["Height"])
    nt.links.new(n.outputs[0], b.inputs["Normal"])


def _mix(nt, b, fac, c1, c2, lo=0.35, hi=0.65):
    r = nt.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].position, r.color_ramp.elements[0].color = lo, lin(c1)
    r.color_ramp.elements[1].position, r.color_ramp.elements[1].color = hi, lin(c2)
    nt.links.new(fac, r.inputs[0])
    nt.links.new(r.outputs[0], b.inputs["Base Color"])


def leather(dark, light, scale=26):
    m, nt, b = _mat("Leather", light, Roughness=0.46, Specular_IOR_Level=0.45, Coat_Weight=0.12, Coat_Roughness=0.35)
    v = _coords(nt)
    _mix(nt, b, _noise(nt, v, 2.2, 5, 0.6), dark, light, 0.3, 0.7)
    cell = nt.nodes.new("ShaderNodeTexVoronoi")
    cell.feature = "SMOOTH_F1"
    cell.inputs["Scale"].default_value = scale
    nt.links.new(v, cell.inputs["Vector"])
    _bump(nt, b, cell.outputs["Distance"], 0.35, 0.02)
    return m


def paper(color="#f3e6cb", edge=None):
    """edge = "z" or "x": the side of a paper block, with the sheets showing as fine lines across that axis."""
    m, nt, b = _mat("Paper", color, Roughness=0.85, Specular_IOR_Level=0.2)
    if edge:
        v = _coords(nt, (60, 0.6, 0.6) if edge == "x" else (0.6, 0.6, 60))
        h = _noise(nt, v, 1.0, 3)
        _mix(nt, b, h, "#c9ad7d", color, 0.33, 0.6)
        _bump(nt, b, h, 0.5, 0.02)
    else:
        _bump(nt, b, _noise(nt, _coords(nt), 40, 4), 0.12, 0.01)
    return m


def brass(color="#f2c462", rough=0.24):
    m, nt, b = _mat("Brass", color, Metallic=1.0, Roughness=rough)
    r = nt.nodes.new("ShaderNodeMapRange")
    r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = rough * 0.75, rough * 1.5
    nt.links.new(_noise(nt, _coords(nt), 7, 5), r.inputs[0])
    nt.links.new(r.outputs[0], b.inputs["Roughness"])
    return m


def lacquer(color):
    return _mat("Lacquer", color, Roughness=0.3, Coat_Weight=1.0, Coat_Roughness=0.05)[0]


def stone(dark, light):
    """Polished stone with soft veins."""
    m, nt, b = _mat("Stone", light, Roughness=0.16, Coat_Weight=0.8, Coat_Roughness=0.04, Subsurface_Weight=0.12)
    b.inputs["Subsurface Scale"].default_value = 0.08
    info = nt.nodes.new("ShaderNodeObjectInfo")
    add = nt.nodes.new("ShaderNodeVectorMath")
    nt.links.new(_coords(nt), add.inputs[0])
    nt.links.new(info.outputs["Random"], add.inputs[1])
    sc = nt.nodes.new("ShaderNodeVectorMath")
    sc.operation = "SCALE"
    sc.inputs["Scale"].default_value = 1.0
    nt.links.new(add.outputs[0], sc.inputs[0])
    _mix(nt, b, _noise(nt, sc.outputs[0], 5.5, 7, 0.6, 1.6), dark, light, 0.36, 0.68)
    return m


def silk(color):
    return _mat("Silk", color, Roughness=0.42, Sheen_Weight=0.6)[0]


def plain(color, rough=0.6):
    return _mat("Plain", color, Roughness=rough)[0]


def lathe(profile, mat, n=96, loc=(0, 0, 0)):
    """Turned object: (radius, z) points spun round the vertical."""
    verts, faces = [], []
    for r, z in profile:
        verts += [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)]
    for j in range(len(profile) - 1):
        for i in range(n):
            faces.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    return mesh(verts, faces, mat, loc)


def mesh(verts, faces, mat, loc=(0, 0, 0), smooth=True):
    me = bpy.data.meshes.new("Mesh")
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new("Mesh", me)
    o.location = loc
    bpy.context.scene.collection.objects.link(o)
    _finish(o, mat)
    if not smooth:
        for p in me.polygons:
            p.use_smooth = False
    return o


def soft(points, steps=8):
    """Rounds a turned profile: a smooth curve through the points."""
    out = []
    p = [points[0]] + list(points) + [points[-1]]
    for i in range(1, len(p) - 2):
        for s in range(steps):
            t = s / steps
            out.append(tuple(
                0.5 * ((2 * p[i][k]) + (-p[i - 1][k] + p[i + 1][k]) * t + (2 * p[i - 1][k] - 5 * p[i][k] + 4 * p[i + 1][k] - p[i + 2][k]) * t * t
                       + (-p[i - 1][k] + 3 * p[i][k] - 3 * p[i + 1][k] + p[i + 2][k]) * t ** 3) for k in (0, 1)))
    return out + [points[-1]]


def wire_mesh(profile, mat, n=44, thick=0.02, loc=(0, 0, 0)):
    """A woven wire basket on a turned profile, with diagonal wires."""
    verts, faces = [], []
    for j, (r, z) in enumerate(profile):
        a0 = (j % 2) * math.pi / n
        verts += [(r * math.cos(2 * math.pi * i / n + a0), r * math.sin(2 * math.pi * i / n + a0), z) for i in range(n)]
    for j in range(len(profile) - 2):
        o = j % 2
        for i in range(n):  # diamonds: one point below, two beside, one above
            faces.append((j * n + i, (j + 1) * n + (i + o) % n, (j + 2) * n + i, (j + 1) * n + (i + o - 1) % n))
    ob = mesh(verts, faces, mat, loc)
    w = ob.modifiers.new("Wire", "WIREFRAME")
    w.thickness = thick
    w.use_even_offset = False
    return ob


def tube(points, radius, mat, closed=False, taper=None):
    """A round cord or bar through 3D points."""
    c = bpy.data.curves.new("Tube", "CURVE")
    c.dimensions = "3D"
    c.bevel_depth, c.bevel_resolution = radius, 6
    sp = c.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for i, (p, xyz) in enumerate(zip(sp.points, points)):
        p.co = (*xyz, 1)
        p.radius = taper(i / (len(points) - 1)) if taper else 1
    sp.use_cyclic_u = closed
    o = bpy.data.objects.new("Tube", c)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(mat)
    return o


def ball(r, loc, mat, squash=1.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=r, location=loc)
    o = bpy.context.object
    o.scale = (1, 1, squash)
    return _finish(o, mat)


def plaster(dark, light):
    """A hand-smoothed wall."""
    m, nt, b = _mat("Plaster", light, Roughness=0.8, Specular_IOR_Level=0.25)
    v = _coords(nt)
    _mix(nt, b, _noise(nt, v, 0.9, 6, 0.55), dark, light, 0.3, 0.7)
    _bump(nt, b, _noise(nt, v, 7, 8, 0.6), 0.12, 0.02)
    return m


def wood(dark, light):
    m, nt, b = _mat("Wood", light, Roughness=0.42, Coat_Weight=0.25, Coat_Roughness=0.25)
    v = _coords(nt, (1.2, 14, 14))
    n = _noise(nt, v, 1.6, 8, 0.6, 0.8)
    _mix(nt, b, n, dark, light, 0.35, 0.68)
    _bump(nt, b, n, 0.15, 0.01)
    return m


def glow(color, strength):
    """Lit glass."""
    m, nt, b = _mat("Glow", color, Roughness=0.3, Emission_Strength=strength)
    b.inputs["Emission Color"].default_value = lin(color)
    return m


def set_materials():
    """The materials of the icon set: only the four colours of the design system, and paper."""
    return dict(
        emerald=leather(C["emerald"], C["emerald_worn"], 34),
        jade=leather(C["jade_deep"], C["jade"], 34),
        ivory=leather(C["ivory_worn"], C["ivory"], 34),
        gold=brass(C["metal"], 0.26),
        page=paper(C["page"]),
        pages=paper(C["pages_x"], "x"),
        emerald_line=plain(C["emerald"], 0.6),
        jade_stone=stone(C["stone_dark"], C["stone_light"]),
        silk=silk(C["silk"]),
    )
