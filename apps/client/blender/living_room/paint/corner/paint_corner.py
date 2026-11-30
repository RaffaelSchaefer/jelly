"""Paints atlas_corner.webp on the corner's model in TextureCraft, from scratch on every run.

    python3 paint_corner.py            (needs paint/corner.glb + corner_guides.json from export.py)

Parts are addressed by name, places by 3D points: in the frames the build module keeps (`FRAMES`,
dumped to corner_guides.json) or along its guide lines (`GUIDES`). Filled shapes are painted with
TextureCraft's path tool in UV space, and every point of a shape is looked up only on the triangles
that face the way the printed face does, so a print never lands on the inside, the edge or a
neighbouring island.
"""
import json, math, os, sys, time

from paintkit import Painter, closest_on_triangle

HERE = os.path.dirname(os.path.abspath(__file__))
G = json.load(open(os.path.join(HERE, "paint", "corner_guides.json")))

COL = {
    "card": "#e5b27a", "card_dark": "#b9844f", "print": "#e4473c", "cream": "#fff2d9", "ink": "#1b1f4b",
    "mint": "#2fd3b0", "blush": "#ff8fb8",
    "cheese": "#ffc43d", "melt": "#ffdb6a", "crust": "#df9447", "toast": "#b56a2c", "pepperoni": "#d63e36",
    "pep_dark": "#a32b2a", "basil": "#2f9e4f", "grease": "#c9925a",
    "leaf": "#1e9a58", "leaf_vein": "#46bd77", "leaf_rib": "#6fd496", "stem": "#2fae5f",
    "pot": "#f07aa0", "pot_rim": "#fff2e4", "soil": "#6a3f27", "soil_light": "#8f5d3a",
    "tub": "#f07a4e", "tub_line": "#c85633", "zip_teeth": "#c8d0de", "trim": "#fff4e0", "switch": "#2c3270", "port": "#11143a",
    "pack": "#3cbf4a", "pack_dark": "#2a9437", "pocket": "#f6c23a",
    "wood": "#dc9a55", "wood_ring": "#c27c3e", "wood_leg": "#8a5a2e",
    "bowl": "#8a52e8", "bowl_dot": "#fff2d9", "nacho": "#f7c64c", "spice": "#e0762c", "chrome": "#c8d0de",
}


def frame_point(name, local):
    m = G["frames"][name]
    return tuple(sum(m[r][c] * local[c] for c in range(3)) + m[r][3] for r in range(3))


def frame_axis(name, axis, sign=1):
    m = G["frames"][name]
    v = [m[r][axis] * sign for r in range(3)]
    length = math.sqrt(sum(x * x for x in v))
    return tuple(x / length for x in v)


# Brush sizes are in UV space: since the packing gives every island about 1.4 times the room, a size
# here is scaled up by that much so lines keep their width on the model.
WIDTH = 1.4


