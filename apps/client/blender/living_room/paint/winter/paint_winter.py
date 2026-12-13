"""Paints atlas_winter.webp onto the winter decorations (winter.py) from scratch on every run.

    python3 paint_winter.py      (TextureCraft on port 7881, paint/winter.glb and paint/winter_guides.json
                                  from `build_living_room.py -- --paint living_room/paint/winter/paint`)

Places are 3D points in the unscaled room frame, from the guides the build writes (`GUIDES` in
winter.py). A point is looked up on the nearest surface of a part, or only on its triangles that face
a given way, so a print stays on its face; a line is cut where the UVs jump. Nothing here knows a UV
number. Widths are in room units: one brush size covers `UNIT` on the model at this atlas's texel
density (measured: size 10 paints about 200 px of 2048, the packing gives about 292 px per unit).
"""
import json
import math
import os
import random
import time

from paintkit import Painter, closest_on_triangle

HERE = os.path.dirname(os.path.abspath(__file__))
G = json.load(open(os.path.join(HERE, "paint", "winter_guides.json")))
UNIT = 0.07
TRUNK = "tree_body.004"  # the tiers are tree_body to tree_body.003
DENSITY = 292 / 2048  # UV per room unit, from the packing
CAMERA = (0.0, -19.5, 20.5)
LIGHT = (-0.35, -0.55, 0.75)

COL = {
    "pine": "#1f8f55", "pine_deep": "#11603a", "pine_dark": "#157045", "pine_light": "#45c07a", "pine_tip": "#a8e681",
    "bark": "#7a4a26", "bark_dark": "#4f2e17",
    "berry": "#e0393e", "berry_dark": "#a8222f", "berry_light": "#ff7a7a",
    "white": "#fdfbff", "fur": "#e6e0f5", "fur_shadow": "#dcd4ee",
    "gold": "#f4c430", "gold_dark": "#c58f16", "gold_light": "#ffe68a",
    "rose": "#ef5fa0", "rose_dark": "#b83a76", "blue": "#2f6cf0", "blue_dark": "#1c46b0", "green": "#35b35a",
    "green_light": "#7fdc8c", "lilac": "#8f55e8", "peach": "#f2844f", "mint": "#3fd9b8",
    "cocoa": "#6e3b22", "cocoa_light": "#9a5a34", "mug": "#e8619f", "toast": "#e9c9a3",
}


def unit(v):
    length = math.sqrt(sum(x * x for x in v)) or 1.0
    return tuple(x / length for x in v)


def add(a, b, k=1.0):
    return tuple(a[i] + b[i] * k for i in range(3))


