"""Builds the gaming living room of the jellies: the room the map shows after the LAN, when the hall
has no layout any more. A TV corner with sideboard, console and speakers that the couch turns to, a
gaming nook with desk, PC and chair, an arcade cabinet, a window with a night sky, beanbags and what
is left of the LAN (a crate with cables, pizza boxes, cans).

    blender --background --factory-startup --python blender/build_living_room.py -- [--export] [--check] [--preview out.png [--winter]] [--paint folder]

    --export           write packages/jelly-stage/src/livingRoomWinter.glb, and livingRoom.glb only when
                       the room really changed (see below)
    --check            build, measure both GLBs (exported to a temporary folder unless --export ran) and
                       exit 1 past a budget, when something stands in the free middle, when the winter
                       stands in or next to the walkway or cuts into the room, or when the room differs
                       from livingRoom.glb
    --preview out.png  render the room from above the open front (EEVEE), with `--winter` decorated

Like the news title it needs no .blend: every run builds the scene `LivingRoom` from the numbers
below. In an open Blender, run the file from the text editor to rebuild that scene in place.

Jelly units, as on the stage (a jelly is 1.7 wide and 2.3 tall, the room 20.8 wide, 15.6 deep and
6.8 high at the back), in Blender axes: x to the right, y to the back wall, z up. The exporter turns
that into three.js axes (y up, the open front at +z). The room is open to the front and its side
walls drop toward it, so the map's camera looks in. The middle of the rug stays free (`FREE`), the
jellies stand there. Most furniture is built in its own frame with the front toward -y and then
turned into place (`group`).

Materials carry only a base colour and the custom property `neon` where they shine by themselves.
The GLB holds no images: the app's CSP has no `blob:`, which is how three loads embedded ones. A
material with a picture is known by its name (`room_floor`); the stage multiplies the picture by the
base colour, so pictures that bring their own colours sit on white and the `fabric_<colour>` variants
tint the near-white fabric. Pictures tile by box projection (`TILE`), except on the rug, the posters
and the arcade sides, whose faces run 0..1 once. The screens (`screen_tv`, `screen_monitor`,
`screen_arcade`) are flat faces with 0..1 UVs, u to the viewer's right and v up; the stage draws on
them, as it lets colours flow along the `led` strips (u runs along the strip). The pictures lie in
`packages/jelly-stage/art/living-room/<key>.webp`, how they were made is noted there. This script
reads them only for its own preview, after the export, and shows a flat colour (`STAND_IN`) for each
that does not exist yet.

Blender's bmesh operators number vertices and faces differently from run to run, and the exporter
writes triangles in that order, so two builds of the room never give the same bytes, though the same
shapes. `signature` reads a GLB without that order (nodes, materials, triangles with their positions
and UVs, no normals), and `--export` keeps livingRoom.glb byte for byte while the signature of the
build matches it. The winter is settled to a fixed order (`settle`), so its GLB comes out the same on
every run.

December gets its own model, `winter.py`: built after the room in the same frame, on its own root
`winter`, exported to livingRoomWinter.glb with its own atlas `atlas_winter.webp` and its own budget
(`WINTER_BUDGET`, vertices as the GLB counts them, split at seams). It never touches an atlas of the
room. `--check` keeps it out of `HOME_CORE` (the open middle of `livingRoomPlaces.ts`) and a jelly's
width (`CORE_MARGIN`) away from it, but for what hangs on furniture that stands nearer (`HANGING`), and
lets it touch the room only where `CONTACTS` says so.

The parts live in `living_room/`: `kit.py` (sizes, materials, building blocks) and one module per
area (`AREAS`). Every area but the shell has one painted picture, its atlas `atlas_<area>.webp`: all
its plain-coloured meshes share unique UVs (`unwrap`) and the material `room_atlas_<area>`. While an
atlas does not exist, its area keeps its plain colours. `--paint folder` writes each area as a GLB
for TextureCraft (`export_paint`), where the atlas is painted onto the model, the winter with
`winter_guides.json` beside it.
"""
import hashlib
import json
import math
import os
import shutil
import struct
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True  # no __pycache__ next to the scripts

from living_room import corner, desk, lounge, media, shell, winter  # noqa: E402
from living_room.kit import *  # noqa: E402, F403

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "packages", "jelly-stage", "src", "livingRoom.glb"))
WINTER_OUT = os.path.join(os.path.dirname(OUT), "livingRoomWinter.glb")