class Corner(Painter):
    normals = {}

    def stroke(self, part, points, colour, size=3, step=0.02, opacity=100):
        super().stroke(part, points, colour, size=size * WIDTH, step=step, opacity=opacity)

    def stroke_uv(self, uvs, colour, size=3):
        super().stroke_uv(uvs, colour, size * WIDTH)

    def tri_normals(self, part):
        if part not in self.normals:
            mesh, out = self.parts[part], []
            for i, j, k in mesh["triangles"]:
                a, b, c = (mesh["positions"][q] for q in (i, j, k))
                u = [b[t] - a[t] for t in range(3)]
                v = [c[t] - a[t] for t in range(3)]
                n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
                length = math.sqrt(sum(x * x for x in n)) or 1.0
                out.append(tuple(x / length for x in n))
            self.normals[part] = out
        return self.normals[part]

    def face_uv(self, part, point, normal, limit=0.9):
        """UV of the closest surface point among the triangles facing along `normal`."""
        mesh, best = self.parts[part], None
        for (i, j, k), n in zip(mesh["triangles"], self.tri_normals(part)):
            if sum(n[t] * normal[t] for t in range(3)) < limit:
                continue
            weights, distance = closest_on_triangle(point, mesh["positions"][i], mesh["positions"][j], mesh["positions"][k])
            if best is None or distance < best[0]:
                best = (distance, weights, (i, j, k))
        assert best, f"no face of {part} looks along {normal}"
        _, (u, v, w), (i, j, k) = best
        a, b, c = mesh["uvs"][i], mesh["uvs"][j], mesh["uvs"][k]
        return [u * a[0] + v * b[0] + w * c[0], u * a[1] + v * b[1] + w * c[1]]

    def layer(self, name):
        layer = self.s.run("layer.add.paint", {"name": name})["layer"]
        self.s.run("layer.select", {"layer": layer, "target": "content"})
        self.paint_layer = layer
        return layer

    def shape(self, uvs, colour):
        """A filled polygon in UV space on the selected paint layer."""
        self.s.run("tool.material", {"channel": "baseColor", "color": colour})
        self.s.run("tool.path", {"uvPoints": uvs, "closed": True, "fill": True, "commit": True})

    def line_uv(self, uvs, colour, size, opacity=100):
        self.s.run("layer.select", {"layer": self.paint_layer, "target": "content"})
        self.s.run("tool.paint")
        self.s.run("tool.material", {"channel": "baseColor", "color": colour})
        self.s.run("tool.brush", {"size": size * WIDTH, "opacity": opacity, "hardness": 100})
        self.s.run("tool.strokeUv", {"points": uvs})

    def face_line(self, part, points, normal, colour, size, step=0.015, opacity=100):
        """A brush line through 3D points, kept on the faces looking along `normal`; cut at UV jumps."""
        dense = []
        for a, b in zip(points, points[1:]):
            count = max(1, int(math.dist(a, b) / step))
            dense += [tuple(a[i] + (b[i] - a[i]) * n / count for i in range(3)) for n in range(count)]
        dense.append(tuple(points[-1]))
        run = []
        for uv in (self.face_uv(part, p, normal) for p in dense):
            if run and math.dist(run[-1], uv) > 0.02:
                if len(run) > 1:
                    self.line_uv(run, colour, size, opacity)
                run = []
            run.append(uv)
        if len(run) > 1:
            self.line_uv(run, colour, size, opacity)

    def face_dot(self, part, point, normal, colour, size, opacity=100):
        uv = self.face_uv(part, point, normal)
        self.line_uv([uv, [uv[0] + 0.0004, uv[1]]], colour, size, opacity)


def circle(cx, cy, r, n=36, squash=1.0):
    return [(cx + r * math.cos(a), cy + squash * r * math.sin(a)) for a in (i * math.tau / n for i in range(n))]


def rounded_square(half, radius, n=6):
    pts = []
    for corner, (sx, sy) in enumerate(((1, -1), (1, 1), (-1, 1), (-1, -1))):
        for k in range(n + 1):
            a = -math.pi / 2 + (corner + k / n) * math.pi / 2
            pts.append((sx * (half - radius) + radius * math.cos(a), sy * (half - radius) + radius * math.sin(a)))
    return pts


def gumdrop(cx, base, r, grow=0.0):
    """The mascot, a jelly: a dome on a flat bottom with round corners."""
    r += grow
    mid = base + 0.1
    pts = [(cx + (r - 0.04) * k / 3, base - grow) for k in range(-3, 4)]
    pts += [(cx + r - 0.04 + 0.04 * math.sin(a), base - grow + 0.04 - 0.04 * math.cos(a)) for a in (i * math.pi / 8 for i in range(1, 5))]
    pts += [(cx + r * math.cos(a), mid + r * 0.95 * math.sin(a)) for a in (i * math.pi / 16 for i in range(17))]
    pts += [(cx - r + 0.04 - 0.04 * math.sin(a), base - grow + 0.04 - 0.04 * math.cos(a)) for a in (i * math.pi / 8 for i in range(4, 0, -1))]
    return pts


def hat(grow=0.0):
    """A chef's hat on the mascot: a band and three puffs."""
    band = [(-0.075 - grow, 0.165 - grow), (0.075 + grow, 0.165 - grow), (0.075 + grow, 0.215), (-0.075 - grow, 0.215)]
    return [band, circle(-0.052, 0.225, 0.042 + grow, 20), circle(0.052, 0.225, 0.042 + grow, 20), circle(0, 0.25, 0.052 + grow, 20)]


def banner(cy, half, high, grow=0.0):
    half, high = half + grow, high + grow
    notch = 0.05
    return [(-half, cy - high / 2), (-half + notch, cy), (-half, cy + high / 2), (half, cy + high / 2), (half - notch, cy), (half, cy - high / 2)]


