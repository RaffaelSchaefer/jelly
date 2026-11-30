"""Paints atlas_lounge from scratch onto S/paint/lounge.glb in TextureCraft (port 7883).

Run tools/prep.py first (it writes paint/lounge.glb, lounge.json and frames.json from the current
lounge.py). Every feature is given in the local frame of its piece (numbers as in lounge.py) and
turned into the unscaled room frame with frames.json, so a rebuild with new UVs needs no edits here.
"""
import json
import math
import os
import sys
import time

from paintkit import Painter

HERE = os.path.dirname(os.path.abspath(__file__))
FRAMES = json.load(open(os.path.join(HERE, "paint", "frames.json")))

INK = "#1b1f4b"
CREAM = "#fff1d6"


def at(frame, x, y, z):
    m = FRAMES[frame]
    return tuple(m[i][0] * x + m[i][1] * y + m[i][2] * z + m[i][3] for i in range(3))


def log(*what):
    print(time.strftime("%X"), *what, flush=True)


class Lounge(Painter):
    def stroke(self, part, points, colour, size=3, step=0.01, opacity=100, jump=0.015):
        """As Painter.stroke, but it cuts the line at smaller UV jumps: neighbouring islands lie
        closer together than the kit's 0.05, and a line bridging them paints a hook."""
        self.details()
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
            if run and math.dist(run[-1], uv) > jump:
                if len(run) > 1:
                    self.s.run("tool.strokeUv", {"points": run})
                run = []
            run.append(uv)
        if len(run) > 1:
            self.s.run("tool.strokeUv", {"points": run})

    def layer(self, name):
        """Starts a new paint layer: TextureCraft slows down with many strokes in one."""
        self.paint_layer = self.s.run("layer.add.paint", {"name": name})["layer"]

    def details(self):
        if self.paint_layer is None:
            self.paint_layer = self.s.run("layer.add.paint", {"name": "details"})["layer"]
        self.s.run("layer.select", {"layer": self.paint_layer, "target": "content"})

    def shape(self, part, points, colour):
        """A filled outline on the surface (it must lie within one UV island)."""
        uvs = [self.uv(part, q) for q in points]
        self.details()
        self.s.run("tool.material", {"channel": "baseColor", "color": colour})
        self.s.run("tool.path", {"uvPoints": uvs, "closed": True, "fill": True, "commit": True})
        self.s.run("tool.path", {"clear": True})


# Brush size s paints a dab 1 % of the atlas wide (measured). DENSITY (atlas per room unit) comes
# from the mesh itself in main(), so widths below are in room units whatever the packing.
DENSITY = [0.1578]
CORAL = "#ff7f6e"


def size(width):
    return round(width * DENSITY[0] / 0.01, 2)


def density(p, part):
    """Atlas width per room unit on `part`: the root of UV area over surface area."""
    mesh = p.parts[part]
    pos, uvs, surface, flat = mesh["positions"], mesh["uvs"], 0.0, 0.0
    for i, j, k in mesh["triangles"]:
        u = [pos[j][n] - pos[i][n] for n in range(3)]
        v = [pos[k][n] - pos[i][n] for n in range(3)]
        surface += math.sqrt(sum(c * c for c in (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]))) / 2
        flat += abs((uvs[j][0] - uvs[i][0]) * (uvs[k][1] - uvs[i][1]) - (uvs[k][0] - uvs[i][0]) * (uvs[j][1] - uvs[i][1])) / 2
    return math.sqrt(flat / surface)


def dashes(points, dash, gap):
    """Cuts a polyline into dashes of `dash` length with `gap` between, as stitches."""
    out, current, run, on = [], [points[0]], 0.0, True
    for a, b in zip(points, points[1:]):
        length = math.dist(a, b)
        t = 0.0
        while t < length:
            left = (dash if on else gap) - run
            step = min(left, length - t)
            t += step
            run += step
            q = tuple(a[i] + (b[i] - a[i]) * t / length for i in range(3))
            if on:
                current.append(q)
            if run >= (dash if on else gap) - 1e-9:
                if on and len(current) > 1:
                    out.append(current)
                current, run, on = [q], 0.0, not on
    if on and len(current) > 1:
        out.append(current)
    return out


