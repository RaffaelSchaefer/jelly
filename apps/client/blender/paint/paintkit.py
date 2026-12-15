"""Paints the picture of one cosmetic onto its model in TextureCraft via CLI (port 0) or its control channel.

    from paintkit import Painter, tone
    p = Painter("mini-backpack", port=7901)   # opens paint/mini-backpack/mini-backpack.glb, all neutral
    p.shade(0.3)                                # soft baked ambient occlusion in the creases
    p.layer("seams", p.named("Rucksackgrün"))  # a paint layer that shows only on these parts
    p.stroke(part, [(x, y, z), ...], tone(0.7), width=0.012)   # a line on the surface
    p.publish()                                 # -> packages/jelly-scene/art/cosmetics/mini-backpack.webp

The picture multiplies the colour of every material (toon.frag.glsl): `NEUTRAL` leaves it as it is,
`tone(0.7)` darkens it to 70 %, `tone(1.4)` lightens it (up to 2). `toward(part, "#rrggbb")` is the
tone that turns the part's own colour into that colour, as far as a multiplier can. A part with
`tint` in `<id>.json` takes the wearer's colour: paint it in greys only, or its hue shifts with every
wearer. Neon parts ignore the picture.

Points are in the cosmetic's own frame, the numbers of its generator (Three.js: x right, y up, z to
the camera). A point a little off the surface snaps to its closest point. Widths are in the same
units. Parts are the meshes, named `<material>__<object>` (see `<id>.json`).

For a positive port, first start a window of your own and stop it by its PID only:
    /Applications/TextureCraft.app/Contents/MacOS/TextureCraft --control <port> --empty
"""
import json, math, os, socket, struct, tempfile, time

from craft_cli import Craft
from publish import publish

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.normpath(os.path.join(HERE, "..", "..", "..", "..", "packages", "jelly-scene", "art", "cosmetics"))
PRESET = {"name": "Jelly base color", "maps": [{"bit_depth": 8, "format": "Png", "file": "$textureSet_basecolor",
          "channels": [[c, {"Channel": {"channel": "BaseColor", "component": i}}] for i, c in enumerate("RGB")]}]}
# Brush size 100 paints a line this wide in UV space (measured, see `calibrate`).
BRUSH_UV = 1.25


def srgb(linear):
    linear = min(1.0, max(0.0, linear))
    return round(255 * (linear * 12.92 if linear <= 0.0031308 else 1.055 * linear ** (1 / 2.4) - 0.055))


def linear(hex_colour):
    channels = [int(hex_colour[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]


def tone(*factors):
    """The colour that multiplies a part by `factors` (one for all channels or r, g, b): 1 keeps it."""
    r, g, b = factors * 3 if len(factors) == 1 else factors
    return "#" + "".join(f"{srgb(f / 2):02x}" for f in (r, g, b))


NEUTRAL = tone(1)


class Session:
    def __init__(self, port):
        token = open(os.path.join(tempfile.gettempdir(), f"texturecraft-control-{port}.token")).read().strip()
        self.stream = socket.create_connection(("127.0.0.1", port), timeout=1800).makefile("rw")
        self.counter = 0
        assert self.call("auth", {"token": token}).get("ok")

    def call(self, method, params=None):
        self.counter += 1
        self.stream.write(json.dumps({"id": self.counter, "method": method, "params": params or {}}) + "\n")
        self.stream.flush()
        return json.loads(self.stream.readline())

    def run(self, command, params=None):
        """Runs a command. A timeout is not a failure: the app keeps working, so wait for it."""
        reply = self.call("command.run", {"id": command, "params": params or {}})
        if not reply.get("ok") and "timeout" in str(reply.get("error")):
            for _ in range(120):
                time.sleep(3)
                if self.call("ping").get("ok"):
                    return None
        if not reply.get("ok"):
            raise RuntimeError(f"{command} {json.dumps(params)[:200]} -> {reply.get('error')}")
        return reply.get("result")


def read_glb(path):
    """The meshes of a GLB by node name: positions, UVs and triangles."""
    data = open(path, "rb").read()
    size = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + size])
    binary = data[20 + size + 8 :]

    def read(index):
        accessor = gltf["accessors"][index]
        view = gltf["bufferViews"][accessor["bufferView"]]
        count = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[accessor["type"]]
        fmt = {5126: "f", 5123: "H", 5125: "I", 5121: "B"}[accessor["componentType"]]
        step = view.get("byteStride") or struct.calcsize(fmt) * count
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        return [struct.unpack_from("<" + fmt * count, binary, start + i * step) for i in range(accessor["count"])]

    parts = {}
    for node in gltf["nodes"]:
        if "mesh" not in node:
            continue
        positions, uvs, triangles = [], [], []
        for primitive in gltf["meshes"][node["mesh"]]["primitives"]:
            base = len(positions)
            positions += read(primitive["attributes"]["POSITION"])
            uvs += read(primitive["attributes"]["TEXCOORD_0"])
            flat = [i[0] + base for i in read(primitive["indices"])]
            triangles += [flat[i : i + 3] for i in range(0, len(flat), 3)]
        parts[node["name"]] = {"positions": positions, "uvs": uvs, "triangles": triangles}
    return parts


