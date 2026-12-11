"""Shared by every part of the living room: sizes, the table of materials and the building blocks
that turn numbers into meshes. See `build_living_room.py` for the whole picture.
"""
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEXTURES = os.path.normpath(os.path.join(HERE, "..", "..", "..", "packages", "jelly-stage", "art", "living-room"))

NAME = "LivingRoom"

# Furniture is modelled at the numbers below and the whole room grows by this afterwards (the object
# `room`), so that a jelly fits a couch cushion and the desk chair. The room ends up 20.8 by 15.6.
SCALE = 1.3

ROOM = {"width": 16.0, "depth": 12.0, "wall": 5.2, "front": 1.4, "thick": 0.3, "slope": 1.5}

# Nothing but floor and rug may stand within `radius` of this point.
FREE = {"x": 0.0, "y": -0.6, "radius": 3.0}

FLAT = ("floor", "rug", "rug_rim")

# Units one tiling picture covers.
TILE = {"floor": 4.0, "wall": 5.0, "couch": 4.0, "wood": 4.0, "fabric": 4.0}

# key: (colour, picture, neon). Every key becomes the material `room_<key>`.
MATERIALS = {
    # Tiling pictures, see `TILE`.
    "floor": ("#ffffff", "floor", 0), "wall": ("#ffffff", "wall", 0), "couch": ("#ffffff", "couch", 0),
    "wood": ("#ffffff", "wood", 0), "fabric": ("#ffffff", "fabric", 0),
    "fabric_lilac": ("#8045df", "fabric", 0), "fabric_sky": ("#1fa3e6", "fabric", 0),
    "fabric_rose": ("#e8619f", "fabric", 0), "fabric_lemon": ("#f2c11d", "fabric", 0),
    # Pictures on unique 0..1 UVs.
    "rug": ("#ffffff", "rug", 0), "poster_a": ("#ffffff", "poster_a", 0), "poster_b": ("#ffffff", "poster_b", 0),
    "arcade_side": ("#ffffff", "arcade_side", 0),
    # One painted picture per area on unique UVs, see `ATLASES` in build_living_room.py.
    "atlas_media": ("#ffffff", "atlas_media", 0), "atlas_desk": ("#ffffff", "atlas_desk", 0),
    "atlas_lounge": ("#ffffff", "atlas_lounge", 0), "atlas_corner": ("#ffffff", "atlas_corner", 0),
    "atlas_winter": ("#ffffff", "atlas_winter", 0),
    # The stage draws on these.
    "screen_tv": ("#1a2f9c", None, 1), "screen_monitor": ("#1a2f9c", None, 1), "screen_arcade": ("#1a2f9c", None, 1),
    "led": ("#23f5dc", None, 1),
    # Flat colours.
    "rug_rim": ("#f1a5f3", None, 0), "trim": ("#fff4e0", None, 0), "wood_dark": ("#8a5a2e", None, 0),
    "ink": ("#1b1f4b", None, 0), "white": ("#f7f3ff", None, 0), "chrome": ("#c8d0de", None, 0),
    "gold": ("#f2c11d", None, 0), "blue": ("#2059ed", None, 0), "lilac": ("#8045df", None, 0),
    "peach": ("#ed7448", None, 0), "rose": ("#e8619f", None, 0), "green": ("#36b83c", None, 0),
    "leaf": ("#1fae62", None, 0), "card": ("#e2b98a", None, 0), "crust": ("#e0a052", None, 0),
    "screen": ("#1a2f9c", None, 1), "sky": ("#1b2a6b", None, 0.6), "neon_mint": ("#23f5dc", None, 1),
    "neon_lilac": ("#f1a5f3", None, 1), "neon_peach": ("#ffdc8a", None, 1), "neon_rose": ("#ff6fae", None, 1),
    # Winter (winter.py): the star glows, the rest is painted in its atlas.
    "neon_gold": ("#ffc94a", None, 1), "pine": ("#23905a", None, 0), "berry": ("#e0393e", None, 0),
}

# Flat colours the preview shows while a picture does not exist yet. The GLB keeps `MATERIALS`.
STAND_IN = {
    "floor": "#eeb074", "wall": "#c6b4fa", "couch": "#e9b44c", "wood": "#d79f3c", "fabric": "#f4efe6",
    "rug": "#7fe3d6", "poster_a": "#8045df", "poster_b": "#2059ed", "arcade_side": "#5b3fe8",
}

NEONS = ("neon_mint", "neon_lilac", "neon_peach", "neon_rose")

STATE = {}


def rgba(hex_color):
    channels = [int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels] + [1.0]


