"""Painting helpers for TextureCraft on the built-in plane (UV (0,0) is the top left of the image)."""
import math, os, subprocess, time
from craftctl import Session

HERE = os.path.dirname(os.path.abspath(__file__))
MAGICK = "/opt/homebrew/bin/magick"
PRESET = {"name": "Jelly base color", "maps": [{"bit_depth": 8, "format": "Png", "file": "$textureSet_basecolor",
          "channels": [[c, {"Channel": {"channel": "BaseColor", "component": i}}] for i, c in enumerate("RGB")]}]}


def densify(pts, step):
    out, n = [], len(pts)
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        k = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / step))
        out.extend((a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k))
    return out


class Canvas:
    """A plane project. `aspect` = width/height of the final picture; drawing coordinates are
    x in 0..aspect and y in 0..1 (y down), mapped onto the square UV space."""

    def __init__(self, name, resolution=2048, aspect=1.0):
        self.s = Session("tc")
        self.name = name
        self.aspect = aspect
        self.s.run("project.new", {"mesh": "plane", "resolution": resolution, "name": name})
        self.s.run("tool.brush", {"hardness": 100, "flow": 100, "opacity": 100, "spacing": 5,
                                  "jitterSize": 0, "jitterAngle": 0, "jitterFlow": 0, "jitterPosition": 0})
        self.layer = None

    def uv(self, p):
        return [p[0] / self.aspect, p[1]]

    def fill_layer(self, name, color):
        return self.s.run("layer.add.fill", {"name": name, "color": color, "roughness": 0.8, "metallic": 0.0})["layer"]

    def paint_layer(self, name):
        self.layer = self.s.run("layer.add.paint", {"name": name})["layer"]
        self.s.run("tool.paint")
        return self.layer

    def color(self, hex_):
        self.s.run("tool.material", {"channel": "baseColor", "color": hex_})
        # A fresh path sublayer per shape: committing into a full sublayer repaints all of it.
        if self.layer is not None:
            self.s.run("layer.select", {"layer": self.layer, "target": "content"})

    def poly(self, pts, hex_, step=0.006):
        """Filled closed shape through the points. The outline is densified: a long straight
        segment leaves a faint hairline beyond the shape in TextureCraft's path fill."""
        self.color(hex_)
        pts = densify(pts, step)
        self.commit({"uvPoints": [self.uv(p) for p in pts], "closed": True, "fill": True, "commit": True})

    def count(self):
        for l in self.s.run("layer.list"):
            if l["id"] == self.layer:
                return len(l.get("contentEffects", []))
        return 0

    def commit(self, params):
        """Commits a path. A big fill can outlast the control channel's timeout while the app
        finishes it: then wait until the app answers and check whether the path landed."""
        before = self.count() if self.layer is not None else None
        r = self.s.call("command.run", {"id": "tool.path", "params": params})
        if r.get("ok"):
            return
        if "timeout" not in str(r.get("error")) or before is None:
            raise RuntimeError(f"tool.path -> {r.get('error')}")
        for _ in range(60):
            if self.s.call("ping").get("ok"):
                break
            time.sleep(5)
        if self.count() > before:
            return
        self.s.run("tool.path", params)

    def line(self, pts, hex_, size):
        """A brush stroke along a smooth path through the points."""
        self.color(hex_)
        self.s.run("tool.brush", {"size": size})
        self.commit({"uvPoints": [self.uv(p) for p in pts], "closed": False, "fill": False, "commit": True})

    def stroke(self, pts, hex_, size):
        """A straight brush stroke through the points (no smoothing)."""
        self.line(pts, hex_, size)

    def ellipse(self, cx, cy, rx, ry, hex_, n=72, rot=0.0):
        pts = []
        for k in range(n):
            a = 2 * math.pi * k / n
            x, y = rx * math.cos(a), ry * math.sin(a)
            c, s = math.cos(rot), math.sin(rot)
            pts.append((cx + x * c - y * s, cy + x * s + y * c))
        self.poly(pts, hex_)

    def circle(self, cx, cy, r, hex_, n=96):
        self.ellipse(cx, cy, r, r, hex_, n)

    def export(self, out_name, final_size):
        outdir = os.path.join(HERE, "out", "tc", self.name)
        os.makedirs(outdir, exist_ok=True)
        files = self.s.run("file.exportTextures", {"dir": outdir, "preset": PRESET, "format": "png"})["files"]
        os.makedirs(os.path.join(HERE, "final"), exist_ok=True)
        dst = os.path.join(HERE, "final", f"{out_name}.png")
        w, h = final_size
        subprocess.run([MAGICK, files[0], "-alpha", "off", "-filter", "Lanczos", "-resize", f"{w}x{h}!", dst], check=True)
        return dst

    def save(self):
        path = os.path.join(HERE, "projects", f"{self.name}.tcraft")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        self.s.run("file.saveAs", {"path": path})
        return path