# --- plush jelly ---------------------------------------------------------------------------------

HEAD = (0.0, 0.72, 0.33, 0.30, 0.30)  # centre z and radii


def on_head(x, z, lift=0.015):
    """The front of the plush head at (x, z), a little in front of it."""
    _, cz, rx, ry, rz = HEAD
    inside = max(0.0, 1 - (x / rx) ** 2 - ((z - cz) / rz) ** 2)
    return at("lounge_plush", x, -ry * math.sqrt(inside) - lift, z)


def on_body(x, z, lift=0.012):
    """The front of the plush body (about an ellipsoid) at (x, z)."""
    inside = max(0.0, 1 - (x / 0.43) ** 2 - ((z - 0.3) / 0.31) ** 2)
    return at("lounge_plush", x, -0.35 * math.sqrt(inside) - lift, z)


def paint_plush(p):
    head = "blue__lounge_plush_head"
    smile = [on_head(x, 0.648 - 0.04 * (1 - (x / 0.075) ** 2)) for x in (-0.075 + 0.015 * i for i in range(11))]
    p.stroke(head, smile, INK, size=size(0.026), step=0.004)
    for sign in (-1, 1):
        # a short stroke rather than one dab, so a UV seam through the cheek cuts nothing off
        p.stroke(head, [on_head(sign * x, 0.655) for x in (0.165, 0.24)], "#ff8ccf", size=size(0.07), step=0.004)
    # a seam over the crown, ear to ear, as on a sewn toy
    _, cz, rx, ry, rz = HEAD
    crown = [at("lounge_plush", rx * math.cos(a) * 1.05, 0.02, cz + rz * math.sin(a) * 1.05) for a in (math.radians(20 + 3.5 * i) for i in range(41))]
    for stitch in dashes(crown, 0.03, 0.02):
        p.stroke(head, stitch, "#1a4ad0", size=size(0.012), step=0.004)
    for side, sign in (("l", -1), ("r", 1)):
        eye = f"ink__lounge_plush_eye_{side}"
        p.dot(eye, at("lounge_plush", sign * 0.12 - 0.012, -0.32, 0.795), "#ffffff", size=size(0.028))
        p.dot(eye, at("lounge_plush", sign * 0.12 + 0.01, -0.32, 0.735), "#ffffff", size=size(0.012))
    # a lighter tummy patch, sewn on with a ring of stitches
    p.dot("blue__lounge_plush_body", at("lounge_plush", 0, -0.4, 0.3), "#4f82ff", size=size(0.26))
    ring = [on_body(0.15 * math.cos(a), 0.3 + 0.15 * math.sin(a)) for a in (math.tau * i / 48 for i in range(49))]
    for stitch in dashes(ring, 0.022, 0.016):
        p.stroke("blue__lounge_plush_body", stitch, "#cfe0ff", size=size(0.01), step=0.004)


# --- controllers ---------------------------------------------------------------------------------

