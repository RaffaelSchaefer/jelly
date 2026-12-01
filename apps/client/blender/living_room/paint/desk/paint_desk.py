"""Paints atlas_desk.webp onto the desk area in TextureCraft (port 7882), from scratch every run.

    python3 paint_desk.py            # needs paint/desk.glb from build_living_room.py --paint

Parts are found by object name (copies `.001` resolved by where they stand) and every mark is placed
by 3D points in the unscaled Blender frame, derived from the numbers of living_room/desk.py, so a
new unwrap only needs a rerun. Points a little off the surface snap to its closest point.
"""
import math
import re
import sys

from paintkit import Painter

# --- numbers mirrored from living_room/desk.py -------------------------------------------------
TOP = 1.3
DESK = ((-7.1, 1.2, 0.0), math.pi / 2)
KEYBOARD = ((-0.25, -0.4, TOP + 0.1), -0.06)
MONITORS = [((-0.95, 0.38, TOP + 0.07), -0.22), ((0.95, 0.38, TOP + 0.07), 0.22)]
HEADSET = ((1.9, 0.2, TOP + 0.07), 0.0)
CANS = [((-1.95, -0.35, TOP + 0.07), 0.0), ((-1.75, -0.05, TOP + 0.07), 0.0)]
PC = ((2.95, 0.0, 0.0), 0.0)
CHAIR = ((-5.05, 1.15, 0.0), -math.pi / 2 + 0.35)
POSTERS = [((-8.0, 0.45, 3.3), math.pi / 2), ((-8.0, 2.15, 3.3), math.pi / 2)]
BACK_TILT = -0.14
# The packing of the atlas (texel density) makes UV islands this much larger than when the sizes
# below were tuned; brush sizes live in UV space.
BRUSH = 1.35

# --- palette -----------------------------------------------------------------------------------
INK = "#1b1f4b"
NAVY = "#262c66"       # second tone of the chair, mousepad field
SLOT = "#3a4088"       # vents and grilles on ink
WHITE = "#f7f3ff"
MINT = "#23e8d2"
ROSE = "#ff6fae"
GOLD = "#f6c62a"
LILAC = "#9a63f0"
KEYCAP = "#f6f2ff"
KEYGAP = "#4a4796"


def place(chain, point):
    """A point in the innermost frame of `chain` (outer first: (at, turn) pairs) -> world."""
    x, y, z = point
    for (ax, ay, az), turn in reversed(chain):
        c, s = math.cos(turn), math.sin(turn)
        x, y, z = ax + x * c - y * s, ay + x * s + y * c, az + z
    return (x, y, z)


def tilt(point, centre, angle=BACK_TILT):
    """Rotates a point about x through `centre`, as the chair's back parts are turned."""
    x, y, z = point
    cy, cz = centre[1], centre[2]
    dy, dz = y - cy, z - cz
    c, s = math.cos(angle), math.sin(angle)
    return (x, cy + dy * c - dz * s, cz + dy * s + dz * c)


class DeskPainter(Painter):
    """Painter with a pen that remembers its colour and size, and a tight seam cut for small parts."""

    pen = None

    def layer(self, name, parts=None):
        """A new paint layer; with `parts` it shows only on them, so a dab spilling over the edge of
        an island cannot land on a neighbouring part in the atlas."""
        self.paint_layer = self.s.run("layer.add.paint", {"name": name})["layer"]
        if parts:
            self.s.run("layer.set", {"layer": self.paint_layer, "geometryMask": list(parts)})
        self.s.run("layer.select", {"layer": self.paint_layer, "target": "content"})
        self.s.run("tool.paint")
        self.pen = None

    def set_pen(self, colour, size, alpha="round_hard"):
        if self.paint_layer is None:
            self.layer("details")
        if self.pen != (colour, size, alpha):
            self.s.run("tool.material", {"channel": "baseColor", "color": colour})
            # Brush sizes follow UV space: BRUSH keeps the widths on the model as they were tuned.
            # square dabs turn with the stroke, so a key follows the keyboard, not the atlas
            turn = alpha != "round_hard"
            self.s.run("tool.brush", {"size": size * BRUSH, "opacity": 100, "alpha": {"library": alpha}, "alignment": "tangent", "followPath": turn})
            self.pen = (colour, size, alpha)

    def stroke(self, part, points, colour, size=1, step=0.015, alpha="round_hard"):
        self.set_pen(colour, size, alpha)
        dense = []
        for a, b in zip(points, points[1:]):
            count = max(1, int(math.dist(a, b) / step))
            dense += [tuple(a[i] + (b[i] - a[i]) * n / count for i in range(3)) for n in range(count)]
        dense.append(tuple(points[-1]))
        run, runs = [], []
        for uv in (self.uv(part, point) for point in dense):
            if run and math.dist(run[-1], uv) > 0.006:
                runs.append(run)
                run = []
            run.append(uv)
        runs.append(run)
        # a lone point next to a seam would leave a stray dab: only dots keep single points
        for run in runs:
            if len(run) > 1 or len(dense) == 1:
                self.flush(run)

    def flush(self, run):
        if len(run) == 1:
            run = [run[0], [run[0][0] + 0.0004, run[0][1]]]
        if run:
            self.s.run("tool.strokeUv", {"points": run})

    def dot(self, part, point, colour, size=1, alpha="round_hard"):
        self.stroke(part, [point], colour, size, alpha=alpha)

    def centre(self, part):
        pts = self.parts[part]["positions"]
        return tuple(sum(p[i] for p in pts) / len(pts) for i in range(3))

    def part(self, base, near=None):
        """The part `<key>__<base>` or its copy `.NNN`; with several, the one whose centre is nearest."""
        found = [name for name in self.colours if re.fullmatch(rf"[a-z_]+__{re.escape(base)}(\.\d+)?", name)]
        assert found, f"no part {base}"
        if near is None:
            assert len(found) == 1, f"{base}: {found}"
            return found[0]
        return min(found, key=lambda name: math.dist(self.centre(name), near))

    def parts_of(self, base):
        return [name for name in self.colours if re.fullmatch(rf"[a-z_]+__{re.escape(base)}(\.\d+)?", name)]