class Winter(Painter):
    def __init__(self):
        super().__init__("winter", port=7881, resolution=2048)
        self.normals, self.grids, self.state = {}, {}, {}

    def part(self, name):
        found = [p for p in self.colours if p.split("__", 1)[1] == name]
        assert len(found) == 1, (name, found)
        return found[0]

    def tri_normals(self, part):
        if part not in self.normals:
            mesh, out = self.parts[part], []
            for i, j, k in mesh["triangles"]:
                a, b, c = (mesh["positions"][q] for q in (i, j, k))
                u = [b[t] - a[t] for t in range(3)]
                v = [c[t] - a[t] for t in range(3)]
                out.append(unit((u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])))
            self.normals[part] = out
        return self.normals[part]

    def grid(self, part):
        """Triangles by cells of 0.12 units, so a lookup only tries the ones nearby."""
        if part not in self.grids:
            mesh, cells = self.parts[part], {}
            for index, tri in enumerate(mesh["triangles"]):
                pts = [mesh["positions"][q] for q in tri]
                low = [math.floor(min(p[i] for p in pts) / 0.12) for i in range(3)]
                high = [math.floor(max(p[i] for p in pts) / 0.12) for i in range(3)]
                for x in range(low[0], high[0] + 1):
                    for y in range(low[1], high[1] + 1):
                        for z in range(low[2], high[2] + 1):
                            cells.setdefault((x, y, z), []).append(index)
            self.grids[part] = cells
        return self.grids[part]

    def lookup(self, part, point, normal=None, limit=0.5):
        """UV of the surface point of `part` nearest to `point`, among triangles facing `normal`."""
        mesh, cells = self.parts[part], self.grid(part)
        cell = [math.floor(point[i] / 0.12) for i in range(3)]
        near = {t for dx in (-1, 0, 1) for dy in (-1, 0, 1) for dz in (-1, 0, 1) for t in cells.get((cell[0] + dx, cell[1] + dy, cell[2] + dz), ())}
        normals = self.tri_normals(part)
        for pool in (near, range(len(mesh["triangles"]))):
            best = None
            for index in pool:
                if normal and sum(normals[index][t] * normal[t] for t in range(3)) < limit:
                    continue
                i, j, k = mesh["triangles"][index]
                weights, distance = closest_on_triangle(point, mesh["positions"][i], mesh["positions"][j], mesh["positions"][k])
                if best is None or distance < best[0]:
                    best = (distance, weights, (i, j, k))
            # Any triangle nearer than a cell touches a neighbouring cell, so then the search is exact.
            if best and best[0] <= 0.12 ** 2:
                break
        assert best, f"no face of {part} looks along {normal}"
        _, (u, v, w), (i, j, k) = best
        a, b, c = mesh["uvs"][i], mesh["uvs"][j], mesh["uvs"][k]
        return [u * a[0] + v * b[0] + w * c[0], u * a[1] + v * b[1] + w * c[1]]

    def layer(self, name):
        self.paint_layer = self.s.run("layer.add.paint", {"name": name})["layer"]
        self.state = {}

    def tool(self, kind, colour, units=None):
        if self.state.get("layer") != self.paint_layer:
            self.s.run("layer.select", {"layer": self.paint_layer, "target": "content"})
            self.state = {"layer": self.paint_layer}
        if self.state.get("tool") != kind:
            if kind == "paint":
                self.s.run("tool.paint")
            self.state["tool"] = kind
        if self.state.get("colour") != colour:
            self.s.run("tool.material", {"channel": "baseColor", "color": colour})
            self.state["colour"] = colour
        if units is not None and self.state.get("size") != units:
            self.s.run("tool.brush", {"size": units / UNIT, "opacity": 100, "hardness": 100})
            self.state["size"] = units

    def line(self, name, points, colour, units, normal=None, limit=0.5, step=0.012):
        part = self.part(name)
        dense = []
        for a, b in zip(points, points[1:]):
            count = max(1, int(math.dist(a, b) / step))
            dense += [tuple(a[i] + (b[i] - a[i]) * n / count for i in range(3)) for n in range(count)]
        dense.append(tuple(points[-1]))
        runs, run = [], []
        for uv in (self.lookup(part, q, normal, limit) for q in dense):
            if run and math.dist(run[-1], uv) > 0.015:
                runs.append(run)
                run = []
            run.append(uv)
        runs.append(run)
        for run in runs:
            if len(run) == 1:
                run = [run[0], [run[0][0] + 0.0002, run[0][1]]]
            self.tool("paint", colour, units)
            self.s.run("tool.strokeUv", {"points": run})

    def dot(self, name, point, colour, units, normal=None, limit=0.5):
        uv = self.lookup(self.part(name), point, normal, limit)
        self.tool("paint", colour, units)
        self.s.run("tool.strokeUv", {"points": [uv, [uv[0] + 0.0002, uv[1]]]})

    def shape(self, name, points, colour, normal, limit=0.6):
        """A filled polygon through 3D points on the faces of `name` that look along `normal`."""
        uvs = [self.lookup(self.part(name), q, normal, limit) for q in points]
        # A corner that lands on another island would stretch the polygon across the atlas: skip it.
        for a, b, qa, qb in zip(uvs, uvs[1:] + uvs[:1], points, points[1:] + points[:1]):
            if math.dist(a, b) > 2.5 * DENSITY * math.dist(qa, qb) + 0.004:
                print(f"skipped a shape on {name}: it crosses a seam")
                return
        self.tool("path", colour)
        self.s.run("tool.path", {"uvPoints": uvs, "closed": True, "fill": True, "commit": True})
        # The path lands on a path sublayer, which then stays selected: the next stroke selects anew.
        self.state = {}