def paint_controller(p, mat, dark, light):
    frame = f"controller_{mat}"
    body = f"{mat}__controller_{mat}_body"
    top = lambda x, y: at(frame, x, y, 0.1)
    arm, half = 0.042, 0.013
    cross = [(arm, half), (half, half), (half, arm), (-half, arm), (-half, half), (-arm, half), (-arm, -half), (-half, -half), (-half, -arm), (half, -arm), (half, -half), (arm, -half)]
    p.shape(body, [top(-0.15 + x, 0.035 + y) for x, y in cross], dark)
    for (dx, dy), colour in (((0, 0.034), "#ffd24a"), ((0.034, 0), "#ff6fae"), ((-0.034, 0), "#3fb6ff"), ((0, -0.034), "#2fd8c0")):
        p.dot(body, top(0.15 + dx, 0.035 + dy), colour, size=size(0.028))
    p.dot(body, top(0, 0.072), light, size=size(0.026))
    # a light bar along the back edge
    p.stroke(body, [top(x, 0.115) for x in (-0.06, 0.06)], light, size=size(0.014), step=0.004)
    p.stroke(body, [top(-0.035, 0.025), top(-0.015, 0.025)], dark, size=size(0.014), step=0.004)
    p.stroke(body, [top(0.015, 0.025), top(0.035, 0.025)], dark, size=size(0.014), step=0.004)


# --- pillows -------------------------------------------------------------------------------------

PILLOW = {"half": (0.4, 0.39), "thick": 0.13, "pinch": 0.62, "tilt": -0.4, "z": 0.42}


def on_pillow(name, x, z, lift=0.02):
    """The front of a pillow at (x, z) of its own face (x right, z up), a little in front of it."""
    hx, hz = PILLOW["half"]
    rim = max(0.0, 1 - min(1.0, (x / hx) ** 2)) ** 1.5 * max(0.0, 1 - min(1.0, (z / hz) ** 2)) ** 1.5
    y = -PILLOW["thick"] * (1 - PILLOW["pinch"] + PILLOW["pinch"] * rim) - lift
    t = PILLOW["tilt"]
    return at(f"pillow_{name}_frame", x, y * math.cos(t) - z * math.sin(t), PILLOW["z"] + y * math.sin(t) + z * math.cos(t))


def star(cx, cz, outer, inner, points=5):
    return [(cx + (outer if i % 2 == 0 else inner) * math.sin(math.pi * i / points), cz + (outer if i % 2 == 0 else inner) * math.cos(math.pi * i / points)) for i in range(points * 2)]


def crescent(cx, cz, radius, bite, shift, steps=28):
    outer = [(radius * math.cos(a), radius * math.sin(a)) for a in (math.tau * i / steps for i in range(steps))]
    keep = [math.dist(q, shift) > bite for q in outer]
    start = next(i for i in range(steps) if keep[i] and not keep[i - 1])
    arc = [outer[(start + i) % steps] for i in range(steps) if keep[(start + i) % steps]]
    inner = [(shift[0] + bite * math.cos(a), shift[1] + bite * math.sin(a)) for a in (math.tau * i / steps for i in range(steps))]
    inside = [math.hypot(*q) < radius for q in inner]
    first = next(i for i in range(steps) if inside[i] and not inside[i - 1])
    hollow = [inner[(first + i) % steps] for i in range(steps) if inside[(first + i) % steps]]
    return [(cx + x, cz + z) for x, z in arc + list(reversed(hollow))]


def piping(p, name, part, colour):
    """A cord around the rim of the pillow face, just inside the silhouette."""
    hx, hz = PILLOW["half"]
    ring = []
    for i in range(49):
        a = math.tau * i / 48
        c, s = math.cos(a), math.sin(a)
        x = hx * 0.93 * math.copysign(abs(c) ** 0.55, c)
        z = hz * 0.93 * math.copysign(abs(s) ** 0.55, s)
        ring.append(on_pillow(name, x, z))
    p.stroke(part, ring, colour, size=size(0.028), step=0.006)
    # a row of stitches just inside it
    inner = []
    for i in range(97):
        a = math.tau * i / 96
        c, s = math.cos(a), math.sin(a)
        inner.append(on_pillow(name, hx * 0.8 * math.copysign(abs(c) ** 0.55, c), hz * 0.8 * math.copysign(abs(s) ** 0.55, s)))
    for stitch in dashes(inner, 0.03, 0.022):
        p.stroke(part, stitch, colour, size=size(0.011), step=0.004)


