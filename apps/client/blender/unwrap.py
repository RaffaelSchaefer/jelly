"""UVs for the cosmetics that carry a painted picture, the same on every run.

`setup_cosmetics.export` calls `prepare` for every cosmetic in `TEXTURED`: it bakes modifiers and
placement into copies of the meshes, gives them UVs in one shared square and exports those copies.
`export_paint` writes the same copies once more for TextureCraft (`paint/<id>/<id>.glb`, see
`paint/paintkit.py`). A cosmetic outside `TEXTURED` is exported as before, without UVs: they cost
bytes in the bundle.

Blender's smart_project places islands with a packer that searches against the clock, differently
on every run, and Blender numbers the faces of some meshes differently from run to run. A painted
atlas would no longer fit the next export. So `project` and `pack` go only by where a face lies,
never by its index. Change a shape and its picture must be painted again.
"""
import json
import math
import os

import bpy
import numpy as np
from mathutils import Matrix

# The cosmetics with a picture in packages/jelly-scene/art/cosmetics. Thin, glass and neon ones
# (whiskers, piercings, both glasses) stay plain.
TEXTURED = {
    "bandana", "bat-wings", "beanie", "bell-collar", "bfg", "cat-ears", "cat-paws", "cat-tail", "chicken", "crown",
    "cyber-cat-ears", "fairy-wings", "golden-cup", "goose", "headset", "headset-neutral", "hollow-helmet", "hood",
    "kite-shield", "kitten", "knit-scarf", "long-schnoerbi", "mini-backpack", "nail-sword", "nasal-helmet", "octopus",
    "ogre-ears", "party-hat", "santa-hat", "schnoerbi-mask", "snail-shell", "sprout", "wizard-hat", "yarn-ball",
}
# `margin` is the gap between islands: 4 texels of a 512 px picture, so mipmaps and the dilation of
# the export have room. Faces within `angle` of each other share a patch.
PACK = {"margin": 4 / 512, "turns": 12, "angle": math.radians(66)}
PAINT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "paint")


def project(mesh):
    """Splits a mesh into flat-ish patches and lays each out by looking straight at it. Returns the
    UVs per loop, in the mesh's own units, and for every island its loops and the place of its
    first face."""
    count = len(mesh.polygons)
    normals = np.empty(count * 3)
    mesh.polygons.foreach_get("normal", normals)
    normals = normals.reshape(-1, 3)
    areas = np.empty(count)
    mesh.polygons.foreach_get("area", areas)
    centres = np.empty(count * 3)
    mesh.polygons.foreach_get("center", centres)
    places = [tuple(row) for row in np.round(centres.reshape(-1, 3), 5).tolist()]
    corners = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", corners)
    corners = corners.reshape(-1, 3)
    loop_vertex = np.empty(len(mesh.loops), dtype=np.int64)
    mesh.loops.foreach_get("vertex_index", loop_vertex)
    uv = np.zeros((len(mesh.loops), 2))
    group = np.full(count, -1)
    order = sorted(range(count), key=lambda index: (-round(float(areas[index]), 9), places[index]))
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
        faces = np.flatnonzero(taken).tolist()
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
    """Gives the meshes their UVs in one shared square. Every island of `project` is turned to its
    smallest box, lying down, and the boxes fill shelves from the tallest down, at the largest
    scale that fits."""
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
    islands.sort(key=lambda island: (-round(float(island["size"][1]), 7), -round(float(island["size"][0]), 7), island["key"]))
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


