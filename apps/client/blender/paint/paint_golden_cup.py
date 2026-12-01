"""Paints golden-cup.webp in TextureCraft, from scratch every run.

    python3 paint_golden_cup.py [port]      # a TextureCraft window with --control <port>

The bowl's lower half gets soft flutes running up from the stem, a soft deeper tone towards its
foot and an engraved ring under the lip. The ribbon gets a darker selvage along
both edges, knot and upper foot an engraved ring each, the name plate an engraved frame. Gold
stays clean: no scratches, no baked gloss (the glint is its own part). Numbers mirror
build_golden_cup.py.
"""
import math
import sys

from paintkit import Painter, tone

# build_golden_cup.py
AXIS_Z = 0.8
BOWL = [(0.0, -0.62), (0.17, -0.605), (0.32, -0.54), (0.42, -0.42), (0.465, -0.25), (0.47, -0.08), (0.455, 0.06), (0.435, 0.125), (0.3, 0.105), (0.0, 0.09)]
BAND = {"y": -0.1, "gap": 0.01, "radial": 0.024, "height": 0.08}
KNOT = {"y": -0.74, "r": 0.145}
FOOT = [(-0.95, 0.27, 0.065), (-1.09, 0.39, 0.085)]
PLAQUE = {"y": -1.09, "r": 0.15, "aspect": 0.32}


def catmull(points, count):
    padded = [points[0], *points, points[-1]]
    out = []
    for i in range(count):
        t = i / (count - 1) * (len(points) - 1)
        k = min(int(t), len(points) - 2)
        u = t - k
        p0, p1, p2, p3 = padded[k : k + 4]
        out.append(tuple(0.5 * (2 * p1[j] + (p2[j] - p0[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u**2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u**3) for j in range(2)))
    return out


WALL = catmull(BOWL, 200)
WALL = WALL[: max(range(len(WALL)), key=lambda i: WALL[i][1])]


def bowl_radius(y):
    return min(WALL, key=lambda p: abs(p[1] - y))[0]


def around(radius, y, angle):
    """The point at `angle` (radians, 0 in front, +x positive) round the axis at height `y`."""
    return (radius * math.sin(angle), y, AXIS_Z + radius * math.cos(angle))


def on_bowl(y, angle, out=0.02):
    return around(bowl_radius(y) + out, y, angle)


def ring(radius, y, count=72):
    return [around(radius, y, 2 * math.pi * k / count) for k in range(count + 1)]


class CupPainter(Painter):
    def hug(self, part, y, out=0.012, band=0.01, count=72):
        """A closed loop `out` outside `part` at height `y` round the cup's axis, at the part's own
        radius there: a rounded edge does not pull a line snapping from afar to its widest point."""
        points = self.parts[part]["positions"]
        loop = []
        for k in range(count + 1):
            a = 2 * math.pi * k / count
            near = [p for p in points if abs(p[1] - y) < band and abs(math.remainder(math.atan2(p[0], p[2] - AXIS_Z) - a, 2 * math.pi)) < math.radians(8)]
            if near:
                loop.append(around(max(math.hypot(p[0], p[2] - AXIS_Z) for p in near) + out, y, a))
        return loop


def paint(port):
    p = CupPainter("golden-cup", port)
    bowl = p.named("Pokalgold__golden_cup_bowl")[0]
    band = p.named("Pokalschleife")[0]
    knot = p.named("Pokalgold__golden_cup_knot")[0]
    foot = p.named("Pokalgold__golden_cup_foot_0")[0]
    plaque = p.named("Pokalstern__golden_cup_plaque")[0]
    p.shade(0.4)

    # A soft deeper tone towards the bowl's foot, then flutes rising from the stem.
    p.layer("bowl foot tone", [bowl])
    for y, width, shade in [(-0.6, 0.16, 0.8), (-0.52, 0.12, 0.88)]:
        p.stroke(bowl, [on_bowl(y, 2 * math.pi * k / 48) for k in range(49)], tone(shade), width, hardness=0)
    p.layer("bowl flutes", [bowl])
    for k in range(18):
        a = 2 * math.pi * (k + 0.5) / 18
        p.stroke(bowl, [on_bowl(y, a) for y in (-0.6, -0.56, -0.5, -0.43, -0.36, -0.3, -0.26)], tone(0.74), 0.04, hardness=30)
    # An engraved ring a little under the lip.
    p.layer("bowl ring", [bowl])
    p.stroke(bowl, ring(bowl_radius(0.03) + 0.02, 0.03), tone(0.72), 0.024, hardness=70)

    # The ribbon: a darker selvage along both edges.
    p.layer("ribbon selvage", [band])
    for dy in (-0.058, 0.058):
        p.stroke(band, p.hug(band, BAND["y"] + dy), tone(0.62), 0.028, hardness=70)

    # Engraved rings round the knot's waist and the upper foot.
    p.layer("knot ring", [knot])
    p.stroke(knot, p.hug(knot, KNOT["y"], band=0.03), tone(0.64), 0.028, hardness=70)
    p.layer("foot ring", [foot])
    y, radius, half = FOOT[0]
    p.stroke(foot, p.hug(foot, y + 0.25 * half, band=0.02), tone(0.66), 0.026, hardness=70)

    # The name plate: an engraved frame inside its edge (no lettering).
    p.layer("plaque frame", [plaque])
    plate_r = FOOT[-1][1] + 0.03
    frame = []
    for k in range(65):
        t = 2 * math.pi * k / 64
        c, s = math.cos(t), math.sin(t)
        # A squircle (power 4) as in squircle_outline, 74 % of the plate.
        x = 0.74 * PLAQUE["r"] * math.copysign(abs(c) ** 0.5, c)
        y = 0.6 * PLAQUE["r"] * PLAQUE["aspect"] * math.copysign(abs(s) ** 0.5, s)
        frame.append(around(plate_r, PLAQUE["y"] + y, x / plate_r))
    p.stroke(plaque, frame, tone(0.7), 0.02, hardness=70)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7915)
