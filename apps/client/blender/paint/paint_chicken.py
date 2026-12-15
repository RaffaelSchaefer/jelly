"""Paints chicken.webp in TextureCraft, from scratch every run.

    python3 paint_chicken.py [port]      # a TextureCraft window with --control <port>

The wing gets lighter coverts whose rounded tips repeat the scallops of the
outline one row higher, over darker flight feathers parting into the notches.
The cream breast gets soft rows of feather scales, the feet a darker line
along each toe, the creases of body, wing, breast and comb a soft baked shade.
Face, beak, wattle and speckles stay as they are. Numbers mirror
build_chicken.py.
"""
import math
import sys

from paint_goose import FrontPainter
from paintkit import tone

WING = {"centre": (0.23, -0.55), "front": (0.09, -0.54), "tip": (0.41, -0.49), "radii": (0.12, 0.05)}
SCALLOPS = [(0.16, -0.62, 0.064), (0.27, -0.615, 0.06), (0.37, -0.57, 0.052)]
BREAST_PATCH = {"centre": (-0.19, -0.62), "egg": (0.14, 0.18)}
FEET = [(-0.14, -0.88, 1.16, -10), (0.18, -0.89, 1.12, 8)]
FOOT_R = 0.11
TOES = [(-0.5, -0.42), (0.0, -0.58), (0.5, -0.42)]


def spine(t):
    """The wing's teardrop: the middle (x, y) and radius at `t` from front (0) to tip (1)."""
    (fx, fy), (tx, ty) = WING["front"], WING["tip"]
    big, small = WING["radii"]
    return fx + (tx - fx) * t, fy + (ty - fy) * t + 0.03 * math.sin(math.pi * t), big + (small - big) * t**0.8


def scale(cx, cy, rx, ry):
    """The lower half of an ellipse: the rounded tip of one feather."""
    return [(cx + rx * math.cos(a), cy + ry * math.sin(a)) for a in (math.pi * (1.05 + 0.9 * n / 10) for n in range(11))]


def paint(port):
    p = FrontPainter("chicken", port)
    body = p.named("Huhnbraun")[0]
    wing = p.named("Huhnflügel")[0]
    breast = p.named("Huhnbauch__chicken_breast")[0]
    orange = p.named("Huhnorange")[0]
    p.shade(0.35, parts=[body, wing, breast, p.named("Huhnkamm")[0]])

    # Wing: the coverts lighter above a row of rounded tips, the flight feathers below stay dark.
    rows = [(cx - 0.035, cy + 0.075, r) for cx, cy, r in [(0.1, -0.56, 0.08), *SCALLOPS]]
    tips = [point for cx, cy, r in rows for point in scale(cx, cy, 0.95 * r, 0.8 * r)]
    top = [(x, y + r) for x, y, r in (spine(t) for t in (1 - n / 12 for n in range(13)))]
    p.layer("coverts", [wing])
    p.area(wing, tips + top + [(WING["front"][0] - WING["radii"][0], WING["front"][1])], tone(1.45), inside=WING["centre"])
    p.layer("feather lines", [wing])
    for cx, cy, r in rows:
        p.line(wing, scale(cx, cy, 0.95 * r, 0.8 * r), tone(1.75), 0.011)
    for (ax, ay), (bx, by) in [((0.215, -0.59), (0.215, -0.645)), ((0.325, -0.56), (0.33, -0.6))]:
        p.line(wing, [(ax, ay), (bx, by)], tone(1.75), 0.01)

    # Breast: soft rows of feather scales, offset row by row.
    p.layer("breast feathers", [breast])
    (ex, ey), (rx, ry) = BREAST_PATCH["centre"], BREAST_PATCH["egg"]
    for row, y in enumerate((0.45, 0.15, -0.15, -0.45)):
        across = math.sqrt(max(0.0, 1 - y * y)) * rx * 0.75
        count = 3 if row % 2 else 2
        for n in range(count):
            x = ex - across + 2 * across * (n + 0.5) / count
            p.line(breast, scale(x, ey + y * ry, 0.034, 0.024), tone(0.74), 0.01)

    # Die kurzen Stiche folgen der Ei-Form der eingesetzten Brust.
    p.layer("Bogennaht", [breast])
    for index in range(18):
        angles = [math.tau * (index + step) / 18 for step in (0, 0.28, 0.56)]
        points = [(ex + 0.88 * rx * math.cos(a) * (1 - 0.08 * math.sin(a)), ey + 0.88 * ry * math.sin(a)) for a in angles]
        p.line(breast, points, tone(0.58), 0.011)

    # Feet: a darker line from the heel along each toe.
    p.layer("feet", [orange])
    for x, y, _, roll in FEET:
        r = math.radians(roll)
        at = lambda u, v: (x + FOOT_R * (u * math.cos(r) - v * math.sin(r)), y + FOOT_R * 0.95 * (u * math.sin(r) + v * math.cos(r)))
        for u, v in TOES:
            p.line(orange, [at(0.12 * u, 0.1), at(0.7 * u, 0.7 * v)], tone(0.72), 0.01)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7911)
