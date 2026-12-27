"""New pictures in the look of the site's own icon pack, for the four sections whose picture came from elsewhere:
contact, hijri, books, home. They are made in the pack's own green, and then coloured with the rest by recolour_pack.py.
Usage: python match.py NAME OUT_FOLDER [--stone] [--draft] [--blend]
--stone: white stone in place of the green, with emerald details, for an emerald ground."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import icon_kit as k  # noqa: E402
import real_kit as r  # noqa: E402

name, out = sys.argv[1], Path(sys.argv[2])
draft, stone = "--draft" in sys.argv, "--stone" in sys.argv


def skin(label, dark, light, rough, metal=0.0, grain=0.05):
    """A smooth satin body with a slight change of tone, as the pack has."""
    m, nt, b = r._mat(label, light, Roughness=rough, Metallic=metal, Specular_IOR_Level=0.4)
    v = r._coords(nt)
    r._mix(nt, b, r._noise(nt, v, 1.8, 3, 0.5), dark, light, 0.25, 0.75)
    r._bump(nt, b, r._noise(nt, v, 38, 3), grain, 0.01)
    return m


def turn(objs, yaw=0, lean=0):
    """Leans the group back, then turns it round the vertical, both in degrees."""
    m = Matrix.Rotation(math.radians(yaw), 4, "Z") @ Matrix.Rotation(math.radians(lean), 4, "X")
    bpy.context.view_layer.update()
    for o in objs:
        o.matrix_world = m @ o.matrix_world


def scene(view, center, el=20):
    k.studio(size=512 if draft else 768, samples=48 if draft else 160, center=center)
    s, cam = bpy.context.scene, bpy.context.scene.camera
    for o in list(s.objects):
        if o.type == "LIGHT":
            bpy.data.objects.remove(o)
    d, a = 11, math.radians(el)
    cam.location = Vector(center) + Vector((0, -math.cos(a), math.sin(a))) * d
    cam.data.lens = 36 * d / view
    k._aim(cam, center)
    r.studio_light()
    bg = s.world.node_tree.nodes["Background"]
    bg.inputs["Strength"].default_value = 0.7
    s.view_settings.view_transform, s.view_settings.look, s.view_settings.exposure = "Standard", "None", 0.42
    k._area("Key", (-4.5, -5.0, 7.5), 3.2, 330, (1, 0.97, 0.92))
    k._area("Fill", (5.5, -5, 2.5), 5, 60, (1, 0.96, 0.9))
    k._area("Rim", (3, 5, 5.5), 3, 160, (1, 0.93, 0.82))
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
    bpy.context.object.name, bpy.context.object.is_shadow_catcher = "Floor", True
    return dict(
        green=skin("Stone", "#eef1ee", "#fafbf9", 0.55, grain=0.02) if stone else skin("Green", "#0a4836", "#0f5a44", 0.5),
        detail=skin("Emerald", "#0a5f53", "#0c6e60", 0.5) if stone else skin("Green", "#0a4836", "#0f5a44", 0.5),
        gold=skin("Gold", "#c99442", "#dcae62", 0.38, 0.8, 0.03),
        cream=skin("Cream", "#ead6b4", "#f3e3c7", 0.62),
        page=skin("Page", "#efe0c4", "#f4e8d0", 0.7),
        brown=skin("Brown", "#38261b", "#4a3426", 0.5),
        dent=skin("Dent", "#cfb283", "#d8bd90", 0.7),
        lit=r._mat("Lit", "#ffd98a", Roughness=0.4, Emission_Color=k.lin("#ffc862"), Emission_Strength=0.45)[0],
    )


def hijri(c):
    W, H, mid = 2.7, 2.35, 1.175
    o = [k.plate(k.rounded_rect(W, H, 0.24, 0, mid), 0.2, (0, 0, 0), c["cream"], 0.07)]
    o.append(k.plate(k.rounded_rect(W, 0.56, 0.22, 0, H - 0.28, corners=(0, 1, 1, 0)), 0.3, (0, -0.02, 0), c["green"], 0.07))
    for x in (-0.8, 0, 0.8):
        o.append(k.ring(0.21, 0.07, (x, -0.02, H + 0.02), c["gold"]))
    for i in range(4):
        for j in range(3):
            o.append(k.plate(k.rounded_rect(0.4, 0.33, 0.06, -0.9 + i * 0.6, 1.46 - j * 0.48), 0.05, (0, -0.105, 0), c["dent"], 0.012))
    # the crescent that starts every Hijri month, where the khatmah's picture has its tick
    bx, bz, by = 0.86, 0.5, -0.3
    o.append(k.plate(k.circle(0.66, bx, bz), 0.26, (0, by, 0), c["gold"], 0.07))
    o.append(k.plate(k.circle(0.55, bx, bz), 0.1, (0, by - 0.12, 0), c["detail"], 0.03))
    o.append(k.crescent_solid(0.39, bx - 0.02, bz, by - 0.2, c["gold"], 0.2, open_deg=40))
    turn(o, 0, -12)
    back = k.plate(k.rounded_rect(W, H - 0.05, 0.24, 0, mid), 0.12, (0, 0, 0), c["cream"], 0.05)
    turn([back], 0, 14)
    back.location.y += 1.05
    turn(o + [back], -24)


def contact(c):
    W, H = 2.95, 2.0
    z = H / 2
    o = [k.plate(k.rounded_rect(W, H, 0.2, 0, z), 0.42, (0, 0, 0), c["gold"], 0.1)]
    o.append(k.plate(k.rounded_rect(W - 0.16, H - 0.16, 0.14, 0, z), 0.42, (0, -0.06, 0), c["cream"], 0.07))
    w, h = W / 2 - 0.13, H - 0.13
    # the two folds from below, then the flap with its gold edge, closed by a seal
    for s in (-1, 1):
        o.append(r.tube([(s * w, -0.265, 0.17), (s * 0.28, -0.285, 0.98)], 0.022, c["dent"]))
    def flap(m, top, tip):
        a = [(-w + m, top - 0.02), (-w + m + 0.12, top), (w - m - 0.12, top), (w - m, top - 0.02)]
        n = 10  # a rounded tip
        curve = [((w - m) * (1 - t) + 0.0 * t, (top - 0.1) * (1 - t) + tip * t) for t in (0.0, 0.8)]
        arc = []
        p0, p1 = Vector(curve[1]), Vector((-curve[1][0], curve[1][1]))
        ctrl = Vector((0, tip))
        for i in range(n + 1):
            t = i / n
            arc.append(tuple((1 - t) ** 2 * p0 + 2 * t * (1 - t) * ctrl + t * t * p1))
        return ([(-w + m, top - 0.1)] + a + [(w - m, top - 0.1)] + arc)[::-1]
    o.append(k.plate(flap(0, h, 0.62), 0.12, (0, -0.31, 0), c["gold"], 0.04))
    o.append(k.plate(flap(0.12, h - 0.06, 0.8), 0.12, (0, -0.35, 0), c["green"], 0.04))
    sz = 0.88
    o.append(k.plate(k.circle(0.4, 0, sz), 0.16, (0, -0.42, 0), c["gold"], 0.06))
    o.append(k.plate(k.star8(0.22, 0, sz), 0.08, (0, -0.51, 0), c["detail"], 0.03))
    turn(o, 0, -10)
    turn(o, -22)


def spine(x, w, h, d, mat, c, trim, z):
    """One book on a shelf, its spine to the reader."""
    o = [k.box((w, d, h), (x, 0, z + h / 2), mat, min(0.07, w * 0.3))]
    for f in (0.2, 0.8):
        o.append(k.box((w + 0.02, d + 0.03, 0.06), (x, 0, z + h * f), trim, 0.015))
    return o


def books(c):
    """A small bookcase with the mihrab's arch: the library of whole books."""
    W, H, D = 2.3, 3.0, 0.95
    arch = lambda w, h, z0: [(-w / 2, z0), (w / 2, z0), (w / 2, z0 + h * 0.66)] + _ogee(w, h, z0) + [(-w / 2, z0 + h * 0.66)]  # noqa: E731
    o = [k.plate(arch(W, H, 0.0), D, (0, 0, 0), c["green"], 0.07, arch(W - 0.42, H - 0.42, 0.22)[::-1])]
    o.append(k.plate(arch(W - 0.2, H - 0.1, 0.02), 0.1, (0, D / 2 - 0.08, 0), c["brown"], 0.02))
    o.append(k.plate(arch(W - 0.3, H - 0.3, 0.16), 0.07, (0, -D / 2 + 0.0, 0), c["gold"], 0.025, arch(W - 0.42, H - 0.42, 0.22)[::-1]))
    o.append(k.box((W + 0.24, D + 0.24, 0.16), (0, 0, 0.04), c["gold"], 0.05))
    shelf = 1.3
    o.append(k.box((W - 0.4, D - 0.1, 0.12), (0, 0, shelf), c["green"], 0.02))
    row = [("cream", "gold", 0.36, 0.84), ("detail", "gold", 0.4, 0.92), ("gold", "cream", 0.28, 0.76), ("brown", "gold", 0.38, 0.9), ("cream", "detail", 0.34, 0.82)]
    x = -0.9
    for a, b, w, h in row:
        o += spine(x + w / 2, w - 0.02, h, 0.66, c[a], c, c[b], 0.22)
        x += w + 0.01
    x = -0.9
    for a, b, w, h in (("brown", "gold", 0.36, 0.74), ("cream", "gold", 0.4, 0.9), ("detail", "gold", 0.42, 1.0), ("cream", "detail", 0.3, 0.84)):
        o += spine(x + w / 2, w - 0.02, h, 0.66, c[a], c, c[b], shelf + 0.06)
        x += w + 0.01
    lean = k.box((0.27, 0.62, 0.72), (0, 0, 0.36), c["gold"], 0.06)
    lean.rotation_euler, lean.location = (0, -0.17, 0), (0.72, 0, shelf + 0.42)
    o.append(lean)
    turn(o, -28)