BUDGET = {"bytes": 2_200_000, "vertices": 60_000}
WINTER_BUDGET = {"bytes": 300_000, "vertices": 15_000}

# `HOME_CORE` of livingRoomPlaces.ts in this frame: the open middle the resident walks through.
CORE = {"x": (-4.3 / SCALE, 4.4 / SCALE), "y": (-3.6 / SCALE, 5.3 / SCALE)}

# What a jelly bumps into keeps this far from `CORE` (CORE_BODY of livingRoomPlaces.test.ts), from its
# lowest obstacle up to its height (LOWEST_OBSTACLE, JELLY_TALL there).
CORE_MARGIN = {"gap": 0.85 / SCALE, "low": 0.3 / SCALE, "high": 2.33 / SCALE}
# The stockings hang on the front of the sideboard, which itself stands only 0.91 from the core.
HANGING = ("stocking_",)

# Where the winter may touch the room: (prefix of a winter part, prefix of a room part).
CONTACTS = (("pine_garland", "tv"), ("winter_garland_bows", "tv"), ("plush_santa", "lounge_plush_head"))


def reset_scene():
    scene = bpy.data.scenes.get(NAME) or bpy.data.scenes.new(NAME)
    for obj in list(scene.collection.all_objects):
        data = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        if data and data.users == 0:
            bpy.data.batch_remove([data])
    STATE["scene"], STATE["collection"] = scene, scene.collection
    return scene


# What builds each area. The shell keeps its tiling pictures, every other area gets one atlas.
AREAS = {
    "shell": (shell.build_shell, shell.build_rug, shell.build_garland),
    "media": (media.build_tv_wall, media.build_shelves, media.build_lamp, media.build_arcade),
    "desk": (desk.build_desk, desk.build_chair),
    "lounge": (lounge.build_couch, lounge.build_window, lounge.build_beanbags),
    "corner": (corner.build_leftovers, corner.build_plant),
}
ATLASES = ("media", "desk", "lounge", "corner")


def build():
    scene = reset_scene()
    STATE["areas"], STATE["colours"] = {}, {}
    for area, parts in AREAS.items():
        STATE["area"] = area
        for part in parts:
            part()
    STATE["area"] = None
    for area in ATLASES:
        unwrap(scene, area)
    room = group("room", (0, 0, 0))
    room.scale = (SCALE,) * 3
    for obj in scene.collection.all_objects:
        if obj.parent is None and obj != room:
            obj.parent = room
    add_stage(scene)
    build_winter(scene)
    return scene


def build_winter(scene):
    """Builds the decorations after the room, so no name of the room changes, settles every mesh and
    hangs them on the root `winter`. The groups they were built in go: their names would match the
    stage's prefixes."""
    before = set(scene.collection.all_objects)
    STATE["area"] = "winter"
    for part in winter.PARTS:
        part()
    STATE["area"] = None
    made = [obj for obj in scene.collection.all_objects if obj not in before]
    layer = scene.view_layers[0]
    layer.update()
    meshes = sorted((obj for obj in made if obj.type == "MESH"), key=lambda obj: obj.name)
    for obj in meshes:
        settle(obj, layer.depsgraph, place=not MATERIALS[obj.data.materials[0].name.removeprefix("room_")][2])
    for obj in made:
        if obj.type != "MESH":
            bpy.data.objects.remove(obj, do_unlink=True)
    unwrap(scene, "winter")
    root = group("winter", (0, 0, 0))
    root.scale = (SCALE,) * 3
    for obj in meshes:
        obj.parent = root