# The print in lid design units: u to the right and v up as the map camera sees the face, 0 in the middle.
LOGO = [
    ("fill", "print", rounded_square(0.5, 0.06)),
    ("fill", "card", rounded_square(0.43, 0.04)),
    ("fill", "ink", circle(0, 0.07, 0.315)),
    ("fill", "print", circle(0, 0.07, 0.295)),
    ("fill", "cream", circle(0, 0.07, 0.245)),
    *[("fill", "ink", shape) for shape in hat(0.016)],
    ("fill", "ink", gumdrop(0, -0.075, 0.14, grow=0.016)),
    ("fill", "mint", gumdrop(0, -0.075, 0.14)),
    *[("fill", "cream", shape) for shape in hat()],
    ("fill", "ink", circle(-0.05, 0.04, 0.026, 16, 1.3)),
    ("fill", "ink", circle(0.05, 0.04, 0.026, 16, 1.3)),
    ("fill", "cream", circle(-0.042, 0.053, 0.009, 10)),
    ("fill", "cream", circle(0.058, 0.053, 0.009, 10)),
    ("fill", "blush", circle(-0.092, 0.0, 0.024, 14, 0.7)),
    ("fill", "blush", circle(0.092, 0.0, 0.024, 14, 0.7)),
    ("fill", "ink", [(-0.03, 0.005), (0.03, 0.005), (0.0, -0.022)]),
    ("fill", "ink", banner(-0.345, 0.34, 0.12, grow=0.018)),
    ("fill", "print", banner(-0.345, 0.34, 0.12)),
]
# Lettering you cannot read: cream dashes on the banner.
DASHES = [[(-0.21 + 0.084 * i, -0.345), (-0.21 + 0.084 * i + 0.03, -0.345)] for i in range(6)]


def print_lid(p, box, face):
    """The pizzeria print on a lid. `face` "out" is the top of a closed lid (seen from above, up is
    toward the back), "in" the inner face of an open lid (seen from the front, up is its far edge)."""
    name, part = box + "_lid", f"card__{box}_top"
    side, lid = 1.1, 0.025
    if face == "out":
        normal = frame_axis(name, 2)
        place = lambda u, v: frame_point(name, (u, -side / 2 + v, lid + 0.02))
    else:
        normal = frame_axis(name, 2, -1)
        place = lambda u, v: frame_point(name, (u, -side / 2 - v, -0.02))
    p.layer(f"print {box}")
    for kind, colour, outline in LOGO:
        p.shape([p.face_uv(part, place(u, v), normal) for u, v in outline], COL[colour])
    p.layer(f"print lines {box}")
    # A cream pinstripe inside the red border and stitches round the roundel.
    p.face_line(part, [place(u, v) for u, v in rounded_square(0.465, 0.05) + rounded_square(0.465, 0.05)[:1]], normal, COL["cream"], 0.09, step=0.01)
    for k in range(24):
        a = k * math.tau / 24
        p.face_dot(part, place(0.27 * math.cos(a), 0.07 + 0.27 * math.sin(a)), normal, COL["cream"], 0.1)
    for dash in DASHES:
        p.face_line(part, [place(u, v) for u, v in dash], normal, COL["cream"], 0.24, step=0.01)


def tray_marks(p, box):
    """A red stripe round the tray's outside and the dark cut edge on top of its walls."""
    part, side, high = f"card__{box}_tray", 1.1, 0.13
    for axis, sign in ((1, -1), (0, 1), (0, -1), (1, 1)):
        normal = frame_axis(box, axis, sign)
        if normal[2] < -0.5:
            continue
        pts = []
        for k in range(9):
            t = -0.47 + 0.94 * k / 8
            local = [0, 0, high * 0.55]
            local[axis] = sign * (side / 2 + 0.02)
            local[1 - axis] = t
            pts.append(frame_point(box, local))
        p.face_line(part, pts, normal, COL["print"], 0.35, step=0.02)
    up = frame_axis(box, 2)
    rim = side / 2 - 0.015
    loop = [(-rim, -rim), (rim, -rim), (rim, rim), (-rim, rim), (-rim, -rim)]
    p.face_line(part, [frame_point(box, (x, y, high + 0.02)) for x, y in loop], up, COL["card_dark"], 0.18, step=0.02)