T0 = time.time()
p = Winter()
print(f"open {time.time() - T0:.0f}s")
random.seed(7)


def toward_camera(point):
    return unit(tuple(CAMERA[i] - point[i] for i in range(3)))


def shine(point):
    """Where a highlight sits on a round thing at `point`: between the light and the camera."""
    return unit(add(unit(LIGHT), toward_camera(point)))


# ---------------------------------------------------------------- recolours on whole parts

p.fill("pine", COL["pine"], p.named("pine__"))
p.fill("berry", COL["berry"], p.named("berry__"))
p.fill("white", COL["white"], p.named("white__"))
p.fill("mug", COL["mug"], [p.part("cocoa"), p.part("cocoa.001")])
p.fill("trunk", COL["bark"], [p.part(TRUNK)])

print(f"fills {time.time() - T0:.0f}s")


# ---------------------------------------------------------------- tree

TREE = G["tree"]
TX, TY = TREE["at"]


def tier_point(k, share, angle, out=0.0, lobed=True):
    """A point on the outside of tier `k` at `share` of its height and `angle` around the trunk."""
    bottom, radius, top, lobes = TREE["tiers"][k]
    profile, lobe = TREE["profile"], TREE["lobe"]
    for a in range(2, len(profile) - 1):
        (r0, h0), (r1, h1) = profile[a], profile[a + 1]
        if h0 <= share <= h1:
            t = (share - h0) / (h1 - h0)
            wave = math.cos(lobes * (angle - TREE["phase"])) if lobed else 0.0
            grow = 1 + (lobe[a] + (lobe[a + 1] - lobe[a]) * t) * wave
            r = (r0 + (r1 - r0) * t) * radius * grow + out
            return (TX + r * math.cos(angle), TY + r * math.sin(angle) * TREE["squeeze"], bottom + share * (top - bottom))
    raise ValueError(share)


def tier_name(k):
    return "tree_body" + (f".{k:03d}" if k else "")


SPAN = math.radians(118)

# Shade first, needles over it: the underside of every tier, and a band on each tier below the hem of
# the next one, where that overhangs it.
p.layer("tree shade")
for k, (bottom, radius, top, lobes) in enumerate(TREE["tiers"]):
    ring = []
    for i in range(49):
        a = TREE["phase"] + math.tau * i / 48
        r = radius * 0.72
        ring.append((TX + r * math.cos(a), TY + r * math.sin(a) * TREE["squeeze"], bottom + 0.04 * (top - bottom)))
    p.line(tier_name(k), ring, COL["pine_deep"], 0.16 * radius, normal=(0, 0, -1), limit=0.3)
    if k < 3:
        hem = (TREE["tiers"][k + 1][0] - bottom) / (top - bottom)
        for share in (hem - 0.04, hem - 0.1, hem - 0.16):
            band = [tier_point(k, share, TREE["phase"] - SPAN + 2 * SPAN * i / 40, out=0.02, lobed=False) for i in range(41)]
            p.line(tier_name(k), band, COL["pine_dark"] if share < hem - 0.12 else COL["pine_deep"], 0.06)