def settle(obj, depsgraph, place=True):
    """Bakes the modifiers (with `place` also the placement) into the mesh and numbers its vertices and
    faces by where they lie, so the same shapes give the same mesh, normals and file on every run."""
    baked = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), depsgraph=depsgraph)
    if place:
        baked.transform(obj.matrix_world)
    count = len(baked.vertices)
    corners = np.empty(count * 3)
    baked.vertices.foreach_get("co", corners)
    corners = corners.reshape(-1, 3)
    faces = [tuple(poly.vertices) for poly in baked.polygons]
    around = [[] for _ in range(count)]
    for face in faces:
        centre = tuple(np.round(corners[list(face)].mean(axis=0), 5).tolist())
        for index in face:
            around[index].append(centre)
    keys = [(tuple(np.round(corners[index], 5).tolist()), tuple(sorted(around[index]))) for index in range(count)]
    assert len(set(keys)) == count, f"{obj.name}: two vertices in the same place"
    order = sorted(range(count), key=keys.__getitem__)
    number = {old: new for new, old in enumerate(order)}
    faces = [tuple(number[index] for index in face) for face in faces]
    faces = sorted(face[face.index(min(face)) :] + face[: face.index(min(face))] for face in faces)
    mesh = bpy.data.meshes.new(obj.name)
    mesh.from_pydata([tuple(corners[index]) for index in order], [], faces)
    mesh.update()
    mesh.polygons.foreach_set("use_smooth", [True] * len(faces))
    for mat in baked.materials:
        mesh.materials.append(mat)
    old = obj.data
    obj.modifiers.clear()
    obj.data = mesh
    for data in (old, baked):
        if data.users == 0:
            bpy.data.meshes.remove(data)
    if place:
        obj.parent = None
        obj.matrix_world = Matrix.Identity(4)


def winter_objects(scene):
    root = scene.objects["winter"]
    return {root, *root.children_recursive}


def room_objects(scene):
    """What livingRoom.glb holds: everything exported but the winter."""
    cold = winter_objects(scene)
    return {obj for obj in scene.collection.all_objects if obj.type in ("MESH", "FONT", "CURVE", "EMPTY") and obj not in cold}


def paintable(scene, area):
    """The meshes of an area in plain colours, by name: what its atlas covers."""
    found = []
    for obj in scene.collection.all_objects:
        if obj.type != "MESH" or STATE["areas"].get(obj.name) != area:
            continue
        if obj.name in STATE["colours"]:
            found.append(obj)
            continue
        color, picture, neon = MATERIALS[obj.data.materials[0].name.removeprefix("room_")]
        if picture is None and not neon:
            found.append(obj)
    return sorted(found, key=lambda obj: obj.name)


def unwrap(scene, area):
    """Gives every plain mesh of an area its place in the area's atlas. Modifiers and placement are
    baked into the meshes first, so the UVs fit what the GLB gets. With the same geometry the same
    UVs come out: change a shape and its atlas must be painted again."""
    members = paintable(scene, area)
    if not members:
        return
    layer = scene.view_layers[0]
    window = bpy.context.window
    if window and window.scene != scene:
        window.scene = scene
    layer.update()
    depsgraph = layer.depsgraph
    for obj in members:
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), preserve_all_data_layers=True, depsgraph=depsgraph)
        mesh.transform(obj.matrix_world)
        world = obj.matrix_world.copy()
        obj.modifiers.clear()
        obj.data, obj.parent = mesh, None
        obj.matrix_world = Matrix.Identity(4)
    pack(members)
    painted = os.path.exists(os.path.join(TEXTURES, f"atlas_{area}.webp"))
    for obj in members:
        STATE["colours"][obj.name] = obj.data.materials[0].name.removeprefix("room_")
        if painted:
            obj.data.materials.clear()
            obj.data.materials.append(material(f"atlas_{area}"))


PACK = {"margin": 0.003, "turns": 12, "angle": math.radians(66)}