def material(name):
    """The material `room_<name>` with only its base colour, as the GLB gets it."""
    color, _, neon = MATERIALS[name]
    mat = bpy.data.materials.get("room_" + name) or bpy.data.materials.new("room_" + name)
    if hasattr(mat, "use_nodes") and not mat.node_tree:
        mat.use_nodes = True
    tree = mat.node_tree
    for node in [node for node in tree.nodes if node.type in ("TEX_IMAGE", "MIX")]:
        tree.nodes.remove(node)
    bsdf = next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = rgba(color)
    bsdf.inputs["Roughness"].default_value = 0.7
    if neon:
        bsdf.inputs["Emission Color"].default_value = rgba(color)
        bsdf.inputs["Emission Strength"].default_value = neon
        mat["neon"] = float(neon)
    return mat


def dress_preview():
    """Puts the pictures (or their stand-ins) on the materials, after the export: the GLB stays plain."""
    for name, (color, picture, _) in MATERIALS.items():
        mat = bpy.data.materials.get("room_" + name)
        if not mat or not picture:
            continue
        tree = mat.node_tree
        bsdf = next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED")
        path = os.path.join(TEXTURES, f"{picture}.webp")
        if not os.path.exists(path):
            stand_in = rgba(STAND_IN[picture])
            bsdf.inputs["Base Color"].default_value = [a * b for a, b in zip(stand_in, rgba(color))]
            continue
        image = tree.nodes.new("ShaderNodeTexImage")
        image.image = bpy.data.images.load(path, check_existing=True)
        if color == "#ffffff":
            tree.links.new(image.outputs["Color"], bsdf.inputs["Base Color"])
            continue
        mix = tree.nodes.new("ShaderNodeMix")
        mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        a, b = [socket for socket in mix.inputs if socket.type == "RGBA"][:2]
        a.default_value = rgba(color)
        tree.links.new(image.outputs["Color"], b)
        tree.links.new(next(s for s in mix.outputs if s.type == "RGBA"), bsdf.inputs["Base Color"])


def project_uv(mesh, scale):
    """Box projection in mesh space: the picture covers `scale` units, whatever the size."""
    layer = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        axis = max(range(3), key=lambda i: abs(poly.normal[i]))
        u, v = [i for i in range(3) if i != axis]
        for loop in poly.loop_indices:
            co = mesh.vertices[mesh.loops[loop].vertex_index].co
            layer.data[loop].uv = (co[u] / scale, co[v] / scale)


def planar_uv(mesh, place):
    """UVs from a function of the mesh-space position, for pictures that run 0..1 once."""
    layer = mesh.uv_layers.new(name="UVMap")
    for loop in mesh.loops:
        layer.data[loop.index].uv = place(mesh.vertices[loop.vertex_index].co)


def add(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, uv=None, parent=None, solid=0.0):
    """Turns a bmesh into an object: smooth, with UVs where its material has a picture."""
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    picture = MATERIALS[mat][1]
    if not mesh.uv_layers:
        if callable(uv):
            planar_uv(mesh, uv)
        elif uv or picture in TILE:
            project_uv(mesh, uv or TILE[picture])
    mesh.materials.append(material(mat))
    obj = bpy.data.objects.new(name, mesh)
    obj.location, obj.rotation_euler, obj.parent = loc, rot, parent
    if bevel:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width, mod.segments, mod.limit_method, mod.harden_normals = bevel, 2, "ANGLE", True
    if solid:
        mod = obj.modifiers.new("Solidify", "SOLIDIFY")
        mod.thickness, mod.offset = solid, 0.0
    STATE["collection"].objects.link(obj)
    STATE.setdefault("areas", {})[obj.name] = STATE.get("area")
    return obj


def box(name, size, loc, mat, bevel=0.06, **more):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((*size, 1)))
    return add(name, bm, mat, loc, bevel=min(bevel, min(size) * 0.45), **more)