def paint_pillows(p):
    part = "peach__pillow_coral"
    p.shape(part, [on_pillow("coral", x, z) for x, z in star(0, 0.01, 0.2, 0.085)], CREAM)
    piping(p, "coral", part, CREAM)

    part = "rose__pillow_rose"
    for x, z in ((-0.2, 0.2), (0.2, 0.2), (0, 0), (-0.2, -0.2), (0.2, -0.2), (0, 0.27), (0, -0.27), (-0.27, 0), (0.27, 0)):
        p.dot(part, on_pillow("rose", x, z), "#ffd3ea", size=size(0.085))
    piping(p, "rose", part, "#ffd3ea")

    part = "lilac__pillow_lilac"
    p.shape(part, [on_pillow("lilac", x, z) for x, z in crescent(0.04, 0.0, 0.19, 0.16, (0.1, 0.07))], "#ffe08a")
    for x, z, r in ((-0.18, 0.17, 0.055), (-0.13, -0.17, 0.04)):
        twinkle = [(x + (r if i % 3 == 0 else r * 0.3) * math.cos(math.tau * i / 12 + math.pi / 2), z + (r if i % 3 == 0 else r * 0.3) * math.sin(math.tau * i / 12 + math.pi / 2)) for i in range(12)]
        p.shape(part, [on_pillow("lilac", a, b) for a, b in twinkle], "#ffe08a")
    piping(p, "lilac", part, "#d9c8ff")


# --- throw ---------------------------------------------------------------------------------------

def throw_section(row, d, end):
    """The point of one grid row at arc length `d` from its end (`hem` or `inner`), and the index of
    the segment it lies on."""
    points = row[::-1] if end == "hem" else row
    for i, (a, b) in enumerate(zip(points, points[1:])):
        length = math.dist(a, b)
        if d <= length or i == len(points) - 2:
            f = min(1.0, d / length)
            return [a[k] + (b[k] - a[k]) * f for k in range(3)], a, b
        d -= length


def throw_line(d, end, lift=0.03):
    """A line along the throw (front to rear) at distance `d` from its hem or its inner end, lifted
    off the middle surface along the outward normal."""
    grid = FRAMES["throw_grid"]
    out = []
    for r, row in enumerate(grid):
        mid, a, b = throw_section(row, d, end)
        before, _, _ = throw_section(grid[max(r - 1, 0)], d, end)
        after, _, _ = throw_section(grid[min(r + 1, len(grid) - 1)], d, end)
        along = [after[k] - before[k] for k in range(3)]
        across = [b[k] - a[k] for k in range(3)]
        n = [along[1] * across[2] - along[2] * across[1], along[2] * across[0] - along[0] * across[2], along[0] * across[1] - along[1] * across[0]]
        length = math.sqrt(sum(v * v for v in n)) or 1.0
        # outward: away from the arm's axis (x 3.12, z 0.82 in the couch frame)
        if n[0] * (mid[0] - 3.12) + n[2] * (mid[2] - 0.82) < 0:
            length = -length
        out.append(at("couch", *[mid[k] + n[k] / length * lift for k in range(3)]))
    return out


# A woven border, from the edge inward: distance, width, colour.
BORDER = ((0.03, 0.025, CREAM), (0.062, 0.01, CORAL), (0.1, 0.04, CORAL), (0.138, 0.01, CORAL), (0.17, 0.025, CREAM), (0.205, 0.008, CREAM))


def paint_throw(p):
    """A woven border at both ends of the throw: on the hanging hem and on the end over the inner
    side, so the map's camera sees one border on top and one on the drop."""
    part = "leaf__throw"
    for end in ("hem", "inner"):
        for d, width, colour in BORDER:
            p.stroke(part, throw_line(d, end), colour, size=size(width), step=0.008)


# --- window, rod, ties, feet ---------------------------------------------------------------------