p.layer("tree needles")
for k, (bottom, radius, top, lobes) in enumerate(TREE["tiers"]):
    name = tier_name(k)
    covered = (TREE["tiers"][k + 1][0] - bottom) / (top - bottom) + 0.08 if k < 3 else 0.9
    shares = [s for s in (0.1, 0.2, 0.3, 0.41, 0.52, 0.63, 0.74, 0.85) if s < covered]
    for row, share in enumerate(shares):
        r = radius * 0.85
        step = 0.075 / r
        for colour, units, lift, shift in ((COL["pine_dark"], 0.02, 0.0, 0.0), (COL["pine_light"], 0.013, 0.035, 0.5)):
            pts = []
            angle = TREE["phase"] - SPAN + (row % 2) * step * 0.5 + shift * step
            while angle < TREE["phase"] + SPAN:
                pts.append(tier_point(k, min(0.95, share + 0.075 + lift), angle, out=0.02))
                pts.append(tier_point(k, share + lift, angle + step * 0.5, out=0.02))
                angle += step
            p.line(name, pts, colour, units, step=0.02)
    # Light tips on every lobe of the hem.
    gap = math.tau / lobes
    j = math.ceil((-SPAN) / gap)
    while j * gap <= SPAN:
        angle = TREE["phase"] + j * gap
        tip = tier_point(k, 0.05, angle, out=0.02)
        for spread in (-0.35, 0.0, 0.35):
            a2 = angle + spread * gap * 0.5
            p.line(name, [tier_point(k, 0.16, a2, out=0.02), tier_point(k, 0.06, a2, out=0.025)], COL["pine_tip"], 0.014)
        j += 1
    print(f"tier {k} {time.time() - T0:.0f}s")

p.layer("trunk")
for a in (-0.9, -0.3, 0.3, 0.9):
    angle = TREE["phase"] + a
    p.line(TRUNK, [(TX + 0.13 * math.cos(angle), TY + 0.13 * math.sin(angle), 0.08), (TX + 0.11 * math.cos(angle + 0.1), TY + 0.11 * math.sin(angle + 0.1), 0.4)], COL["bark_dark"], 0.012)


# ---------------------------------------------------------------- baubles

p.layer("baubles")
DARK = {"rose": COL["rose_dark"], "gold": COL["gold_dark"], "blue": COL["blue_dark"], "lilac": "#5a2db0", "peach": "#c24f2a"}
for bauble in G["baubles"]:
    c, r, colour = bauble["centre"], bauble["radius"], bauble["colour"]
    name = f"winter_baubles_{colour}"
    glint = shine(c)
    away = tuple(-x for x in glint)
    p.dot(name, add(c, away, r * 1.05), DARK[colour], r * 1.1)
    p.dot(name, add(c, glint, r * 1.05), COL["white"], r * 0.42)
    side = unit(add(glint, (0.5, 0, -0.5)))
    p.dot(name, add(c, side, r * 1.05), "#ffffff", r * 0.16)
    p.dot(name, add(c, (0, 0, 1), r * 1.05), COL["gold"], r * 0.5)
print(f"baubles {time.time() - T0:.0f}s")


# ---------------------------------------------------------------- skirt

p.layer("skirt")
SK = G["skirt"]


def skirt_point(share, angle, z=0.06):
    r = SK["radius"] * share * (1 + 0.05 * min(1.0, share) * math.cos(12 * angle))
    return (SK["at"][0] + r * math.cos(angle), SK["at"][1] + r * math.sin(angle) * SK["squeeze"], z)


ring = [skirt_point(0.86, TREE["phase"] + math.tau * i / 96) for i in range(97)]
p.line("tree_skirt", ring, COL["white"], 0.045, normal=(0, 0, 1), limit=0.3)
for i in range(48):
    a = TREE["phase"] + math.tau * i / 48
    p.line("tree_skirt", [skirt_point(0.74, a), skirt_point(0.74, a + 0.05)], COL["gold"], 0.014, normal=(0, 0, 1), limit=0.3)
for i in range(14):
    a = TREE["phase"] + math.radians(-130 + 260 * i / 13)
    centre = skirt_point(0.95, a)
    p.dot("tree_skirt", centre, COL["white"], 0.03, normal=(0, 0, 1), limit=0.2)


# ---------------------------------------------------------------- gifts

def gift_frame(g):
    (x, y), turn = g["at"], g["turn"]
    c, s = math.cos(turn), math.sin(turn)
    return lambda lx, ly, lz: (x + c * lx - s * ly, y + s * lx + c * ly, lz)


def gift_axis(g, lx, ly, lz=0.0):
    c, s = math.cos(g["turn"]), math.sin(g["turn"])
    return unit((c * lx - s * ly, s * lx + c * ly, lz))