def _ogee(w, h, z0, n=14):
    """The top of the pack's arch: two soft shoulders that meet in a point."""
    a = []
    p0, p1, p2, p3 = Vector((w / 2, z0 + h * 0.66)), Vector((w / 2, z0 + h * 0.86)), Vector((w * 0.16, z0 + h * 0.86)), Vector((0, z0 + h))
    for i in range(1, n + 1):
        t = i / n
        a.append(tuple((1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3))
    return a + [(-x, z) for x, z in reversed(a[:-1])]


def home(c):
    W, D, H = 2.3, 1.9, 1.35
    base = 0.16
    o = [k.box((W + 0.24, D + 0.24, base), (0, 0, base / 2), c["cream"], 0.05), k.box((W, D, H), (0, 0, base + H / 2), c["green"], 0.05)]
    top = base + H
    o.append(k.box((W + 0.36, D + 0.36, 0.16), (0, 0, top), c["cream"], 0.06))
    # the roof: a soft hipped shape
    rows, verts, faces, n = 14, [], [], 64
    for j in range(rows + 1):
        t = j / rows
        f = (1 - t) ** 0.92
        z = top + 0.06 + 0.92 * (t + 0.1 * math.sin(math.pi * t))
        for i in range(n):
            a = 2 * math.pi * i / n + math.pi / 4
            q = (abs(math.cos(a)) ** 14 + abs(math.sin(a)) ** 14) ** (1 / 14)
            verts.append((math.cos(a) / q * (W / 2 + 0.1) * f, math.sin(a) / q * (D / 2 + 0.1) * f, z))
    for j in range(rows):
        for i in range(n):
            faces.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    o.append(r.mesh(verts, faces, c["green"]))
    tip = top + 0.96
    o += [r.ball(0.11, (0, 0, tip + 0.04), c["gold"]), r.tube([(0, 0, tip), (0, 0, tip + 0.3)], 0.035, c["gold"])]
    o.append(k.crescent_solid(0.24, 0, tip + 0.5, 0, c["gold"], 0.12, open_deg=60))
    arch = lambda w, h, x, z0: [(x + p, z) for p, z in [(-w / 2, z0), (w / 2, z0), (w / 2, z0 + h * 0.66)] + _ogee(w, h, z0) + [(-w / 2, z0 + h * 0.66)]]  # noqa: E731
    f = -D / 2
    def opening(w, h, x, z0, fill, y):
        q = [k.plate(arch(w, h, x, z0), 0.14, (0, y, 0), c["gold"], 0.035), k.plate(arch(w - 0.17, h - 0.17, x, z0 + (0.02 if fill == "brown" else 0.085)), 0.14, (0, y - 0.03, 0), c[fill], 0.02)]
        if fill == "lit":
            q.append(k.box((0.04, 0.05, h - 0.3), (x, y - 0.1, z0 + h / 2 - 0.03), c["gold"], 0.01))
            q.append(k.box((w - 0.18, 0.05, 0.04), (x, y - 0.1, z0 + h * 0.42), c["gold"], 0.01))
        else:
            q.append(r.ball(0.045, (x + w * 0.24, y - 0.12, z0 + h * 0.4), c["gold"]))
        return q
    o += opening(0.72, 1.12, 0, base, "brown", f)
    for x in (-0.76, 0.76):
        o += opening(0.44, 0.66, x, base + 0.42, "lit", f)
    side = opening(0.5, 0.7, 0, base + 0.4, "lit", 0)
    bpy.context.view_layer.update()
    for q in side:
        q.matrix_world = Matrix.Translation((W / 2, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Z") @ q.matrix_world
    turn(o + side, -30)


def listen(c):
    """Headphones: the sitting that hears a whole recitation through."""
    o = []
    pts = []
    for i in range(25):
        a = math.pi * i / 24
        pts.append((math.cos(a) * 1.24, 0.0, 0.66 + math.sin(a) * 1.24))
    o.append(r.tube(pts, 0.13, c["green"]))
    for s in (-1, 1):
        o.append(k.box((0.66, 0.56, 0.98), (s * 1.24, 0, 0.68), c["green"], 0.17))
        o.append(k.plate(k.rounded_rect(0.44, 0.66, 0.2, 0, 0.68), 0.14, (s * 1.24, -0.31, 0), c["gold"], 0.05))
        o.append(k.plate(k.rounded_rect(0.3, 0.48, 0.14, 0, 0.68), 0.1, (s * 1.24, -0.4, 0), c["cream"], 0.04))
    turn(o, -20)


def understand(c):
    """A lamp: what a verse opens up to once it is read closely."""
    o = [r.ball(0.86, (0, 0, 1.28), c["cream"], squash=1.12)]
    o.append(k.box((0.5, 0.5, 0.34), (0, 0, 0.44), c["gold"], 0.08))
    for f in (0.34, 0.54):
        o.append(k.box((0.58, 0.58, 0.07), (0, 0, f), c["green"], 0.02))
    for i in range(3):
        a = math.radians(-150 + 60 * i) + math.pi / 2
        x, z = math.cos(a), math.sin(a)
        o.append(r.tube([(x * 1.02, 0, 1.28 + z * 1.02), (x * 1.32, 0, 1.28 + z * 1.32)], 0.075, c["gold"]))
    for s2 in (-1, 1):
        a = math.pi / 2 + s2 * math.radians(50)
        o.append(r.tube([(math.cos(a) * 1.02, 0, 1.28 + math.sin(a) * 1.02), (math.cos(a) * 1.3, 0, 1.28 + math.sin(a) * 1.3)], 0.065, c["gold"]))
    turn(o, -18)


def memorise(c):
    """A book gone over again: the same pages, round and round."""
    o = [k.box((1.58, 0.46, 2.06), (0, 0, 1.1), c["brown"], 0.06)]
    o.append(k.box((1.46, 0.3, 1.92), (0, 0.09, 1.1), c["page"], 0.03))
    o.append(k.box((1.66, 0.5, 0.15), (0, 0, 2.1), c["green"], 0.04))
    o.append(k.plate(k.star8(0.24, 0, 1.1), 0.08, (0, -0.26, 0), c["gold"], 0.03))
    pts = []
    for i in range(31):
        a = math.radians(-40 + 285 * i / 30)
        pts.append((math.cos(a) * 1.34, -0.02, 1.1 + math.sin(a) * 1.34))
    o.append(r.tube(pts, 0.11, c["gold"]))
    e0, e1 = pts[-2], pts[-1]
    dx, dz = e1[0] - e0[0], e1[2] - e0[2]
    ln = math.hypot(dx, dz)
    nx, nz = -dz / ln, dx / ln
    head = k.plate([(e1[0] + nx * 0.3, e1[2] + nz * 0.3), (e1[0] - nx * 0.3, e1[2] - nz * 0.3),
                    (e1[0] + dx / ln * 0.46, e1[2] + dz / ln * 0.46)], 0.14, (0, -0.02, 0), c["gold"], 0.04)
    o.append(head)
    turn(o, -20)


def worship(c):
    """The beads: the count kept in the hand."""
    o = []
    n = 21
    for i in range(n):
        a = 2 * math.pi * i / n
        o.append(r.ball(0.165, (math.cos(a) * 1.05, 0, 1.2 + math.sin(a) * 1.05), c["gold"] if i % 7 == 0 else c["green"]))
    o.append(r.tube([(0, 0, 0.18), (0, 0, 0.36)], 0.05, c["gold"]))
    o.append(r.ball(0.13, (0, 0, 0.12), c["gold"]))
    for s in (-1, 1):
        o.append(r.tube([(0, 0, 0.1), (s * 0.16, -0.02, -0.28)], 0.035, c["cream"]))
    turn(o, -18)


def encyclopedia_group(c):
    """A globe: everything the encyclopaedia gathers in one place."""
    o = [r.ball(0.98, (0, 0, 1.3), c["green"])]
    for j in range(3):
        ang = math.pi * j / 3
        pts = []
        for i in range(49):
            t = 2 * math.pi * i / 48
            x = math.cos(t) * 0.99
            pts.append((x * math.cos(ang), x * math.sin(ang), 1.3 + math.sin(t) * 0.99))
        o.append(r.tube(pts, 0.038, c["gold"], closed=True))
    eq = [(math.cos(2 * math.pi * i / 48) * 0.99, math.sin(2 * math.pi * i / 48) * 0.99, 1.3) for i in range(48)]
    o.append(r.tube(eq, 0.038, c["gold"], closed=True))
    o.append(k.box((0.7, 0.7, 0.14), (0, 0, 0.08), c["cream"], 0.04))
    o.append(r.tube([(0, 0, 0.12), (0, 0, 0.44)], 0.07, c["gold"]))
    turn(o, -20)


def library(c):
    """A stack lying flat: the shelf of books seen from above the pile."""
    o = []
    z = 0.0
    for w, d, h, a, b in ((2.15, 1.4, 0.36, "green", "gold"), (1.92, 1.26, 0.32, "cream", "detail"), (2.02, 1.32, 0.34, "brown", "gold"), (1.58, 1.1, 0.3, "gold", "cream")):
        o.append(k.box((w, d, h), (0, 0, z + h / 2), c[a], 0.05))
        o.append(k.box((w - 0.14, d + 0.03, h * 0.5), (0, 0.02, z + h / 2), c["page"], 0.02))
        o.append(k.box((w + 0.02, 0.1, h * 0.72), (0, -d / 2 - 0.01, z + h / 2), c[b], 0.02))
        z += h
    o.append(k.plate(k.star8(0.24, 0, z + 0.14), 0.09, (0, 0, 0), c["gold"], 0.03))
    turn(o, -22)


VIEWS = dict(hijri=(3.75, (0.03, 0.2, 1.2), 14), contact=(3.7, (0, 0, 0.98), 12), books=(3.75, (0, 0, 1.45), 14), home=(3.95, (0.03, 0, 1.42), 16),
             listen=(3.95, (0, 0, 1.12), 12), understand=(3.7, (0, 0, 1.22), 14), memorise=(3.95, (0, 0, 1.2), 12),
             worship=(3.7, (0, 0, 1.18), 14), encyclopedia_group=(3.85, (0, 0, 1.3), 14), library=(3.7, (0, 0, 0.72), 16))
out.mkdir(parents=True, exist_ok=True)
mats = scene(*VIEWS[name])
globals()[name](mats)
if "--blend" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str((out / f"{name}.blend").resolve()), compress=True)
else:
    # twice, with the floor and without it, so that the shadow can be kept close to the object as in the pack
    from PIL import Image, ImageChops, ImageFilter

    both, alone = (out / f"{name}-{q}.png" for q in ("floor", "alone"))
    k.render(both.resolve())
    bpy.data.objects["Floor"].hide_render = True
    k.render(alone.resolve())
    body, floor = Image.open(alone).convert("RGBA"), Image.open(both).convert("RGBA")
    near = body.getchannel("A").filter(ImageFilter.GaussianBlur(body.width * 0.035)).point(lambda v: min(255, int(v * 1.7)))
    shade = Image.new("RGBA", body.size, (58, 44, 30, 0))
    shade.putalpha(ImageChops.multiply(floor.getchannel("A"), near).point(lambda v: int(v * 0.6)))
    Image.alpha_composite(shade, body).save(out / f"{name}.png")
    both.unlink(), alone.unlink()