def project(mesh):
    """Splits a mesh into flat-ish patches and lays each out by looking straight at it: the islands
    of its UVs, in the mesh's own units. Blender's smart_project does the same but then places the
    islands with a packer that searches against the clock, differently on every run. This one is a
    pure function of the geometry: Blender numbers the faces of some meshes differently from run to
    run, so nothing here goes by index, only by where a face lies. Returns the UVs per loop and, for
    every island, its loops and the place of its first face."""
    count = len(mesh.polygons)
    normals = np.empty(count * 3)
    mesh.polygons.foreach_get("normal", normals)
    normals = normals.reshape(-1, 3)
    areas = np.empty(count)
    mesh.polygons.foreach_get("area", areas)
    centres = np.empty(count * 3)
    mesh.polygons.foreach_get("center", centres)
    places = [tuple(row) for row in np.round(centres.reshape(-1, 3), 4).tolist()]
    corners = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", corners)
    corners = corners.reshape(-1, 3)
    loop_vertex = np.empty(len(mesh.loops), dtype=np.int64)
    mesh.loops.foreach_get("vertex_index", loop_vertex)
    uv = np.zeros((len(mesh.loops), 2))
    group = np.full(count, -1)
    order = sorted(range(count), key=lambda index: (-round(float(areas[index]), 6), places[index]))
    islands = []
    for seed in order:
        if group[seed] >= 0:
            continue
        free = group < 0
        near = free & (normals @ normals[seed] > math.cos(PACK["angle"]))
        toward = (normals[near] * areas[near, None]).sum(axis=0)
        toward = toward / np.linalg.norm(toward) if np.linalg.norm(toward) > 1e-9 else normals[seed]
        taken = free & (normals @ toward > math.cos(PACK["angle"]))
        taken[seed] = True
        group[taken] = seed
        helper = np.array([0.0, 0.0, 1.0]) if abs(toward[2]) < 0.9 else np.array([1.0, 0.0, 0.0])
        right = np.cross(helper, toward)
        right /= np.linalg.norm(right)
        up = np.cross(toward, right)
        faces = [index for index in range(count) if taken[index]]
        # Faces of the patch that share an edge belong to one island.
        parent = {index: index for index in faces}

        def find(index):
            while parent[index] != index:
                parent[index] = parent[parent[index]]
                index = parent[index]
            return index

        seen = {}
        for index in faces:
            for key in mesh.polygons[index].edge_keys:
                other = seen.setdefault(key, index)
                if other != index:
                    parent[find(index)] = find(other)
        linked = {}
        for index in faces:
            loops = list(mesh.polygons[index].loop_indices)
            uv[loops] = np.stack([corners[loop_vertex[loops]] @ right, corners[loop_vertex[loops]] @ up], axis=1)
            entry = linked.setdefault(find(index), [[], places[index]])
            entry[0].extend(loops)
            entry[1] = min(entry[1], places[index])
        islands.extend((np.array(loops), place) for loops, place in linked.values())
    return uv, islands


def pack(members):
    """Gives the meshes their UVs in one shared square, the same on every run. Every island of
    `project` is turned to its smallest box, lying down, and the boxes fill shelves from the tallest
    down, at the largest scale that fits."""
    islands = []
    for obj in members:
        mesh = obj.data
        uv, groups = project(mesh)
        for loops, place in groups:
            best = None
            for turn in range(PACK["turns"]):
                angle = math.pi / 2 * turn / PACK["turns"]
                turned = uv[loops] @ np.array([[math.cos(angle), math.sin(angle)], [-math.sin(angle), math.cos(angle)]])
                size = turned.max(axis=0) - turned.min(axis=0)
                if best is None or size[0] * size[1] < best[0] * (1 - 1e-6):
                    best = (size[0] * size[1], turned - turned.min(axis=0), size)
            _, points, size = best
            if size[1] > size[0] * (1 + 1e-6):
                points, size = np.stack([points[:, 1], size[0] - points[:, 0]], axis=1), size[::-1]
            islands.append({"mesh": mesh, "uv": uv, "loops": loops, "points": points, "size": size, "key": (obj.name, place)})
    islands.sort(key=lambda island: (-round(float(island["size"][1]), 6), -round(float(island["size"][0]), 6), island["key"]))
    margin = PACK["margin"]

    def lay(scale):
        x = y = shelf = 0.0
        spots = []
        for island in islands:
            width, height = island["size"] * scale + margin
            if width > 1:
                return None
            if x > 0 and x + width > 1:
                x, y, shelf = 0.0, y + shelf, 0.0
            spots.append((x, y))
            x, shelf = x + width, max(shelf, height)
        return spots if y + shelf <= 1 else None

    low, high = 0.0, 1.0 / max(island["size"][0] for island in islands)
    for _ in range(40):
        middle = (low + high) / 2
        low, high = (middle, high) if lay(middle) else (low, middle)
    for island, (x, y) in zip(islands, lay(low)):
        island["uv"][island["loops"]] = island["points"] * low + (x + margin / 2, y + margin / 2)
    for island in {id(island["mesh"]): island for island in islands}.values():
        mesh = island["mesh"]
        while mesh.uv_layers:
            mesh.uv_layers.remove(mesh.uv_layers[0])
        mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", island["uv"].ravel())


