"""Paints bfg.webp in TextureCraft, from scratch every run.

    python3 paint_bfg.py [port]      # a TextureCraft window with --control <port>

Clean candy steel, worked in broad strokes: the gun is cut into many small parts. The big light
plates sit a shade lighter or darker each, so they read as separate plates, and every one catches a
light edge just inside its rounded rim, on the side that shows and on the front round the muzzle.
The dark top cover gets a light edge too. The plasma is neon and ignores the picture. Numbers
mirror build_bfg.py: shapes are traced in reference pixels of a side view, muzzle to the left, and
placed on the pet by `POSE`.
"""
import math
import sys

from paintkit import Painter, tone

REF_PX = {"left": 156, "right": 2244, "top": 316, "bottom": 1284}
REF_AT = {"left": -1.6, "right": 1.6, "top": 0.245, "bottom": -1.025}
POSE = {"turn": 0.7, "tip": 0.3, "roll": 0.15, "size": 0.92, "grip": (-0.92, -0.4, 0.3)}
GRIP_PX = (1800, 920)
# The side outlines (reference pixels) and their half reach across, of the plates that get a light
# edge, and how far inside the outline the edge's rounding ends.
HOUSING = {"corners": [(155, 340), (760, 340), (760, 700), (155, 700)], "half": 0.27}
FRONT_BLOCK = {"corners": [(745, 350), (1150, 350), (1150, 610), (1000, 700), (745, 700)], "half": 0.25}
RECEIVER = {"corners": [(1150, 395), (1425, 395), (1455, 342), (1845, 340), (1875, 378), (1875, 575), (1260, 575), (1150, 640)], "half": 0.22}
STOCK = {"corners": [(1850, 380), (2190, 375), (2190, 885), (1975, 885), (1860, 728)], "half": 0.16}
SHROUD = {"corners": [(155, 700), (1000, 700), (1215, 575), (1215, 840), (1440, 840), (1440, 1080), (1000, 1080), (880, 1125), (860, 1160), (250, 1160), (155, 880)], "half": 0.23}
TOP_COVER = {"corners": [(230, 316), (1150, 316), (1150, 352), (230, 352)], "half": 0.19}
INSET = 0.07


def ref(px, py):
    """A point of the reference, in pixels, in the gun's frame (along, up)."""
    sx = (REF_AT["right"] - REF_AT["left"]) / (REF_PX["right"] - REF_PX["left"])
    sy = (REF_AT["top"] - REF_AT["bottom"]) / (REF_PX["bottom"] - REF_PX["top"])
    return REF_AT["left"] + (px - REF_PX["left"]) * sx, REF_AT["top"] - (py - REF_PX["top"]) * sy


def axes():
    """The frame's directions on the pet: towards the muzzle, up, across (its right side)."""
    turn, tip, roll = POSE["turn"], POSE["tip"], POSE["roll"]
    flat = [(math.cos(turn), 0.0, math.sin(turn)), (0.0, 1.0, 0.0), (-math.sin(turn), 0.0, math.cos(turn))]
    c, s = math.cos(tip), math.sin(tip)
    tipped = [(v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c) for v in flat]
    c, s = math.cos(roll), math.sin(roll)
    return [(v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]) for v in tipped]


FORWARD, UP, ACROSS = axes()
GRIP_AT = ref(*GRIP_PX)


def world(x, y, w):
    """A point of the gun's frame (along, up, across) on the pet."""
    a, b, c = GRIP_AT[0] - x, y - GRIP_AT[1], w
    return tuple(POSE["grip"][i] + POSE["size"] * (a * FORWARD[i] + b * UP[i] + c * ACROSS[i]) for i in range(3))


def inset(corners, by):
    """The outline through `corners` (reference pixels) moved `by` inwards, as frame points: each
    corner along the bisector of its two edges' inward normals (a miter)."""
    points = [ref(*corner) for corner in corners]
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1]))
    turn = 1 if area > 0 else -1
    out = []
    for prev, here, nxt in zip(points[-1:] + points[:-1], points, points[1:] + points[:1]):
        normals = []
        for a, b in ((prev, here), (here, nxt)):
            dx, dy = b[0] - a[0], b[1] - a[1]
            length = math.hypot(dx, dy)
            normals.append((-dy * turn / length, dx * turn / length))
        nx, ny = normals[0][0] + normals[1][0], normals[0][1] + normals[1][1]
        scale = by / max(nx * normals[0][0] + ny * normals[0][1], 0.3)
        out.append((here[0] + nx * scale, here[1] + ny * scale))
    return out + out[:1]


def dense(points, step=0.03):
    """A polyline with a point at least every `step`."""
    out = [points[0]]
    for a, b in zip(points, points[1:]):
        count = max(1, int(math.dist(a, b) / step))
        out += [tuple(a[i] + (b[i] - a[i]) * k / count for i in range(len(a))) for k in range(1, count + 1)]
    return out


def side_edge(look):
    """The light edge on the right side of a plate, just in front of its face."""
    return [world(x, y, look["half"] + 0.04) for x, y in dense(inset(look["corners"], INSET))]


def front_edge(look):
    """The light edge on the front face (towards the muzzle) of a plate, round its rectangle."""
    x = ref(look["corners"][0][0], 0)[0] - 0.04
    top, bottom = ref(0, look["corners"][0][1])[1] - INSET, ref(0, look["corners"][2][1])[1] + INSET
    w = look["half"] - INSET
    return [world(x, y, z) for y, z in dense([(top, -w), (top, w), (bottom, w), (bottom, -w), (top, -w)])]


def paint(port):
    p = Painter("bfg", port)
    part = lambda name: next(n for n in p.info if n.endswith(f"__bfg_{name}"))  # noqa: E731

    # Calm plates: each big light plate a shade lighter or darker than its neighbour. Fills cover
    # what lies under them, so they come before the shade.
    for name, value in (("housing", 1.1), ("front_block", 0.92), ("shroud", 1.04), ("stock", 0.94), ("pods", 1.08)):
        p.fill(f"plate {name}", tone(value), [part(name)])
    p.shade(0.4)

    # Light edges just inside each plate's rounded rim, on its right side.
    for name, look, colour in (("housing", HOUSING, tone(1.6)), ("front_block", FRONT_BLOCK, tone(1.6)), ("shroud", SHROUD, tone(1.55)), ("stock", STOCK, tone(1.6)), ("receiver", RECEIVER, tone(1.9))):
        p.layer(f"edge {name}", [part(name)])
        p.stroke(part(name), side_edge(look), colour, 0.018)

    # The front round the muzzle, and the dark top cover's side.
    p.layer("edge front", [part("housing")])
    p.stroke(part("housing"), front_edge(HOUSING), tone(1.6), 0.018)
    p.layer("edge top cover", [part("top_cover")])
    x0, x1 = ref(230, 0)[0] + 0.04, ref(1150, 0)[0] - 0.04
    p.stroke(part("top_cover"), [world(x, ref(0, 334)[1], TOP_COVER["half"] + 0.04) for x, _ in dense([(x0, 0), (x1, 0)])], tone(2.0), 0.014)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7914)