def closest_on_triangle(p, a, b, c):
    """Barycentric weights of the point of triangle abc closest to p, and its squared distance."""
    sub = lambda u, v: (u[0] - v[0], u[1] - v[1], u[2] - v[2])
    dot = lambda u, v: u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
    ab, ac, ap = sub(b, a), sub(c, a), sub(p, a)
    d1, d2 = dot(ab, ap), dot(ac, ap)
    d00, d01, d11 = dot(ab, ab), dot(ab, ac), dot(ac, ac)
    det = d00 * d11 - d01 * d01
    v, w = ((d11 * d1 - d01 * d2) / det, (d00 * d2 - d01 * d1) / det) if det > 1e-18 else (0.0, 0.0)
    v, w = max(0.0, v), max(0.0, w)
    if v + w > 1:
        v, w = v / (v + w), w / (v + w)
    u = 1 - v - w
    q = tuple(u * a[i] + v * b[i] + w * c[i] for i in range(3))
    return (u, v, w), dot(sub(p, q), sub(p, q))


def bounds_tree(points, faces):
    """Für die vielen Pinselstriche die Dreiecke einmal entlang der längsten Achse teilen."""
    def node(indices):
        vertices = [points[v] for i in indices for v in faces[i]]
        box = [(min(axis), max(axis)) for axis in zip(*vertices)]
        if len(indices) <= 12:
            return box, indices, ()
        axis = max(range(3), key=lambda i: box[i][1] - box[i][0])
        indices.sort(key=lambda i: sum(points[v][axis] for v in faces[i]))
        mid = len(indices) // 2
        return box, (), (node(indices[:mid]), node(indices[mid:]))
    return node(list(range(len(faces))))


def nearby(node, point, limit):
    """Zuerst den näheren Ast prüfen. Entfernte Kästen können den besten Treffer nie schlagen."""
    def distance(child):
        return sum(max(lo - x, x - hi, 0) ** 2 for x, (lo, hi) in zip(point, child[0]))
    yield from node[1]
    for child in sorted(node[2], key=distance):
        if distance(child) <= limit() + 1e-14:
            yield from nearby(child, point, limit)