def export_paint(scene, folder):
    """Writes each area as `<area>.glb` for TextureCraft: one material, so one texture set, and every
    mesh named `<colour key>__<name>`, which arrive there as parts. `<area>.json` holds the colours.
    The meshes are baked in the unscaled frame (`unwrap`), so they leave without their root."""
    os.makedirs(folder, exist_ok=True)
    layer = scene.view_layers[0]
    atlas = bpy.data.materials.new("atlas")
    with open(os.path.join(folder, "winter_guides.json"), "w") as file:
        json.dump(winter.GUIDES, file, indent=1)
    for area in ATLASES + ("winter",):
        keep = {}
        for obj in paintable(scene, area):
            keep[obj] = (obj.name, obj.data.materials[0], obj.parent, obj.matrix_world.copy())
            obj.data.materials.clear()
            obj.data.materials.append(atlas)
            obj.parent = None
            obj.matrix_world = Matrix.Identity(4)
            obj.name = f"{STATE['colours'][keep[obj][0]]}__{keep[obj][0]}"
        for obj in scene.collection.all_objects:
            obj.select_set(obj in keep, view_layer=layer)
        bpy.ops.export_scene.gltf(filepath=os.path.join(folder, f"{area}.glb"), export_format="GLB", use_selection=True, use_active_scene=True, export_image_format="NONE", export_yup=True)
        with open(os.path.join(folder, f"{area}.json"), "w") as file:
            json.dump({obj.name: MATERIALS[obj.name.split("__")[0]][0] for obj in keep}, file, indent=1)
        for obj, (name, mat, parent, world) in keep.items():
            obj.name = name
            obj.data.materials.clear()
            obj.data.materials.append(mat)
            obj.parent = parent
            obj.matrix_world = world
        print(f"paint: {area}.glb, {len(keep)} parts")


def add_stage(scene):
    """Camera and light for the preview, roughly how the map looks into the room. Not exported."""
    camera = bpy.data.objects.new("preview_camera", bpy.data.cameras.new("preview_camera"))
    camera.location = Vector((0, -19.5, 20.5)) * SCALE
    camera.rotation_euler = ((Vector((0, 0.6, 1.4)) * SCALE - camera.location).to_track_quat("-Z", "Y")).to_euler()
    camera.data.lens = 46
    sun = bpy.data.objects.new("preview_sun", bpy.data.lights.new("preview_sun", "SUN"))
    sun.rotation_euler, sun.data.energy = (0.7, 0.1, 0.5), 3.0
    for obj in (camera, sun):
        scene.collection.objects.link(obj)
    scene.camera = camera
    world = scene.world or bpy.data.worlds.new(NAME)
    scene.world = world
    if hasattr(world, "use_nodes") and not world.node_tree:
        world.use_nodes = True
    background = next(node for node in world.node_tree.nodes if node.type == "BACKGROUND")
    background.inputs["Color"].default_value = rgba("#cdbfff")
    background.inputs["Strength"].default_value = 0.9
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
    scene.view_settings.view_transform = "Standard"


def hull(points):
    """Convex hull of 2D points, counter-clockwise."""
    points = sorted(set(points))
    if len(points) < 3:
        return points
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lower, upper = [], []
    for point in points:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], point) <= 0:
            lower.pop()
        lower.append(point)
    for point in reversed(points):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], point) <= 0:
            upper.pop()
        upper.append(point)
    return lower[:-1] + upper[:-1]


def distance_to_outline(centre, outline):
    """How far `centre` lies from a convex outline seen from above, 0 inside it."""
    inside = all((b[0] - a[0]) * (centre[1] - a[1]) - (b[1] - a[1]) * (centre[0] - a[0]) >= 0 for a, b in zip(outline, outline[1:] + outline[:1]))
    if inside and len(outline) > 2:
        return 0.0
    best = math.inf
    for a, b in zip(outline, outline[1:] + outline[:1]):
        ab = Vector((b[0] - a[0], b[1] - a[1]))
        ac = Vector((centre[0] - a[0], centre[1] - a[1]))
        t = 0.0 if ab.length_squared == 0 else max(0.0, min(1.0, ac.dot(ab) / ab.length_squared))
        best = min(best, (ac - ab * t).length)
    return best


def box_of(obj):
    """The corners of an object's box in the unscaled frame."""
    return [(obj.matrix_world @ Vector(corner)) / SCALE for corner in obj.bound_box]


def blocking(scene):
    """Names of everything whose box, seen from above, reaches into the free middle."""
    bpy.context.view_layer.update() if bpy.context.scene == scene else scene.view_layers[0].update()
    names = []
    for obj in scene.collection.all_objects:
        if obj.type not in ("MESH", "FONT", "CURVE") or obj.name.split(".")[0] in FLAT:
            continue
        corners = [(obj.matrix_world @ Vector(corner)) / SCALE for corner in obj.bound_box]
        if distance_to_outline((FREE["x"], FREE["y"]), hull([(round(p.x, 6), round(p.y, 6)) for p in corners])) < FREE["radius"]:
            names.append(obj.name)
    return names