def ball(name, size, loc, mat, segments=16, **more):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=max(6, segments * 5 // 8), radius=0.5, matrix=Matrix.Diagonal((*size, 1)))
    return add(name, bm, mat, loc, **more)


def sgnpow(value, power):
    return math.copysign(abs(value) ** power, value)


def soft(name, size, loc, mat, shape=(0.3, 0.3), puff=(0, 0, 0), cuts=None, warp=None, **more):
    """A cushion-like block: a cube sphere pushed onto a superellipsoid, the middle of its faces puffed.

    `shape` is the roundness from top to side and around (small is boxy, 1 is round); `puff` bulges the
    faces along x, y and z by that share of the size. `warp` moves the points afterwards; it gets
    them in -1..1 and the half size. Small pieces get fewer `cuts`.
    """
    cuts = cuts or (4 if max(size) < 0.45 or min(size) < 0.13 else 6)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    half = Vector(size) / 2
    for vert in bm.verts:
        n = vert.co.normalized()
        ring, theta = sgnpow(math.hypot(n.x, n.y), shape[0]), math.atan2(n.y, n.x)
        p = Vector((ring * sgnpow(math.cos(theta), shape[1]), ring * sgnpow(math.sin(theta), shape[1]), sgnpow(n.z, shape[0])))
        bulge = [1 + puff[i] * math.prod(1 - min(1.0, p[j] ** 2) for j in range(3) if j != i) for i in range(3)]
        p = Vector([p[i] * bulge[i] for i in range(3)])
        if warp:
            p = warp(p, half)
        vert.co = Vector([p[i] * half[i] for i in range(3)])
    return add(name, bm, mat, loc, **more)


def pinch(thin, amount):
    """A warp that makes the faces across axis `thin` pillow-like: full in the middle, thin at the rim."""

    def warp(p, half):
        others = [i for i in range(3) if i != thin]
        rim = math.prod(1 - min(1.0, p[i] ** 2) ** 1.5 for i in others)
        p[thin] *= 1 - amount + amount * rim
        return p

    return warp


def lathe(name, profile, loc, mat, segments=24, **more):
    """Turns (radius, height) points around z. Run the profile from bottom to top along the outside;
    a radius of 0 closes that end."""
    bm = bmesh.new()
    rings = []
    for radius, z in profile:
        if radius < 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
            continue
        rings.append([bm.verts.new((radius * math.cos(a), radius * math.sin(a), z)) for a in (math.tau * i / segments for i in range(segments))])
    for low, high in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            if len(low) == 1:
                bm.faces.new((low[0], high[j], high[i]))
            elif len(high) == 1:
                bm.faces.new((low[i], low[j], high[0]))
            else:
                bm.faces.new((low[i], low[j], high[j], high[i]))
    return add(name, bm, mat, loc, **more)


def sweep(name, points, radius, mat, sides=8, closed=False, **more):
    """A tube along `points`, u running along it from 0 to 1 and v around it."""
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new("UVMap")
    points = [Vector(p) for p in points]
    count = len(points)
    tangents = []
    for i in range(count):
        before = points[i - 1] if closed or i else points[i]
        after = points[(i + 1) % count] if closed or i < count - 1 else points[i]
        tangents.append((after - before).normalized())
    normal = tangents[0].orthogonal().normalized()
    rings, lengths = [], [0.0]
    for i, tangent in enumerate(tangents):
        normal = (normal - tangent * normal.dot(tangent)).normalized()
        side = tangent.cross(normal)
        rings.append([bm.verts.new(points[i] + radius * (math.cos(a) * normal + math.sin(a) * side)) for a in (math.tau * k / sides for k in range(sides))])
        if i:
            lengths.append(lengths[-1] + (points[i] - points[i - 1]).length)
    total = lengths[-1] + ((points[0] - points[-1]).length if closed else 0)
    lengths.append(total)
    for i in range(count if closed else count - 1):
        low, high = rings[i], rings[(i + 1) % count]
        for k in range(sides):
            face = bm.faces.new((low[k], low[(k + 1) % sides], high[(k + 1) % sides], high[k]))
            for loop, (u, v) in zip(face.loops, ((i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k))):
                loop[layer].uv = (lengths[u] / total, v / sides)
    if not closed:
        for ring, flip in ((rings[0], True), (rings[-1], False)):
            face = bm.faces.new(list(reversed(ring)) if flip else ring)
            for loop in face.loops:
                loop[layer].uv = (0.0 if flip else 1.0, 0.5)
    return add(name, bm, mat, **more)


def panel(name, width, height, loc, mat, **more):
    """A flat face toward -y with UVs 0..1, u to the viewer's right and v up."""
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new("UVMap")
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    face = bm.faces.new([bm.verts.new((x * width / 2, 0, z * height / 2)) for x, z in corners])
    for loop, (x, z) in zip(face.loops, corners):
        loop[layer].uv = ((x + 1) / 2, (z + 1) / 2)
    return add(name, bm, mat, loc, **more)


def prism(name, outline, thick, loc, mat, **more):
    """A flat shape in the y-z plane, `thick` along x."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((-thick / 2, y, z)) for y, z in outline])
    bmesh.ops.translate(bm, verts=bmesh.ops.extrude_face_region(bm, geom=[face])["geom"][: len(outline)], vec=(thick, 0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(name, bm, mat, loc, **more)


def slab(name, outline, thick, loc, mat, **more):
    """A flat shape in the x-y plane, `thick` high."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, 0)) for x, y in outline])
    bmesh.ops.translate(bm, verts=bmesh.ops.extrude_face_region(bm, geom=[face])["geom"][: len(outline)], vec=(0, 0, thick))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(name, bm, mat, loc, **more)


def sheet(name, rows, mat, facing, **more):
    """A surface through a grid of points; its front looks along `facing`."""
    bm = bmesh.new()
    grid = [[bm.verts.new(point) for point in row] for row in rows]
    for top, bottom in zip(grid, grid[1:]):
        for i in range(len(top) - 1):
            bm.faces.new((top[i], top[i + 1], bottom[i + 1], bottom[i]))
    bm.normal_update()
    if sum(face.normal.dot(Vector(facing)) for face in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    return add(name, bm, mat, **more)


def torus(name, radius, tube, loc, mat, rot=(0, 0, 0), major=20, minor=8, **more):
    bm = bmesh.new()
    rings = []
    for i in range(major):
        a = math.tau * i / major
        ring = []
        for j in range(minor):
            b = math.tau * j / minor
            r = radius + tube * math.cos(b)
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), tube * math.sin(b))))
        rings.append(ring)
    for i in range(major):
        for j in range(minor):
            a, b = rings[i], rings[(i + 1) % major]
            bm.faces.new((a[j], b[j], b[(j + 1) % minor], a[(j + 1) % minor]))
    return add(name, bm, mat, loc, rot=rot, **more)


