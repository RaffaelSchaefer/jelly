"""Builds the gaming living room of the jellies: the room the map shows after the LAN, when the hall
has no layout any more. A TV corner with sideboard, console and speakers that the couch turns to, a
gaming nook with desk, PC and chair, an arcade cabinet, a window with a night sky, beanbags and what
is left of the LAN (a crate with cables, pizza boxes, cans).

    blender --background --factory-startup --python blender/build_living_room.py -- [--export] [--check] [--preview out.png] [--paint folder]

    --export           write packages/jelly-stage/src/livingRoom.glb
    --check            build, measure the GLB (exported to a temporary folder unless --export ran) and
                       exit 1 past the budget or when something stands in the free middle
    --preview out.png  render the room from above the open front (EEVEE)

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

The parts live in `living_room/`: `kit.py` (sizes, materials, building blocks) and one module per
area (`AREAS`). Every area but the shell has one painted picture, its atlas `atlas_<area>.webp`: all
its plain-coloured meshes share unique UVs (`unwrap`) and the material `room_atlas_<area>`. While an
atlas does not exist, its area keeps its plain colours. `--paint folder` writes each area as a GLB
for TextureCraft (`export_paint`), where the atlas is painted onto the model.
"""
import json
import math
import os
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True  # no __pycache__ next to the scripts

from living_room import corner, desk, lounge, media, shell  # noqa: E402
from living_room.kit import *  # noqa: E402, F403

OUT = os.path.normpath(os.path.join(HERE, "..", "..", "..", "packages", "jelly-stage", "src", "livingRoom.glb"))


BUDGET = {"bytes": 2_200_000, "vertices": 60_000}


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
    return scene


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
    mesh named `<colour key>__<name>`, which arrive there as parts. `<area>.json` holds the colours."""
    os.makedirs(folder, exist_ok=True)
    layer = scene.view_layers[0]
    atlas = bpy.data.materials.new("atlas")
    for area in ATLASES:
        keep = {}
        for obj in paintable(scene, area):
            keep[obj] = (obj.name, obj.data.materials[0], obj.parent, obj.matrix_world.copy())
            obj.data.materials.clear()
            obj.data.materials.append(atlas)
            obj.parent = None
            obj.matrix_world = keep[obj][3]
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


def export(scene, path):
    window = bpy.context.window
    if window and window.scene != scene:
        window.scene = scene
    for obj in scene.collection.all_objects:
        obj.select_set(obj.type in ("MESH", "FONT", "CURVE", "EMPTY"), view_layer=scene.view_layers[0])
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, use_active_scene=True, export_apply=True, export_yup=True,
        export_extras=True, export_image_format="NONE", export_animations=False,
        export_cameras=False, export_lights=False, export_tangents=False,
    )
    return os.path.getsize(path)


def main(argv):
    scene = build()
    code = 0
    if "--export" in argv or "--check" in argv:
        path = OUT if "--export" in argv else os.path.join(tempfile.mkdtemp(), "livingRoom.glb")
        size = export(scene, path)
        depsgraph = bpy.context.evaluated_depsgraph_get()
        vertices = sum(len(obj.evaluated_get(depsgraph).to_mesh().vertices) for obj in scene.collection.all_objects if obj.type in ("MESH", "FONT", "CURVE"))
        blocked = blocking(scene)
        print(f"livingRoom.glb: {size} bytes, {vertices} vertices, in the middle: {blocked or 'nothing'}")
        if "--check" in argv and (size > BUDGET["bytes"] or vertices > BUDGET["vertices"] or blocked):
            code = 1
    if "--paint" in argv:
        export_paint(scene, os.path.abspath(argv[argv.index("--paint") + 1]))
    dress_preview()
    if "--preview" in argv:
        scene.render.engine = "BLENDER_EEVEE"
        scene.render.filepath = os.path.abspath(argv[argv.index("--preview") + 1])
        bpy.ops.render.render(write_still=True, scene=scene.name)
    return code


if __name__ == "__main__":
    status = main(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    if bpy.app.background:
        sys.exit(status)