def paint_window(p):
    w, h, f = 2.3, 1.7, 0.13
    edge = "#e2c9a8"
    # the front edge of the sill, a fine line
    p.stroke("trim__window_sill", [at("window", x, -0.36, -h / 2 - f - 0.04 + 0.05) for x in (-w / 2 - 0.22, w / 2 + 0.22)], edge, size=size(0.012), step=0.01)
    # a soft line where the frame meets the glass, on the front face of each piece
    p.stroke("trim__window_frame_l", [at("window", -w / 2 - 0.005, -0.2, z) for z in (-h / 2, h / 2)], edge, size=size(0.02), step=0.01)
    p.stroke("trim__window_frame_r", [at("window", w / 2 + 0.005, -0.2, z) for z in (-h / 2, h / 2)], edge, size=size(0.02), step=0.01)
    p.stroke("trim__window_frame_t", [at("window", x, -0.2, h / 2 + 0.005) for x in (-w / 2, w / 2)], edge, size=size(0.02), step=0.01)
    p.stroke("trim__window_frame_b", [at("window", x, -0.2, -h / 2 - 0.005) for x in (-w / 2, w / 2)], edge, size=size(0.02), step=0.01)
    # the rod: a lighter grain line along its top
    rod = h / 2 + 0.32
    p.stroke("wood_dark__curtain_rod", [at("window", x, -0.28, rod + 0.1) for x in (-w / 2 - 0.6, w / 2 + 0.6)], "#b07a45", size=size(0.012), step=0.01)
    p.stroke("wood_dark__curtain_rod", [at("window", x, -0.38, rod + 0.03) for x in (-w / 2 - 0.6, w / 2 + 0.6)], "#9c6a3a", size=size(0.008), step=0.01)
    # the tie-backs: a cord of beads
    z = rod - 0.06 - 0.62 * 2.2
    outer = w / 2 + 0.6
    for side, sign in (("l", -1), ("r", 1)):
        for k in range(1, 24):
            a = math.pi * k / 24
            q = at("window", sign * (outer - 0.24 + 0.28 * math.cos(a)), -0.3 - 0.17 * math.sin(a) - 0.06, z + 0.03 * math.sin(a))
            p.dot(f"gold__curtain_tie_{side}", q, ("#c98a0c", "#ffe27a")[k % 2], size=size(0.026))


def main():
    p = Lounge("lounge", port=7883, resolution=2048)
    DENSITY[0] = density(p, "leaf__throw")
    log("opened, atlas per unit", round(DENSITY[0], 4))
    p.fill("throw teal", "#2fb8a6", ["leaf__throw"])
    p.fill("pillow coral", "#ff8a5c", ["peach__pillow_coral"])
    p.fill("pillow rose", "#ec6aa8", ["rose__pillow_rose"])
    p.fill("pillow lilac", "#8a55e6", ["lilac__pillow_lilac"])
    p.fill("plush blue", "#2d63f0", p.named("blue__lounge_plush"))
    p.fill("white grips", "#e7e1f7", ["white__controller_white_grip_l", "white__controller_white_grip_r"])
    p.fill("ink grips", "#262b62", ["ink__controller_ink_grip_l", "ink__controller_ink_grip_r"])
    p.fill("frame cream", "#fff0da", p.named("trim__"))
    p.fill("feet", "#7a4a26", p.named("wood_dark__couch_foot"))
    log("fills")
    p.layer("plush")
    paint_plush(p)
    log("plush")
    p.layer("controllers")
    paint_controller(p, "white", "#2a2f5e", "#8a55e6")
    paint_controller(p, "ink", "#d8d0ff", "#2fd8c0")
    log("controllers")
    p.layer("pillows")
    paint_pillows(p)
    log("pillows")
    p.layer("throw")
    paint_throw(p)
    log("throw")
    p.layer("window")
    paint_window(p)
    log("window")
    p.shade(0.3, resolution=2048)
    log("shade")
    print(p.publish(size=2048, quality=82))
    p.save()
    log("saved")


if __name__ == "__main__":
    main()