def rounded_rect(width, height, radius, steps=4):
    """Points around a rounded rectangle in the x-z plane, counter-clockwise from the bottom right."""
    points = []
    for corner, (cx, cz) in enumerate(((1, -1), (1, 1), (-1, 1), (-1, -1))):
        for step in range(steps + 1):
            a = -math.pi / 2 + (corner + step / steps) * math.pi / 2
            points.append((cx * (width / 2 - radius) + radius * math.cos(a), 0, cz * (height / 2 - radius) + radius * math.sin(a)))
    return points


def group(name, loc, turn=0.0, parent=None):
    """An empty to build a piece of furniture around: its parts sit in its own frame."""
    obj = bpy.data.objects.new(name, None)
    obj.location, obj.rotation_euler, obj.parent = loc, (0, 0, turn), parent
    STATE["collection"].objects.link(obj)
    return obj


def text(name, body, size, loc, mat, rot=(math.pi / 2, 0, 0), parent=None):
    curve = bpy.data.curves.new(name, "FONT")
    curve.body, curve.size, curve.align_x = body, size, "CENTER"
    curve.extrude, curve.bevel_depth, curve.bevel_resolution = 0.04, 0.03, 1
    curve.materials.append(material(mat))
    obj = bpy.data.objects.new(name, curve)
    obj.location, obj.rotation_euler, obj.parent = loc, rot, parent
    STATE["collection"].objects.link(obj)
    return obj


def can(loc, mat, rot=(0, 0, 0), parent=None):
    """An energy drink: a glowing can with a metal lid."""
    root = group("can", loc, parent=parent)
    root.rotation_euler = rot
    lathe("can", [(0, 0), (0.07, 0), (0.095, 0.03), (0.095, 0.26), (0.075, 0.3), (0, 0.3)], (0, 0, 0), mat, segments=14, parent=root)
    lathe("can_lid", [(0.074, 0.295), (0.074, 0.31), (0, 0.31)], (0, 0, 0), "chrome", segments=14, parent=root)
    return root


def plush(loc, size, mat, turn=0.0, parent=None):
    """A plush jelly standing on `loc`, `size` tall, facing -y."""
    root = group("plush", loc, turn, parent)
    soft("plush_body", (0.86 * size, 0.7 * size, 0.62 * size), (0, 0, 0.3 * size), mat, shape=(0.6, 0.9), puff=(0, 0, 0.1), cuts=6, parent=root)
    ball("plush_head", (0.66 * size, 0.6 * size, 0.6 * size), (0, 0, 0.72 * size), mat, parent=root)
    for sign in (-1, 1):
        ball("plush_hand", (0.2 * size,) * 3, (sign * 0.44 * size, -0.08 * size, 0.38 * size), mat, segments=10, parent=root)
        ball("plush_eye", (0.08 * size, 0.05 * size, 0.13 * size), (sign * 0.12 * size, -0.285 * size, 0.76 * size), "ink", segments=10, parent=root)
    return root