def star(name, place, colour, normal, size=0.04):
    """A five-pointed star as strokes from its middle, through `place(a, b)` on a face: a filled
    polygon would cross the seams the rounded edges of a box cut into it."""
    for i in range(5):
        turn = math.pi / 2 + math.tau * i / 5
        p.line(name, [place(0, 0), place(size * math.cos(turn), size * math.sin(turn))], colour, 0.017, normal, 0.7, step=0.006)
    p.dot(name, place(0, 0), colour, 0.032, normal, 0.7)


PAPER = {
    "gift_0": ("dots", COL["white"]), "gift_1": ("stars", COL["white"]),
    "gift_2": ("stripes", COL["berry"]), "gift_3": ("bands", COL["green_light"]),
}


def clip(a0, a1, half):
    """The part of a slanted stripe from (a0, 0) to (a1, 1) that stays within -half..half, as two
    (a, share) ends, or None."""
    t0, t1 = 0.0, 1.0
    for edge in (-half, half):
        if a1 != a0:
            t = (edge - a0) / (a1 - a0)
            inside_low = (a0 - edge) * (1 if edge > 0 else -1) < 0
            if inside_low:
                t1 = min(t1, t) if 0 <= t <= 1 else t1
            else:
                t0 = max(t0, t) if 0 <= t <= 1 else t0
    if t1 - t0 < 0.15 or abs(a0 + (a1 - a0) * t0) > half * 1.001 or abs(a0 + (a1 - a0) * t1) > half * 1.001:
        return None
    return (a0 + (a1 - a0) * t0, t0), (a0 + (a1 - a0) * t1, t1)
RIBBON = {"gold": COL["gold"], "white": COL["white"], "berry": COL["berry"]}

for g in G["gifts"]:
    p.layer(g["name"])
    at = gift_frame(g)
    w, d, h = g["size"]
    lid = g["lid"]
    top = h + lid - 0.012
    kind, ink = PAPER[g["name"]]
    ribbon = RIBBON[g["ribbon"]]
    box, cover = g["name"], g["name"] + ".001"
    # Faces: (local normal, how to place (a, b) on it, its half extents (a, b), bottom, top)
    faces = [
        ((0, -1, 0), lambda a, b, z=0: at(a, -d / 2 - 0.02, b), w / 2, h),
        ((1, 0, 0), lambda a, b, z=0: at(w / 2 + 0.02, a, b), d / 2, h),
        ((-1, 0, 0), lambda a, b, z=0: at(-w / 2 - 0.02, -a, b), d / 2, h),
    ]
    for local, place, half, height in faces:
        normal = gift_axis(g, *local)
        if normal[1] > 0.6:
            continue
        if kind == "dots":
            for row, b in enumerate([height * f for f in (0.2, 0.45, 0.7, 0.92)]):
                for a in [half * f for f in (-0.7, -0.3, 0.3, 0.7)]:
                    p.dot(box, place(a + (0.08 * half if row % 2 else 0), b), ink, 0.045, normal, 0.7)
        elif kind == "stars":
            for a, b in ((-0.55, 0.3), (0.45, 0.55), (-0.25, 0.8), (0.6, 0.15)):
                star(box, lambda sa, sb, a=a, b=b, place=place: place(a * half + sa, b * height + sb), ink, normal)
        elif kind == "stripes":
            for f in range(-8, 9):
                ends = clip(f * 0.075 - 0.1, f * 0.075 + 0.1, half * 0.97)
                if ends:
                    (a0, t0), (a1, t1) = ends
                    p.line(box, [place(a0, t0 * height), place(a1, t1 * height)], ink, 0.03, normal, 0.7)
        else:
            for b in (0.18, 0.42, 0.66, 0.9):
                p.line(box, [place(-half * 0.97, b * height), place(half * 0.97, b * height)], ink, 0.035, normal, 0.7)
        # The ribbon down the middle of the face, over the side of the lid too.
        p.line(box, [place(0, 0.0), place(0, height)], ribbon, 0.06, normal, 0.7)
        p.line(cover, [place(0, h - 0.005), place(0, h + lid - 0.01)], ribbon, 0.06, normal, 0.5)
    up = (0, 0, 1)
    lift = top + 0.03
    if kind == "dots":
        for a, b in ((-0.6, -0.55), (0.55, -0.6), (-0.6, 0.55), (0.6, 0.5)):
            p.dot(cover, at(a * w / 2, b * d / 2, lift), ink, 0.045, up, 0.7)
    elif kind == "stars":
        for a, b in ((-0.6, -0.5), (0.6, 0.45)):
            star(cover, lambda sa, sb, a=a, b=b: at(a * w / 2 + sa, b * d / 2 + sb, lift), ink, up)
    elif kind == "stripes":
        for f in range(-8, 9):
            ends = clip(f * 0.075 - 0.06, f * 0.075 + 0.06, w / 2 * 0.97)
            if ends:
                (a0, t0), (a1, t1) = ends
                p.line(cover, [at(a0, d * (t0 - 0.5), lift), at(a1, d * (t1 - 0.5), lift)], ink, 0.03, up, 0.7)
    else:
        for b in (-0.3, 0.3):
            p.line(cover, [at(-w / 2, b * d, lift), at(w / 2, b * d, lift)], ink, 0.035, up, 0.7)
    p.line(cover, [at(-w / 2 - 0.02, 0, lift), at(w / 2 + 0.02, 0, lift)], ribbon, 0.06, up, 0.7)
    p.line(cover, [at(0, -d / 2 - 0.02, lift), at(0, d / 2 + 0.02, lift)], ribbon, 0.06, up, 0.7)
    print(f"{g['name']} {time.time() - T0:.0f}s")


