"""Paints sprout.webp in TextureCraft, from scratch every run.

    python3 paint_sprout.py [port]      # a TextureCraft window with --control <port>

Each leaf gets a lighter rim inside its outline, a darker midrib from the stem to the tip and
three pairs of side veins that branch off it towards the tip. The stem stays as it is. Numbers
mirror build_sprout.py (the +x leaf, mirrored to the other).
"""
import math
import sys

from paintkit import Painter, tone

HEAD_Y, HEAD_Z, HEAD_R, HEAD_DEPTH = 0.66, 0.2, 0.62, 0.9
SEAT = 12
STEM_TOP = (0.012, 0.11)  # (forward, up) of the stem's last point from the seat
LEAF = {"length": 0.29, "width": 0.1, "half": 0.022, "rise": 21, "toward": 14, "face": 30}
LEAF_SHAPE = {"base": 0.6, "tip": 0.9}
LEAF_BEND = {"cup": 0.35, "arch": 0.03}
LEAF_ROOT = {"inside": 0.012, "above": 0.02}
# Points this far in front of the leaf's face snap onto it.
LIFT = 0.03
# Side veins: where they leave the midrib (along the leaf, 0 base, 1 tip), how far on they reach
# and how far out (share of the half width there).
VEINS = [(0.2, 0.16, 0.5), (0.4, 0.16, 0.5), (0.6, 0.14, 0.48)]
# The light rim runs at this share of the outline.
RIM = 0.86

MIDRIB = tone(0.66)
VEIN = tone(0.72)
EDGE = tone(1.4)


def add(*vectors):
    return tuple(sum(v[i] for v in vectors) for i in range(3))


def scale(v, s):
    return tuple(c * s for c in v)


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def normalized(v):
    return scale(v, 1 / math.sqrt(dot(v, v)))


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def leaf_frame():
    """(along, across, face) of the +x leaf, as in build_sprout.py."""
    rise, toward, tip = (math.radians(LEAF[k]) for k in ("rise", "toward", "face"))
    along = (math.cos(rise) * math.cos(toward), math.sin(rise), math.cos(rise) * math.sin(toward))
    face = (0, math.sin(tip), math.cos(tip))
    face = normalized(add(face, scale(along, -dot(face, along))))
    return along, cross(face, along), face


def leaf_root():
    a = math.radians(SEAT)
    d = (0, math.cos(a), math.sin(a))
    reach = 1 / math.sqrt((d[1] / HEAD_R) ** 2 + (d[2] / (HEAD_R * HEAD_DEPTH)) ** 2)
    top = add((0, HEAD_Y, HEAD_Z), scale(d, reach), (0, STEM_TOP[1], STEM_TOP[0]))
    along, _, _ = leaf_frame()
    return add(top, (0, LEAF_ROOT["above"], 0), scale(along, -LEAF_ROOT["inside"]))


def half_width(x):
    """The leaf's half width at `x` along it (0 base, 1 tip), in leaf lengths."""
    a, b = LEAF_SHAPE["base"], LEAF_SHAPE["tip"]
    peak = (a / (a + b)) ** a * (b / (a + b)) ** b
    return LEAF["width"] / LEAF["length"] * max(x, 0) ** a * max(1 - x, 0) ** b / peak


def on_leaf(x, y, side):
    """A point just in front of the +x leaf's face at (x along, y across, in leaf lengths), mirrored
    to the other leaf for `side` -1."""
    along, across, face = leaf_frame()
    width = LEAF["width"] / LEAF["length"]
    lift = LEAF_BEND["cup"] * (y / width) ** 2 * LEAF["width"] + LEAF_BEND["arch"] * 4 * x * (1 - x)
    length = LEAF["length"]
    point = add(leaf_root(), scale(along, x * length), scale(across, y * length), scale(face, LEAF["half"] + lift + LIFT))
    return (side * point[0], point[1], point[2])


def paint(port):
    p = Painter("sprout", port)
    leaf = p.named("Blattgrün")[0]
    p.shade(0.3)
    for side in (1, -1):
        # A lighter rim inside the outline, soft towards the middle.
        p.layer(f"leaf rim {side}", [leaf])
        xs = [0.06 + 0.9 * k / 40 for k in range(41)]
        upper = [(x, RIM * half_width(x)) for x in xs]
        lower = [(x, -RIM * half_width(x)) for x in reversed(xs)]
        p.stroke(leaf, [on_leaf(x, y, side) for x, y in upper + lower], EDGE, 0.022, opacity=80, hardness=20)

        # The midrib and the side veins off it.
        p.layer(f"leaf veins {side}", [leaf])
        p.stroke(leaf, [on_leaf(0.04 + 0.86 * k / 12, 0, side) for k in range(13)], MIDRIB, 0.012)
        for start, reach, out in VEINS:
            for sign in (1, -1):
                end = start + reach
                line = [(start + reach * t, sign * out * half_width(end) * t) for t in (k / 4 for k in range(5))]
                p.stroke(leaf, [on_leaf(x, y, side) for x, y in line], VEIN, 0.009)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7916)