def paint_pizza(p):
    box = "pizzabox_open"
    up = frame_axis(box, 2)
    floor = 0.03 + 0.035 + 0.02
    cheese = "gold__pizza_cheese"
    rng = [((i * 2.399) % math.tau, 0.08 + 0.33 * ((i * 7) % 11) / 10) for i in range(26)]
    gone = (-1.98, -0.98)
    keep = [(a, r) for a, r in rng if not (gone[0] - 0.1 < (a + math.pi) % math.tau - math.pi < gone[1] + 0.1)]
    for a, r in keep[:14]:
        p.face_dot(cheese, frame_point(box, (r * math.cos(a), r * math.sin(a), floor)), up, COL["melt"], 0.38)
    for a, r in keep[14:22]:
        p.face_dot(cheese, frame_point(box, (r * math.cos(a + 0.4), r * math.sin(a + 0.4), floor)), up, COL["basil"], 0.42)
    # Black olive rings, placed between the pepperoni.
    for a, r in ((0.6, 0.36), (1.4, 0.12), (2.15, 0.36), (3.7, 0.33), (5.9, 0.18), (2.9, 0.24)):
        at = frame_point(box, (r * math.cos(a), r * math.sin(a), floor))
        p.face_dot(cheese, at, up, COL["ink"], 0.32)
        p.face_dot(cheese, at, up, COL["cheese"], 0.11)
    rim = "crust__pizza_rim"
    arc = [gone[1] + (math.tau - (gone[1] - gone[0])) * i / 18 for i in range(1, 18)]
    for i, a in enumerate(arc):
        p.face_dot(rim, frame_point(box, (0.43 * math.cos(a), 0.43 * math.sin(a), 0.03 + 0.045 + 0.06)), up, COL["toast"], 0.35 + 0.15 * (i % 2), opacity=70)
    pep = "rose__pizza_pepperoni"
    for a, r in ((1.75, 0.29), (2.55, 0.15), (3.3, 0.31), (4.1, 0.25), (0.2, 0.3), (1.0, 0.2), (5.45, 0.27), (2.95, 0.05)):
        for k in range(4):
            off = (0.028 * math.cos(a * 3 + k * 1.7), 0.028 * math.sin(a * 5 + k * 1.7))
            p.face_dot(pep, frame_point(box, (r * math.cos(a) + off[0], r * math.sin(a) + off[1], 0.03 + 0.06)), up, COL["pep_dark"], 0.13)
    # Grease where the slice was taken.
    p.face_dot(f"card__{box}_tray", frame_point(box, (0.05, -0.3, 0.05)), up, COL["grease"], 1.4, opacity=45)
    p.face_dot(f"card__{box}_tray", frame_point(box, (-0.08, -0.36, 0.05)), up, COL["grease"], 0.8, opacity=40)


def paint_plant(p):
    for name, guide in G["guides"].items():
        if not name.startswith("monstera_leaf"):
            continue
        rib = name.endswith("midrib")
        p.stroke(guide["part"], guide["points"], COL["leaf_rib" if rib else "leaf_vein"], size=0.22 if rib else 0.11, step=0.02)
    pot = "white__monstera_pot"
    centre = G["frames"]["monstera"]
    def at(r, a, z):
        return frame_point("monstera", (r * math.cos(a), r * math.sin(a), z))
    ring = [at(0.6, a, 0.74) for a in (i * math.tau / 40 for i in range(41))]
    p.stroke(pot, ring, COL["pot_rim"], size=0.6, step=0.03)
    wave = [at(0.53, a, 0.38 + 0.05 * math.sin(a * 8)) for a in (i * math.tau / 64 for i in range(65))]
    p.stroke(pot, wave, COL["pot_rim"], size=0.35, step=0.03)
    soil = "wood_dark__monstera_soil"
    for i in range(40):
        a, r = i * 2.399, 0.05 + 0.38 * ((i * 5) % 11) / 10
        p.dot(soil, at(r, a, 0.78), COL["soil_light"], size=0.18 + 0.06 * (i % 3))


def paint_crate(p):
    part = "peach__lanbox_tub"
    for axis, sign in ((1, -1), (0, 1), (0, -1), (1, 1)):
        normal = frame_axis("lanbox", axis, sign)
        half = (0.675, 0.875)[axis] * (0.93 + 0.07 * 0.68 / 0.88) + 0.03
        pts = []
        for k in range(11):
            t = -1 + 2 * k / 10
            local = [0, 0, 0.68]
            local[axis] = sign * half
            local[1 - axis] = t * ((0.875, 0.675)[axis] - 0.06)
            pts.append(frame_point("lanbox", local))
        p.face_line(part, pts, normal, COL["trim"], 0.9, step=0.03)
        for dz in (-0.085, 0.085):
            p.face_line(part, [(q[0], q[1], q[2] + dz) for q in pts], normal, COL["tub_line"], 0.1, step=0.03)
    sw = "ink__lanbox_switch_body"
    up = frame_axis("lanbox_switch", 2)
    for i in range(6):
        p.face_dot(sw, frame_point("lanbox_switch", (-0.3 + i * 0.12, -0.05, 0.08)), up, COL["port"], 0.45)
    p.face_line(sw, [frame_point("lanbox_switch", (-0.36, 0.12, 0.08)), frame_point("lanbox_switch", (0.36, 0.12, 0.08))], up, COL["mint"], 0.2)


