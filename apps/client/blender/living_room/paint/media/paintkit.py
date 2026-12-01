"""Paints the atlas of one area of the living room onto its model in TextureCraft.

    from paintkit import Painter
    p = Painter("corner", port=7878)       # opens <paint>/corner.glb, one fill layer per colour
    p.shade(0.35)                           # soft baked ambient occlusion, multiplied over the colours
    p.fill("card print", "#c8553d", ["card__pizza_lid"])    # a colour on whole parts
    p.stroke("card__pizza_lid", [(x, y, z), ...], "#ffffff", size=3)   # a line on the surface
    p.publish()                             # -> packages/jelly-stage/art/living-room/atlas_corner.webp

Points are in the Blender frame of build_living_room.py BEFORE the room's scale (x right, y back,
z up): the same numbers the build modules use, in world space of the unscaled room.
Parts are the meshes of the area, named `<colour key>__<object name>` (see <paint>/<area>.json).
"""
import base64, collections, json, math, os, socket, struct, subprocess, tempfile, time

HERE = os.path.dirname(os.path.abspath(__file__))
PAINT = os.path.join(HERE, "paint")
ART = os.path.normpath(os.path.join(HERE, *[".."] * (5 if os.path.basename(HERE) == "tools" else 6), "packages", "jelly-stage", "art", "living-room"))
MAGICK = "/opt/homebrew/bin/magick"
PRESET = {"name": "Jelly base color", "maps": [{"bit_depth": 8, "format": "Png", "file": "$textureSet_basecolor",
          "channels": [[c, {"Channel": {"channel": "BaseColor", "component": i}}] for i, c in enumerate("RGB")]}]}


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
    """The meshes of a GLB by node name: positions (Blender frame), UVs and triangles."""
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
            positions += [(x, -z, y) for x, y, z in read(primitive["attributes"]["POSITION"])]  # y-up -> Blender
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
    v, w = ((d11 * d1 - d01 * d2) / det, (d00 * d2 - d01 * d1) / det) if det > 1e-12 else (0.0, 0.0)
    v, w = max(0.0, v), max(0.0, w)
    if v + w > 1:
        v, w = v / (v + w), w / (v + w)
    u = 1 - v - w
    q = tuple(u * a[i] + v * b[i] + w * c[i] for i in range(3))
    return (u, v, w), dot(sub(p, q), sub(p, q))