# ---------------------------------------------------------------- bows

p.layer("bows")
for b in G["bows"]:
    size, turn = b["size"], b["turn"]
    c, s = math.cos(turn), math.sin(turn)
    colour = {"wreath.001": "berry", "winter_garland_bows": "berry"}.get(b["part"]) or next(g["ribbon"] for g in G["gifts"] if g["name"] + ".002" == b["part"])
    dark = {"berry": COL["berry_dark"], "gold": COL["gold_dark"], "white": COL["fur_shadow"]}[colour]
    front = (s, -c, 0)
    for sign in (-1, 1):
        loop = add(b["at"], (c * sign * 0.55 * size, s * sign * 0.55 * size, 0.12 * size))
        p.dot(b["part"], add(loop, front, 0.25 * size), dark, 0.32 * size, front, 0.2)
        p.dot(b["part"], add(add(loop, (0, 0, 0.3 * size)), front, 0.15 * size), COL["white"] if colour != "white" else "#ffffff", 0.1 * size, None)
    p.dot(b["part"], add(b["at"], front, 0.25 * size), dark, 0.08 * size, front, 0.2)
print(f"bows {time.time() - T0:.0f}s")


# ---------------------------------------------------------------- garland

p.layer("garland")
GP = G["garland"]["points"]
RAD = G["garland"]["radius"]
for i in range(len(GP) - 1):
    a, b = GP[i], GP[i + 1]
    for t in (0.0, 0.5):
        q = tuple(a[n] + (b[n] - a[n]) * t for n in range(3))
        for colour, units, dz in ((COL["pine_dark"], 0.016, 0.0), (COL["pine_light"], 0.012, 0.03)):
            p.line("pine_garland", [add(q, (-0.035, -RAD - 0.01, RAD * 0.6 + dz)), add(q, (0.0, -RAD - 0.01, -RAD * 0.1 + dz)), add(q, (0.035, -RAD - 0.01, RAD * 0.6 + dz))], colour, units, step=0.02)
for i in range(3, len(GP) - 2, 5):
    q = GP[i]
    for dx, dz in ((0, 0), (0.025, 0.02), (-0.022, 0.024)):
        p.dot("pine_garland", add(q, (dx, -RAD - 0.03, dz)), COL["berry"], 0.03)
print(f"garland {time.time() - T0:.0f}s")