def rect(cx, cz, hw, hh):
    """A closed loop of corners in a local x-z plane."""
    return [(cx - hw, cz - hh), (cx + hw, cz - hh), (cx + hw, cz + hh), (cx - hw, cz + hh), (cx - hw, cz - hh)]


# --- the pieces --------------------------------------------------------------------------------
def paint_keyboard(p):
    keys = p.part("keyboard_keys")
    p.fill("key gaps", KEYGAP, [keys])
    p.layer("keycaps", [keys])
    sq = dict(alpha="square")
    chain = [DESK, KEYBOARD]
    z = 0.16
    at = lambda x, y: place(chain, (x, y, z))
    pitch = 0.079
    columns = [-0.513 + i * pitch for i in range(14)]
    rows = {0.118: "number", 0.041: "upper", -0.036: "home", -0.113: "space"}
    accents = {("number", 0): ROSE, ("upper", 2): MINT, ("home", 1): MINT, ("home", 2): MINT, ("home", 3): MINT}
    for y, row in rows.items():
        if row == "space":
            for x in columns[:3] + columns[-3:]:
                p.stroke(keys, [at(x - 0.001, y), at(x + 0.001, y)], KEYCAP, 0.42, **sq)
            p.stroke(keys, [at(columns[3], y), at(columns[-4], y)], KEYCAP, 0.42, **sq)
            continue
        for index, x in enumerate(columns):
            if row == "home" and index == 13:
                continue
            colour = accents.get((row, index), KEYCAP)
            if row == "upper" and index == 13:
                p.stroke(keys, [at(x, y), at(x, y - 0.077)], GOLD, 0.42, **sq)  # enter
                continue
            p.stroke(keys, [at(x - 0.001, y), at(x + 0.001, y)], colour, 0.42, **sq)


def paint_mousepad(p):
    pad = p.part("mousepad")
    p.fill("mousepad field", NAVY, [pad])
    p.layer("mousepad", [pad])
    z = TOP + 0.2
    at = lambda x, y: place([DESK], (x, -0.3 + y, z))
    # stitched rim: a rounded loop just inside the edge
    hw, hd, r = 1.5 - 0.06, 0.5 - 0.06, 0.1
    loop = []
    for corner, (sx, sy) in enumerate(((1, -1), (1, 1), (-1, 1), (-1, -1))):
        for k in range(4):
            a = -math.pi / 2 + (corner + k / 3) * math.pi / 2
            loop.append(at(sx * (hw - r) + r * math.cos(a), sy * (hd - r) + r * math.sin(a)))
    loop.append(loop[0])
    p.stroke(pad, loop, MINT, 0.3)
    # a small jelly logo at the free left end
    jelly(p, pad, lambda x, y: at(-1.2 + x, 0.05 + y), LILAC, 1.0)


def jelly(p, part, at, colour, scale, eyes=INK):
    """A jelly mark: a dome over a broader foot, two eyes. `at(x, y)` maps the mark's plane."""
    p.dot(part, at(0, 0.03 * scale), colour, 1.5 * scale)
    p.stroke(part, [at(-0.07 * scale, -0.05 * scale), at(0.07 * scale, -0.05 * scale)], colour, 1.0 * scale)
    for sx in (-1, 1):
        p.dot(part, at(sx * 0.04 * scale, 0.02 * scale), eyes, 0.28 * scale)


def paint_mouse(p):
    mouse = p.part("mouse")
    p.layer("mouse", [mouse])
    at = lambda x, y: place([DESK], (0.85 + x, -0.42 + y, TOP + 0.35))
    p.stroke(mouse, [at(0, 0.16), at(0, 0.03)], "#9a94d4", 0.22)  # between the buttons
    p.stroke(mouse, [at(0, 0.105), at(0, 0.07)], INK, 0.3)  # wheel