def in_core(scene):
    """Names of the winter's meshes whose box, seen from above, reaches into `CORE`."""
    names = []
    for obj in winter_objects(scene):
        if obj.type != "MESH":
            continue
        corners = box_of(obj)
        if min(p.x for p in corners) < CORE["x"][1] and max(p.x for p in corners) > CORE["x"][0] and min(p.y for p in corners) < CORE["y"][1] and max(p.y for p in corners) > CORE["y"][0]:
            names.append(obj.name)
    return sorted(names)


def near_core(scene):
    """{name: gap} of the winter's meshes nearer to `CORE` than `CORE_MARGIN`, in jelly units."""
    near = {}
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in winter_objects(scene):
        if obj.type != "MESH":
            continue
        for vertex in obj.evaluated_get(depsgraph).to_mesh().vertices:
            p = (obj.matrix_world @ vertex.co) / SCALE
            if not CORE_MARGIN["low"] <= p.z <= CORE_MARGIN["high"]:
                continue
            dx = max(CORE["x"][0] - p.x, 0, p.x - CORE["x"][1])
            dy = max(CORE["y"][0] - p.y, 0, p.y - CORE["y"][1])
            gap = math.hypot(dx, dy)
            if gap < CORE_MARGIN["gap"]:
                near[obj.name] = round(min(near.get(obj.name, gap), gap) * SCALE, 3)
    return near


def collisions(scene):
    """Pairs (winter part, room part) whose surfaces cut each other, but for `CONTACTS`."""
    layer = scene.view_layers[0]
    layer.update()
    trees = {}

    def tree(obj):
        if obj not in trees:
            mesh = obj.evaluated_get(layer.depsgraph).to_mesh()
            matrix = obj.matrix_world
            points = [matrix @ vert.co for vert in mesh.vertices]
            trees[obj] = (BVHTree.FromPolygons(points, [poly.vertices[:] for poly in mesh.polygons]), Vector([min(p[i] for p in points) for i in range(3)]), Vector([max(p[i] for p in points) for i in range(3)]))
            obj.evaluated_get(layer.depsgraph).to_mesh_clear()
        return trees[obj]

    cold = sorted((obj for obj in winter_objects(scene) if obj.type == "MESH"), key=lambda obj: obj.name)
    warm = sorted((obj for obj in room_objects(scene) if obj.type in ("MESH", "FONT", "CURVE")), key=lambda obj: obj.name)
    found = []
    for a in cold:
        tree_a, low_a, high_a = tree(a)
        for b in warm:
            if any(a.name.startswith(x) and b.name.startswith(y) for x, y in CONTACTS):
                continue
            tree_b, low_b, high_b = tree(b)
            if any(low_a[i] > high_b[i] or low_b[i] > high_a[i] for i in range(3)):
                continue
            if tree_a.overlap(tree_b):
                found.append((a.name, b.name))
    return found


def signature(path):
    """What a GLB holds without the order Blender happened to write it in: nodes with their placement,
    materials and the triangles of every mesh with rounded positions and UVs. Normals are left out:
    they differ in the last bits with the order of the faces, which splits a vertex now and then."""
    data = open(path, "rb").read()
    size = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + size])
    binary = data[20 + size + 8 :]

    def read(index):
        accessor = gltf["accessors"][index]
        view = gltf["bufferViews"][accessor["bufferView"]]
        count = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[accessor["type"]]
        fmt = {5126: "f", 5123: "H", 5125: "I", 5121: "B"}[accessor["componentType"]]
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        step = view.get("byteStride") or struct.calcsize(fmt) * count
        return [struct.unpack_from("<" + fmt * count, binary, start + i * step) for i in range(accessor["count"])]

    digest = hashlib.sha256()
    for node in sorted(gltf["nodes"], key=lambda node: node["name"]):
        placed = {key: node.get(key) for key in ("name", "translation", "rotation", "scale", "extras")}
        placed["children"] = sorted(gltf["nodes"][child]["name"] for child in node.get("children", []))
        digest.update(json.dumps(placed, sort_keys=True).encode())
        for primitive in gltf["meshes"][node["mesh"]]["primitives"] if "mesh" in node else []:
            digest.update(json.dumps(gltf["materials"][primitive["material"]] if "material" in primitive else None, sort_keys=True).encode())
            positions = read(primitive["attributes"]["POSITION"])
            uvs = read(primitive["attributes"]["TEXCOORD_0"]) if "TEXCOORD_0" in primitive["attributes"] else [()] * len(positions)
            corners = [tuple(round(c, 4) for c in p + uv) for p, uv in zip(positions, uvs)]
            flat = [i[0] for i in read(primitive["indices"])]
            triangles = []
            for start in range(0, len(flat), 3):
                tri = [corners[i] for i in flat[start : start + 3]]
                first = tri.index(min(tri))
                triangles.append(tuple(tri[first:] + tri[:first]))
            digest.update(repr(sorted(triangles)).encode())
    return digest.hexdigest()