class Painter:
    def __init__(self, area, port, resolution=1024, colours=True):
        self.area, self.s = area, Session(port)
        self.parts = read_glb(os.path.join(PAINT, f"{area}.glb"))
        self.colours = json.load(open(os.path.join(PAINT, f"{area}.json")))
        self.s.run("file.new", {"mesh": os.path.join(PAINT, f"{area}.glb"), "resolution": resolution, "name": f"atlas_{area}"})
        missing = set(self.colours) - set(self.s.run("textureSet.parts"))
        assert not missing, f"parts missing in TextureCraft: {sorted(missing)[:5]}"
        self.s.run("tool.brush", {"hardness": 100, "flow": 100, "opacity": 100, "spacing": 5, "jitterSize": 0, "jitterAngle": 0, "jitterFlow": 0, "jitterPosition": 0})
        self.paint_layer = None
        if colours:
            by_colour = collections.defaultdict(list)
            for part, colour in self.colours.items():
                by_colour[colour].append(part)
            for colour, names in by_colour.items():
                self.fill(names[0].split("__")[0], colour, names)

    def named(self, prefix):
        """The parts whose name starts with `prefix` (e.g. `card__pizza_box`)."""
        return [part for part in self.colours if part.startswith(prefix)]

    def fill(self, name, colour, parts, **more):
        """A fill layer in one colour, showing only on `parts`. `more` goes to layer.blend, e.g. opacity."""
        layer = self.s.run("layer.add.fill", {"name": name, "color": colour, "roughness": 0.8, "metallic": 0.0})["layer"]
        self.s.run("layer.set", {"layer": layer, "geometryMask": parts})
        if more:
            self.s.run("layer.blend", {"layer": layer, "channel": "baseColor", **more})
        return layer

    def shade(self, strength=0.35, colour="#5a3a6b", parts=None, resolution=1024):
        """Bakes ambient occlusion and multiplies a soft tinted shade into the creases."""
        self.s.run("bake.run", {"maps": ["ambientOcclusion", "curvature"], "resolution": resolution})
        layer = self.s.run("layer.add.fill", {"name": "shade", "color": colour, "roughness": 0.8, "metallic": 0.0})["layer"]
        if parts:
            self.s.run("layer.set", {"layer": layer, "geometryMask": parts})
        self.s.run("mask.add.black", {"layer": layer})
        self.s.run("effect.add.generator", {"layer": layer, "generator": "ambientOcclusion", "level": 0.5, "softness": 0.7})
        self.s.run("layer.blend", {"layer": layer, "channel": "baseColor", "mode": "Multiply", "opacity": strength})
        return layer

    def uv(self, part, point):
        """The UV (as TextureCraft's strokeUv wants it) of the surface point of `part` closest to `point`."""
        mesh, best = self.parts[part], None
        for i, j, k in mesh["triangles"]:
            weights, distance = closest_on_triangle(point, mesh["positions"][i], mesh["positions"][j], mesh["positions"][k])
            if best is None or distance < best[0]:
                best = (distance, weights, (i, j, k))
        _, (u, v, w), (i, j, k) = best
        a, b, c = mesh["uvs"][i], mesh["uvs"][j], mesh["uvs"][k]
        return [u * a[0] + v * b[0] + w * c[0], u * a[1] + v * b[1] + w * c[1]]

    def stroke(self, part, points, colour, size=3, step=0.02, opacity=100):
        """A brush line over the surface of `part` through 3D points. It is cut wherever the UVs jump
        (a seam), so a line may run over an edge of the mesh."""
        if self.paint_layer is None:
            self.paint_layer = self.s.run("layer.add.paint", {"name": "details"})["layer"]
        self.s.run("layer.select", {"layer": self.paint_layer, "target": "content"})
        self.s.run("tool.paint")
        self.s.run("tool.material", {"channel": "baseColor", "color": colour})
        self.s.run("tool.brush", {"size": size, "opacity": opacity})
        dense = []
        for a, b in zip(points, points[1:]):
            count = max(1, int(math.dist(a, b) / step))
            dense += [tuple(a[i] + (b[i] - a[i]) * n / count for i in range(3)) for n in range(count)]
        dense.append(tuple(points[-1]))
        run = []
        for uv in (self.uv(part, point) for point in dense):
            if run and math.dist(run[-1], uv) > 0.05:
                if len(run) > 1:
                    self.s.run("tool.strokeUv", {"points": run})
                run = []
            run.append(uv)
        if len(run) > 1:
            self.s.run("tool.strokeUv", {"points": run})

    def dot(self, part, point, colour, size=6):
        """A round dab on the surface of `part`."""
        uv = self.uv(part, point)
        self.stroke_uv([uv, [uv[0] + 0.0005, uv[1]]], colour, size)

    def stroke_uv(self, uvs, colour, size=3):
        if self.paint_layer is None:
            self.paint_layer = self.s.run("layer.add.paint", {"name": "details"})["layer"]
        self.s.run("layer.select", {"layer": self.paint_layer, "target": "content"})
        self.s.run("tool.paint")
        self.s.run("tool.material", {"channel": "baseColor", "color": colour})
        self.s.run("tool.brush", {"size": size})
        self.s.run("tool.strokeUv", {"points": uvs})

    def export(self):
        """Writes the atlas as a PNG into `out/` and returns its path."""
        folder = os.path.join(HERE, "out", f"{self.area}_{int(time.time())}")
        os.makedirs(folder, exist_ok=True)
        files = self.s.run("file.exportTextures", {"dir": folder, "preset": PRESET, "format": "png", "padding": "dilation", "dilation": 8})["files"]
        return files[0]

    def publish(self, size=1024, quality=84, sharp=False):
        """Exports and writes the WebP the room uses. Returns its path."""
        target = os.path.join(ART, f"atlas_{self.area}.webp")
        extra = ["-define", "webp:use-sharp-yuv=true"] if sharp else []
        subprocess.run([MAGICK, self.export(), "-alpha", "off", "-resize", f"{size}x{size}", "-quality", str(quality), *extra, target], check=True)
        return target

    def save(self):
        folder = os.path.join(HERE, "projects")
        os.makedirs(folder, exist_ok=True)
        self.s.run("file.saveAs", {"path": os.path.join(folder, f"atlas_{self.area}.tcraft")})