def paint_monitors(p):
    p.layer("monitors", p.parts_of("monitor_case"))
    for chain in MONITORS:
        world = place([DESK, chain], (0, 0, 0.95))
        case = p.part("monitor_case", near=world)
        p.dot(case, place([DESK, chain], (0.72, -0.2, 0.47)), MINT, 0.22)
        p.stroke(case, [place([DESK, chain], (-0.12, -0.2, 0.47)), place([DESK, chain], (0.12, -0.2, 0.47))], "#2f3570", 0.22)


def paint_headset(p):
    cups = p.parts_of("headset_cup")
    cushions = p.parts_of("headset_cushion")
    p.fill("cushions", "#2d2a63", cushions)
    p.layer("headset", cups)
    for sign in (-1, 1):
        centre = place([DESK, HEADSET], (0, sign * 0.27, 0.5))
        cup = p.part("headset_cup", near=centre)
        out = place([DESK, HEADSET], (0, sign * 0.6, 0.5))
        p.dot(cup, out, MINT, 0.8, alpha="ring")


def paint_cans(p):
    for (at, turn), body_colour in zip(CANS, (MINT, ROSE)):
        base = place([DESK], at)
        body = p.part("desk_can", near=(base[0], base[1], base[2] + 0.15))
        label = p.part("desk_can_label", near=(base[0], base[1], base[2] + 0.15))
        p.fill("can", body_colour, [body])
        p.fill("label", "#fff6e8", [label])
        p.layer("can mark", [label])
        # a drop of the can's colour on the label, toward the room and toward the wall
        for side in (1, -1):
            p.dot(label, (base[0] + side * 0.4, base[1], base[2] + 0.145), body_colour, 0.42)


def paint_pc(p):
    case = p.part("pc")
    p.layer("pc case", [case, p.part("pc_gpu"), p.part("pc_cooler")])
    at = lambda x, y, z: place([DESK, PC], (x, y, z))
    # grille on top, ahead of the power button
    for i in range(7):
        y = -0.24 + i * 0.08
        p.stroke(case, [at(-0.28, y, 1.8), at(0.5, y, 1.8)], SLOT, 0.3)
    # front panel (-x): intake slots and a light line along the glass side
    for i in range(12):
        z = 0.32 + i * 0.09
        p.stroke(case, [at(-0.9, -0.14, z), at(-0.9, 0.18, z)], SLOT, 0.3)
    p.stroke(case, [at(-0.9, -0.3, 0.2), at(-0.9, -0.3, 1.42)], MINT, 0.25)
    gpu = p.part("pc_gpu")
    for x in (0.06, 0.36):
        p.dot(gpu, at(x, -0.6, 0.6), SLOT, 0.9)
        p.dot(gpu, at(x, -0.6, 0.6), INK, 0.35)
    cooler = p.part("pc_cooler")
    for i in range(5):
        z = 1.01 + i * 0.055
        p.stroke(cooler, [at(0.14, -0.6, z), at(0.38, -0.6, z)], "#8790ab", 0.22)


def paint_posters(p):
    p.layer("frames", p.parts_of("poster_frame"))
    for (at, turn), lip in zip(POSTERS, (GOLD, MINT)):
        frame = p.part("poster_frame", near=at)
        loop = [place([(at, turn)], (x, -0.3, z)) for x, z in rect(0, 0, 0.6 + 0.045, 0.8 + 0.045)]
        p.stroke(frame, loop, lip, 0.4)


def paint_chair(p):
    two_tone = p.parts_of("chair_wing") + p.parts_of("chair_bolster")
    p.fill("chair sides", NAVY, two_tone)
    back = p.part("chair_back")
    seat = p.part("chair_seat")
    p.layer("chair", [back, seat])
    centre = (0, 0.66, 2.0)
    at = lambda x, y, z: place([CHAIR], tilt((x, y, z), centre))
    # seams of the side panels, where the back's rear runs as one piece in the atlas
    for x in (-0.25, 0.25):
        p.stroke(back, [at(x, 1.4, 1.15), at(x, 1.4, 2.65)], WHITE, 0.3)
    # the jelly on the back, high up where the room sees it
    jelly(p, back, lambda x, y: at(x, 1.4, 2.5 + y), MINT, 1.6, eyes=INK)
    for x in (-0.3, 0.3):
        p.stroke(seat, [place([CHAIR], (x, -0.3, 1.5)), place([CHAIR], (x, 0.28, 1.5))], WHITE, 0.3)


def main():
    p = DeskPainter("desk", port=7882, resolution=2048)
    paint_chair(p)
    paint_keyboard(p)
    paint_mousepad(p)
    paint_mouse(p)
    paint_monitors(p)
    paint_headset(p)
    paint_cans(p)
    paint_pc(p)
    paint_posters(p)
    p.shade(0.3)
    print(p.publish())
    p.save()


if __name__ == "__main__":
    main()