def sha256(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest() if os.path.exists(path) else "missing"


def export(scene, path, objects):
    window = bpy.context.window
    if window and window.scene != scene:
        window.scene = scene
    for obj in scene.collection.all_objects:
        obj.select_set(obj in objects, view_layer=scene.view_layers[0])
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, use_active_scene=True, export_apply=True, export_yup=True,
        export_extras=True, export_image_format="NONE", export_animations=False,
        export_cameras=False, export_lights=False, export_tangents=False,
    )
    return os.path.getsize(path)


def glb_vertices(path):
    """Vertices as a GLB holds them: split wherever a UV or normal seam runs."""
    with open(path, "rb") as file:
        data = file.read()
    gltf = json.loads(data[20 : 20 + struct.unpack("<I", data[12:16])[0]])
    return sum(gltf["accessors"][p["attributes"]["POSITION"]]["count"] for m in gltf["meshes"] for p in m["primitives"])


def count_vertices(objects):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    return sum(len(obj.evaluated_get(depsgraph).to_mesh().vertices) for obj in objects if obj.type in ("MESH", "FONT", "CURVE"))


def main(argv):
    before = sha256(OUT)
    scene = build()
    code = 0
    if "--export" in argv or "--check" in argv:
        folder = tempfile.mkdtemp()
        fresh = os.path.join(folder, "livingRoom.glb")
        size = export(scene, fresh, room_objects(scene))
        same = os.path.exists(OUT) and signature(fresh) == signature(OUT)
        if "--export" in argv and not same:
            shutil.copyfile(fresh, OUT)
            same = True
        vertices = count_vertices(room_objects(scene))
        blocked = blocking(scene)
        print(f"livingRoom.glb: {size} bytes, {vertices} vertices, in the middle: {blocked or 'nothing'}, {'same as' if same else 'DIFFERS from'} the file")
        winter_path = WINTER_OUT if "--export" in argv else os.path.join(folder, "livingRoomWinter.glb")
        winter_size = export(scene, winter_path, winter_objects(scene))
        winter_vertices = glb_vertices(winter_path)
        walkway, cuts, near = in_core(scene), collisions(scene), near_core(scene)
        crowding = {name: gap for name, gap in near.items() if not name.startswith(HANGING)}
        print(f"livingRoomWinter.glb: {winter_size} bytes, {winter_vertices} vertices, sha256 {sha256(winter_path)}")
        print(f"winter in the walkway: {walkway or 'nothing'}, nearer than a jelly to it: {near or 'nothing'}, cuts into the room: {cuts or 'nothing'}")
        print(f"livingRoom.glb sha256 before {before}, after {sha256(OUT)}")
        too_big = size > BUDGET["bytes"] or vertices > BUDGET["vertices"] or winter_size > WINTER_BUDGET["bytes"] or winter_vertices > WINTER_BUDGET["vertices"]
        if "--check" in argv and (too_big or blocked or not same or walkway or crowding or cuts):
            code = 1
    if "--paint" in argv:
        export_paint(scene, os.path.abspath(argv[argv.index("--paint") + 1]))
    dress_preview()
    for obj in winter_objects(scene):
        obj.hide_render = "--winter" not in argv
    if "--preview" in argv:
        scene.render.engine = "BLENDER_EEVEE"
        scene.render.filepath = os.path.abspath(argv[argv.index("--preview") + 1])
        bpy.ops.render.render(write_still=True, scene=scene.name)
    return code


if __name__ == "__main__":
    status = main(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    if bpy.app.background:
        sys.exit(status)