# ---------------------------------------------------------------- wreath

p.layer("wreath")
WX, WY, WZ = G["wreath"]["at"]
WR, WT = G["wreath"]["radius"], G["wreath"]["tube"]
front = (0, -1, 0)
for i in range(40):
    a = math.tau * i / 40
    out = (math.cos(a), 0, math.sin(a))
    for colour, units, r0, r1, twist in ((COL["pine_dark"], 0.018, WR - WT * 0.9, WR + WT * 0.1, 0.2), (COL["pine_light"], 0.013, WR - WT * 0.2, WR + WT * 0.95, -0.25)):
        a1 = a + twist * 0.15
        p.line("wreath", [(WX + r0 * math.cos(a), WY - 0.2, WZ + r0 * math.sin(a)), (WX + r1 * math.cos(a1), WY - 0.2, WZ + r1 * math.sin(a1))], colour, units, front, 0.2)
for i in range(9):
    a = math.tau * i / 9 + 0.3
    if math.sin(a) < -0.8:
        continue
    centre = (WX + WR * math.cos(a), WY - 0.2, WZ + WR * math.sin(a))
    for dx, dz in ((0, 0), (0.028, 0.02), (-0.026, 0.024)):
        p.dot("wreath", add(centre, (dx, 0, dz)), COL["berry"], 0.034, front, 0.2)
        p.dot("wreath", add(centre, (dx - 0.006, 0, dz + 0.007)), COL["berry_light"], 0.01, front, 0.2)
print(f"wreath {time.time() - T0:.0f}s")


# ---------------------------------------------------------------- stockings

TRIM = {"rose": COL["white"], "green": COL["berry"], "gold": COL["berry"]}
KNIT = {"rose": COL["rose_dark"], "green": "#1f8a45", "gold": COL["gold_dark"]}
for st in G["stockings"]:
    p.layer(st["name"])
    name, toe, (x, y, z) = st["name"], st["toe"], st["top"]
    trim, knit = TRIM[st["colour"]], KNIT[st["colour"]]
    front = (0, -1, 0)
    probe = y - 0.2

    def on(dx, dz):
        return (x + toe * dx, probe, z + dz)

    # Knit: rows of small V stitches over the leg below the cuff (it reaches down to z - 0.145).
    for row in range(10):
        dz = -0.17 - row * 0.042
        pts = []
        for col in range(-3, 4):
            pts += [on(col * 0.032 - 0.016, dz + 0.012), on(col * 0.032, dz - 0.012)]
        p.line(name, pts, knit, 0.009, front, 0.2, step=0.008)
    for dz in (-0.25, -0.33):
        p.line(name, [on(-0.11, dz), on(0.11, dz)], trim, 0.035, front, 0.2)
    # Heel (back of the bend) and toe (the round end) in the trim colour.
    p.shape(name, [on(-0.1, -0.52), on(0.03, -0.6), on(0.02, -0.7), on(-0.1, -0.66)], trim, front, 0.2)
    p.shape(name, [on(0.165, -0.51), on(0.3, -0.5), on(0.3, -0.62), on(0.165, -0.64)], trim, front, 0.2)
    cuff = name + ".001"
    for i in range(90):
        a, b = random.uniform(-0.13, 0.13), random.uniform(-0.14, 0.0)
        turn = random.uniform(0, math.tau)
        start = (x + a, probe, z + b)
        p.line(cuff, [start, (start[0] + 0.028 * math.cos(turn), probe, start[2] + 0.028 * math.sin(turn))], random.choice((COL["fur"], COL["fur_shadow"], "#ffffff")), 0.011, front, 0.0)
    print(f"{name} {time.time() - T0:.0f}s")


# ---------------------------------------------------------------- Santa hat

p.layer("hat")
H = G["hat"]["matrix"]


def hat_point(lx, ly, lz):
    return tuple(H[r][0] * lx + H[r][1] * ly + H[r][2] * lz + H[r][3] for r in range(3))


