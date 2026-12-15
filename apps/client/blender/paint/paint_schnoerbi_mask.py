"""Paints schnoerbi-mask.webp in TextureCraft, from scratch every run.

    python3 paint_schnoerbi_mask.py [port]      # a TextureCraft window with --control <port>

The gold plate gets its edges: a darker rim round each eye hole and a groove
along the outer edge of both loops, which ends where they merge. Plate and
brows get a soft baked shade in their creases; it also darkens the crease
where both loops meet in the middle. Beak and blush stay as they are. Numbers
mirror build_schnoerbi_mask.py.
"""
import math
import sys

from paint_goose import FrontPainter
from paintkit import tone

EYE = (0.19, 0.66)
HOLE = {"rx": 0.12, "ry": 0.13}
OUTER = {"rx": 0.235, "up": 0.215, "down": 0.19}


def ring(side, inset, start=0.0, end=2 * math.pi, count=48):
    """Points round the +x or -x loop, `inset` in from its outer edge (negative: out from the hole)."""
    ex, ey = side * EYE[0], EYE[1]
    out = []
    for n in range(count + 1):
        t = start + (end - start) * n / count
        c, s = math.cos(t), math.sin(t)
        if inset >= 0:
            rx, ry = OUTER["rx"] - inset, (OUTER["up"] if s > 0 else OUTER["down"]) - inset
        else:
            rx, ry = HOLE["rx"] - inset, HOLE["ry"] - inset
        out.append((ex + side * rx * c, ey + ry * s))
    return out


def paint(port):
    p = FrontPainter("schnoerbi-mask", port)
    plate = p.named("Maskengold")[0]
    p.shade(0.55, parts=[plate, p.named("Buschcreme")[0]])

    # A darker rim round each eye hole.
    p.layer("eye rims", [plate])
    for side in (1, -1):
        p.line(plate, ring(side, -0.016), tone(0.58), 0.015)

    # A groove along the outer edge, cut off where the loops merge in the middle.
    p.layer("groove", [plate])
    for side in (1, -1):
        points = [point for point in ring(side, 0.032, -math.pi * 0.62, math.pi * 0.72, 64)]
        groove = [point for point in points if side * point[0] > 0.035]
        p.line(plate, groove, tone(0.65), 0.008)
        p.line(plate, groove[4:-4], tone(0.57), 0.014)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7911)