class Painter:
    def __init__(self, name, port, resolution=2048):
        self.name = name
        self.s = Session(port) if port else Craft("TextureCraft")
        self.folder = os.path.join(HERE, name)
        self.parts = read_glb(os.path.join(self.folder, f"{name}.glb"))
        self.info = json.load(open(os.path.join(self.folder, f"{name}.json"), encoding="utf-8"))
        self.s.run("file.new", {"mesh": os.path.join(self.folder, f"{name}.glb"), "resolution": resolution, "name": name})
        missing = set(self.info) - set(self.s.run("textureSet.parts"))
        assert not missing, f"parts missing in TextureCraft: {sorted(missing)[:5]}"
        self.s.run("tool.brush", {"hardness": 100, "flow": 100, "opacity": 100, "spacing": 5, "jitterSize": 0, "jitterAngle": 0, "jitterFlow": 0, "jitterPosition": 0})
        self.paint_layer = self.pen = None
        self.indices = {}
        self.density = self.measure()
        self.fill("neutral", NEUTRAL)

    def measure(self):
        """UV units per model unit: the packing gives every island the same scale."""
        ratios = []
        for mesh in self.parts.values():
            for i, j, _ in mesh["triangles"][:: max(1, len(mesh["triangles"]) // 40)]:
                length = math.dist(mesh["positions"][i], mesh["positions"][j])
                if length > 1e-6:
                    ratios.append(math.dist(mesh["uvs"][i], mesh["uvs"][j]) / length)
        return sorted(ratios)[len(ratios) // 2]

    def named(self, *prefixes):
        """The parts whose name starts with one of `prefixes`, e.g. a material's name."""
        found = [part for part in self.info if part.startswith(prefixes)]
        assert found, f"no part starts with {prefixes}: {sorted(self.info)}"
        return found

    def centre(self, part):
        points = self.parts[part]["positions"]
        return tuple(sum(p[i] for p in points) / len(points) for i in range(3))

    def bounds(self, part):
        points = self.parts[part]["positions"]
        return tuple(min(p[i] for p in points) for i in range(3)), tuple(max(p[i] for p in points) for i in range(3))

    def toward(self, part, colour):
        """The tone that turns the colour of `part` into `colour`, as far as a multiplier reaches."""
        return tone(*(min(2.0, want / max(have, 1e-4)) for want, have in zip(linear(colour), linear(self.info[part]["colour"]))))

    def fill(self, name, colour, parts=None, **blend):
        """A fill layer in one tone, on `parts` only (all without). `blend` goes to layer.blend, e.g.
        mode="Multiply", opacity=0.5. Without a blend mode it covers every layer below it on its
        parts, a baked `shade` too: lay fills and patterns first, shade and strokes after."""
        layer = self.s.run("layer.add.fill", {"name": name, "color": colour, "roughness": 0.8, "metallic": 0.0})["layer"]
        if parts:
            self.s.run("layer.set", {"layer": layer, "geometryMask": list(parts)})
        if blend:
            self.s.run("layer.blend", {"layer": layer, "channel": "baseColor", **blend})
        return layer

    def pattern(self, name, kind, parts, low=None, high=None, scale=8, opacity=1.0, **more):
        """A procedural fill (`kind` from layer.fill.set, e.g. a noise) between the tones `low` and
        `high`, laid on by triplanar projection so it crosses the seams, on `parts` only."""
        layer = self.fill(name, NEUTRAL, parts)
        self.s.run("layer.fill.set", {"layer": layer, "channel": "baseColor", "procedural": kind, "scale": scale, "low": low or tone(0.85), "high": high or tone(1.15), **more})
        self.s.run("layer.fill.projection", {"layer": layer, "projection": "triplanar", "sharpness": 8})
        self.s.run("layer.blend", {"layer": layer, "channel": "baseColor", "opacity": opacity})
        return layer

    def tile(self, name, parts, scale=6, opacity=1.0):
        """Multiplies the near-white tile `tiles/<name>.png` (knit, fabric, wood; made in MaterialCraft
        by tiles/run_mc.py) over `parts`, `scale` repeats per model unit, by triplanar projection so
        it crosses the seams. White keeps the colour, its darker lines darken."""
        resource = self.s.run("resource.import", {"path": os.path.join(HERE, "tiles", f"{name}.png")})["name"]
        layer = self.s.run("layer.add.image", {"name": resource, "channel": "baseColor", "projection": "triplanar", "scale": scale})["layer"]
        self.s.run("layer.set", {"layer": layer, "geometryMask": list(parts)})
        self.s.run("layer.blend", {"layer": layer, "channel": "baseColor", "mode": "Multiply", "opacity": opacity})
        return layer

    def shade(self, strength=0.3, colour=None, parts=None, resolution=1024):
        """Bakes ambient occlusion and multiplies a soft shade in where parts touch or fold into each
        other. On open, rounded shapes it changes nothing."""
        self.s.run("bake.run", {"maps": ["ambientOcclusion", "curvature"], "resolution": resolution})
        layer = self.s.run("layer.add.fill", {"name": "shade", "color": colour or tone(0.45), "roughness": 0.8, "metallic": 0.0})["layer"]
        if parts:
            self.s.run("layer.set", {"layer": layer, "geometryMask": list(parts)})
        self.s.run("mask.add.black", {"layer": layer})
        self.s.run("effect.add.generator", {"layer": layer, "generator": "ambientOcclusion", "level": 0.5, "softness": 0.7, "invert": True})
        self.s.run("layer.blend", {"layer": layer, "channel": "baseColor", "mode": "Multiply", "opacity": strength})
        return layer

    def layer(self, name, parts=None):
        """A new paint layer. With `parts` it shows only on them, so a dab that spills over the edge
        of an island cannot land on a neighbour in the atlas. Many strokes in one layer get slow:
        take one layer per part or motif."""
        self.paint_layer = self.s.run("layer.add.paint", {"name": name})["layer"]
        if parts:
            self.s.run("layer.set", {"layer": self.paint_layer, "geometryMask": list(parts)})
        self.s.run("layer.select", {"layer": self.paint_layer, "target": "content"})
        self.s.run("tool.paint")
        self.pen = None
        return self.paint_layer

    def uv(self, part, point):
        """The UV of the surface point of `part` closest to `point`."""
        mesh, best = self.parts[part], None
        if part not in self.indices:
            self.indices[part] = bounds_tree(mesh["positions"], mesh["triangles"])
        for index in nearby(self.indices[part], point, lambda: best[0] if best else math.inf):
            i, j, k = mesh["triangles"][index]
            weights, distance = closest_on_triangle(point, mesh["positions"][i], mesh["positions"][j], mesh["positions"][k])
            if best is None or (distance, index) < best[:2]:
                best = (distance, index, weights, (i, j, k))
        _, _, (u, v, w), (i, j, k) = best
        a, b, c = mesh["uvs"][i], mesh["uvs"][j], mesh["uvs"][k]
        return [u * a[0] + v * b[0] + w * c[0], u * a[1] + v * b[1] + w * c[1]]

    def set_pen(self, colour, width, opacity=100, hardness=100):
        if self.paint_layer is None:
            self.layer("details")
        pen = (colour, width, opacity, hardness)
        if self.pen != pen:
            self.s.run("tool.material", {"channel": "baseColor", "color": colour})
            self.s.run("tool.brush", {"size": min(100, 100 * width * self.density / BRUSH_UV), "opacity": opacity, "hardness": hardness})
            self.pen = pen

    def runs(self, part, points, step):
        """The UV polylines of a 3D polyline on `part`, cut wherever the UVs jump over a seam."""
        dense = []
        for a, b in zip(points, points[1:]):
            count = max(1, int(math.dist(a, b) / step))
            dense += [tuple(a[i] + (b[i] - a[i]) * n / count for i in range(3)) for n in range(count)]
        dense.append(tuple(points[-1]))
        run, runs = [], []
        for uv in (self.uv(part, point) for point in dense):
            if run and math.dist(run[-1], uv) > 4 * step * self.density + 0.002:
                runs.append(run)
                run = []
            run.append(uv)
        runs.append(run)
        return runs

    def stroke(self, part, points, colour, width=0.01, step=None, opacity=100, hardness=100):
        """A brush line `width` wide over the surface of `part` through 3D points. One point gives a
        round dab. The line may run over an edge of the mesh, it is cut at the seams of the UVs."""
        self.set_pen(colour, width, opacity, hardness)
        for run in self.runs(part, points, step or max(width / 2, 0.004)):
            if len(run) == 1 and len(points) == 1:
                run = [run[0], [run[0][0] + 0.0004, run[0][1]]]
            # A lone point next to a seam would leave a stray dab.
            if len(run) > 1:
                self.s.run("tool.strokeUv", {"points": run})

    def dot(self, part, point, colour, width=0.02, **more):
        self.stroke(part, [point], colour, width, **more)

    def shape(self, part, points, colour, step=0.006):
        """A filled outline on `part` through 3D points (closed for you). It must lie on one island of
        the UVs: across a seam only the largest piece is filled."""
        self.set_pen(colour, 0.004)
        run = max(self.runs(part, [*points, points[0]], step), key=len)
        if len(run) > 2:
            self.s.run("tool.path", {"uvPoints": run, "closed": True, "fill": True, "commit": True})

    def export(self):
        """Writes the picture as a PNG into `<id>/out/` and returns its path. The islands grow until
        they meet: no empty ground is left that small mipmaps would mix into their edges."""
        folder = os.path.join(self.folder, "out", str(int(time.time())))
        os.makedirs(folder, exist_ok=True)
        files = self.s.run("file.exportTextures", {"dir": folder, "preset": PRESET, "format": "png", "padding": "infinite"})["files"]
        return files[0]

    def publish(self, size=None, budget=None):
        """Schreibt das WebP fürs Bundle und beendet die eigene CLI-Sitzung."""
        os.makedirs(ART, exist_ok=True)
        source = self.export()
        if isinstance(self.s, Craft):
            self.s.close()
        return publish(source, os.path.join(ART, f"{self.name}.webp"), size, budget)

    def save(self):
        self.s.run("file.saveAs", {"path": os.path.join(self.folder, f"{self.name}.tcraft")})