def hat_dir(lx, ly, lz):
    return unit(tuple(H[r][0] * lx + H[r][1] * ly + H[r][2] * lz for r in range(3)))


def flop(x, y, z, length=G["hat"]["length"]):
    t = max(0.0, z / length)
    return (x + 0.3 * t ** 2, y, z - 0.13 * t ** 3)


for i in range(320):
    t = random.uniform(0.08, 0.9)
    a = random.uniform(0, math.tau)
    r = 0.2 * (1 - t) + 0.02
    q = hat_point(*flop(r * math.cos(a) * 1.15, r * math.sin(a) * 1.15, t * 0.5))
    p.dot("plush_santa", q, random.choice(("#c92f37", "#ec5258")), 0.007)
seam = [hat_point(*flop(0, 0.23 * (1 - t) + 0.02, t * 0.5)) for t in (0.05, 0.25, 0.45, 0.65, 0.85)]
p.line("plush_santa", seam, COL["berry_dark"], 0.012)
B, F = G["hat"]["brim"], G["hat"]["fur"]
for i in range(260):
    a = random.uniform(0, math.tau)
    b = random.uniform(-1.2, 1.6)
    r = B + F * 1.25 * math.cos(b)
    start = hat_point(r * math.cos(a) * 1.1, r * math.sin(a), F * 1.25 * math.sin(b))
    swirl = random.uniform(0, math.tau)
    end = add(start, (0.025 * math.cos(swirl), 0.025 * math.sin(swirl), 0.02 * math.sin(swirl * 2)))
    p.line("plush_santa.001", [start, end], random.choice((COL["fur"], COL["fur"], COL["fur_shadow"], "#ffffff")), 0.01)
top = flop(0, 0, G["hat"]["length"])
pom = hat_point(top[0] + 0.035, top[1], top[2] - 0.03)
for i in range(60):
    d = unit((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1)))
    start = add(pom, d, 0.09)
    end = add(start, unit((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1))), 0.025)
    p.line("plush_santa.002", [start, end], random.choice((COL["fur"], COL["fur_shadow"], "#ffffff")), 0.009)
print(f"hat {time.time() - T0:.0f}s")


# ---------------------------------------------------------------- cocoa

p.layer("cocoa")
(CX, CY, CZ), CT = G["cocoa"]["at"], G["cocoa"]["turn"]


def mug(lx, ly, lz):
    c, s = math.cos(CT), math.sin(CT)
    return (CX + c * lx - s * ly, CY + s * lx + c * ly, CZ + lz)


up = (0, 0, 1)
ring = lambda r, z, n: [mug(r * math.cos(a), r * math.sin(a), z) for a in (math.tau * i / n for i in range(n + 1))]
# The cocoa inside (its surface at 0.154), a lighter swirl, the white rim; outside a white band with
# dots, all from the profile in winter.py (radius 0.095, rim at 0.192).
p.shape("cocoa", ring(0.072, 0.16, 24)[:-1], COL["cocoa"], up, 0.85)
p.line("cocoa", ring(0.045, 0.16, 24)[:-6], COL["cocoa_light"], 0.008, up, 0.85)
p.line("cocoa", ring(0.088, 0.2, 32), COL["white"], 0.012, up, 0.3)
p.line("cocoa", ring(0.1, 0.035, 40), COL["white"], 0.025)
for i in range(12):
    a = math.tau * i / 12
    p.dot("cocoa", mug(0.1 * math.cos(a), 0.1 * math.sin(a), 0.115), COL["white"], 0.022)
# Marshmallows (winter.py: three blobs about 0.05 across), toasted on top.
for mx, my, mz in ((0.022, 0.026, 0.168), (-0.03, 0.006, 0.17), (0.004, -0.034, 0.166)):
    p.dot("cocoa.002", mug(mx + 0.006, my - 0.006, mz + 0.06), COL["toast"], 0.022, up, 0.5)
print(f"cocoa {time.time() - T0:.0f}s")


p.shade(0.3, resolution=2048)
print(p.publish(size=2048, quality=76))
p.save()
print(f"done {time.time() - T0:.0f}s")