def paint_pack(p):
    body = "green__pack_body"
    frame = "pack"
    zip_line = [(-0.44, -0.24, 0.15), (-0.45, -0.27, 0.6), (-0.4, -0.27, 0.92), (-0.22, -0.25, 1.08), (0, -0.24, 1.13),
                (0.22, -0.25, 1.08), (0.4, -0.27, 0.92), (0.45, -0.27, 0.6), (0.44, -0.24, 0.15)]
    pocket = [(-0.3, -0.42, 0.56), (0, -0.47, 0.6), (0.3, -0.42, 0.56)]
    p.stroke(body, [frame_point(frame, q) for q in zip_line], COL["ink"], size=0.2, step=0.02)
    p.stroke("gold__pack_pocket", [frame_point(frame, q) for q in pocket], COL["ink"], size=0.22, step=0.02)
    # The zip's teeth: a lighter thread down the middle of each zip.
    p.stroke(body, [frame_point(frame, q) for q in zip_line], COL["zip_teeth"], size=0.055, step=0.02)
    p.stroke("gold__pack_pocket", [frame_point(frame, q) for q in pocket], COL["zip_teeth"], size=0.055, step=0.02)


def paint_table(p):
    top = "crust__sidetable_top"
    up = frame_axis("sidetable", 2)
    for r in (0.1, 0.21, 0.32, 0.44, 0.54):
        ring = [frame_point("sidetable", (0.04 + r * math.cos(a), 0.03 + r * 0.92 * math.sin(a) + 0.015 * math.sin(5 * a), 0.87)) for a in (i * math.tau / 48 for i in range(49))]
        p.face_line(top, ring, up, COL["wood_ring"], 0.22, step=0.03)
    for i in range(14):
        a, r = i * 2.399, 0.03 + 0.17 * ((i * 3) % 7) / 6
        p.dot("gold__sidetable_nachos", frame_point("sidetable", (-0.1 + r * math.cos(a), 0.08 + r * math.sin(a), 1.2)), COL["spice"], size=0.22)


def main(only=None):
    t0 = time.time()
    p = Corner("corner", port=7878, resolution=2048, colours=False)
    groups = {
        "card": ["card__"], "cheese": ["gold__pizza_cheese"], "crust": ["crust__pizza_rim"], "pepperoni": ["rose__pizza"],
        "leaf": ["leaf__"], "stem": ["green__monstera"], "pot": ["white__monstera_pot"], "pot_rim": ["white__monstera_saucer"],
        "soil": ["wood_dark__monstera"], "tub": ["peach__lanbox"], "switch": ["ink__lanbox_switch"], "ink": ["ink__"],
        "pack": ["green__pack"], "pocket": ["gold__pack"], "wood": ["crust__sidetable"], "wood_leg": ["wood_dark__sidetable"],
        "bowl": ["lilac__sidetable"], "nacho": ["gold__sidetable"], "chrome": ["chrome__"],
    }
    done = set()
    for colour, prefixes in groups.items():
        parts = [q for q in p.colours if any(q.startswith(x) for x in prefixes) and q not in done]
        if parts:
            p.fill(colour, COL[colour], parts)
            done.update(parts)
    left = set(p.colours) - done
    assert not left, f"unpainted parts: {sorted(left)}"
    p.shade(0.3)
    print("base", round(time.time() - t0))
    p.layer("details")
    paint_plant(p)
    paint_crate(p)
    paint_pack(p)
    paint_table(p)
    paint_pizza(p)
    for box in ("pizzabox_open", "pizzabox_top", "pizzabox_low"):
        p.layer(f"tray {box}")
        tray_marks(p, box)
    print("details", round(time.time() - t0))
    print_lid(p, "pizzabox_top", "out")
    print_lid(p, "pizzabox_open", "in")
    print_lid(p, "pizzabox_low", "out")
    print("print", round(time.time() - t0))
    print(p.publish())
    p.save()
    print("done", round(time.time() - t0))


if __name__ == "__main__":
    main()