def prepare(collection, meshes):
    """Copies of `meshes` with modifiers and placement baked in and UVs from `pack`, linked to
    `collection`. The caller exports them and hands them to `discard`."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    copies = []
    for obj in sorted(meshes, key=lambda obj: obj.name):
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), preserve_all_data_layers=True, depsgraph=depsgraph)
        mesh.transform(obj.matrix_world)
        copy = bpy.data.objects.new(f"{obj.name}.uv", mesh)
        for key in obj.keys():
            copy[key] = obj[key]
        collection.objects.link(copy)
        copy.matrix_world = Matrix.Identity(4)
        copies.append(copy)
    pack(copies)
    return copies


def discard(copies):
    for copy in copies:
        mesh = copy.data
        bpy.data.objects.remove(copy, do_unlink=True)
        bpy.data.meshes.remove(mesh)


def export_paint(name, copies):
    """Writes the copies as `paint/<name>/<name>.glb` for TextureCraft: one material, so one texture
    set, and every mesh named `<material>__<object>`, which arrive there as parts. `<name>.json`
    holds per part its colour and the material's properties (`tint`, `fluff`, `neon`, ...)."""
    folder = os.path.join(PAINT, name)
    os.makedirs(folder, exist_ok=True)
    atlas = bpy.data.materials.new("atlas")
    parts, kept = {}, []
    for obj in bpy.context.view_layer.objects:
        obj.select_set(False)
    for copy in copies:
        mat = copy.data.materials[0]
        kept.append((copy, copy.name, mat))
        copy.name = f"{mat.name.replace(' ', '_')}__{copy.name.removesuffix('.uv').replace(' ', '_')}"
        r, g, b = (round(255 * (c * 12.92 if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055)) for c in mat.diffuse_color[:3])
        parts[copy.name] = {"colour": f"#{r:02x}{g:02x}{b:02x}", **{key: mat[key] for key in mat.keys() if isinstance(mat[key], (int, float))}}
        copy.data.materials.clear()
        copy.data.materials.append(atlas)
        copy.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(folder, f"{name}.glb"), export_format="GLB", use_selection=True, export_yup=True,
        export_image_format="NONE", export_animations=False, export_cameras=False, export_lights=False,
    )
    with open(os.path.join(folder, f"{name}.json"), "w", encoding="utf-8") as file:
        json.dump(parts, file, indent=1, ensure_ascii=False)
    for copy, old, mat in kept:
        copy.name = old
        copy.data.materials.clear()
        copy.data.materials.append(mat)
    bpy.data.materials.remove(atlas)


def slim(path):
    """Rewrites a GLB with its normals as bytes and its UVs as shorts (KHR_mesh_quantization, which
    three.js reads as it is). UVs split every vertex on a seam and add eight bytes to each; this
    wins that back, the file ends up about as large as it was without UVs."""
    import struct

    data = open(path, "rb").read()
    size = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + size])
    binary = data[20 + size + 8 :]
    packed = {}
    for mesh in gltf["meshes"]:
        for primitive in mesh["primitives"]:
            packed[primitive["attributes"]["NORMAL"]] = (np.int8, 5120, 127)
            packed[primitive["attributes"]["TEXCOORD_0"]] = (np.uint16, 5123, 65535)
    kinds = {5126: "<f4", 5123: "<u2", 5125: "<u4", 5121: "u1"}
    widths = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}
    chunks, views, offset = [], [], 0
    for index, accessor in enumerate(gltf["accessors"]):
        view = gltf["bufferViews"][accessor["bufferView"]]
        width = widths[accessor["type"]]
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        values = np.frombuffer(binary, kinds[accessor["componentType"]], accessor["count"] * width, start).reshape(-1, width)
        fresh = {key: view[key] for key in ("target",) if key in view}
        if index in packed:
            kind, component, top = packed[index]
            values = np.round(np.clip(values, -1, 1) * top).astype(kind)
            if width == 3:
                # Every element starts on a multiple of four bytes: a fourth, empty byte per normal.
                values = np.concatenate([values, np.zeros((len(values), 1), kind)], axis=1)
                fresh["byteStride"] = 4
            accessor.update(componentType=component, normalized=True)
        blob = values.tobytes()
        blob += b"\0" * (-len(blob) % 4)
        views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(blob), **fresh})
        accessor.update(bufferView=index, byteOffset=0)
        chunks.append(blob)
        offset += len(blob)
    gltf["bufferViews"] = views
    gltf["buffers"] = [{"byteLength": offset}]
    for key in ("extensionsUsed", "extensionsRequired"):
        gltf[key] = sorted({*gltf.get(key, []), "KHR_mesh_quantization"})
    text = json.dumps(gltf, separators=(",", ":"), ensure_ascii=False).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as file:
        file.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + offset))
        file.write(struct.pack("<I4s", len(text), b"JSON") + text)
        file.write(struct.pack("<I4s", offset, b"BIN\0") + b"".join(chunks))
