"""Paints bandana.webp in TextureCraft, from scratch every run.

    python3 paint_bandana.py [port]      # a TextureCraft window with --control <port>

Cloth, tails, dots, band and knot get a soft cotton weave, and a row of light stitches runs inside
the cream hem along both lower edges. Cloth, tails and band are tinted: greys only. Numbers mirror
build_bandana.py.
"""
import math
import sys

from paintkit import Painter, tone

BODY_PROFILE = [(0.86, -0.55), (0.83, -0.33), (0.75, -0.14), (0.6, 0.02), (0.4, 0.11), (0.18, 0.15)]
BODY_DEPTH = 0.8
# The cloth's top corners and point (see CLOTH, CORNER_Y), and how far inside its edge the stitches run.
CORNER, TIP = (0.5, 0.02), (0.0, -0.34)
INSET = 0.034


def front(x, y, lift=0.04):
    """A point a little in front of the body at (x, y): it snaps onto the cloth."""
    (r0, y0), (r1, y1) = next((a, b) for a, b in zip(BODY_PROFILE, BODY_PROFILE[1:]) if a[1] <= y <= b[1])
    r = r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return (x, y, BODY_DEPTH * math.sqrt(max(r * r - x * x, 0.0)) + lift)


def hem_line():
    """The stitches' path (x, y): down the left edge, round the point, up the right, `INSET` inside."""
    dx, dy = TIP[0] - CORNER[0], TIP[1] - CORNER[1]
    length = math.hypot(dx, dy)
    d, n = (dx / length, dy / length), (-dy / length, dx / length)
    n = (-abs(n[0]), abs(n[1]))  # inwards: towards the middle and up
    start = (CORNER[0] + n[0] * INSET, CORNER[1] + n[1] * INSET)
    reach = start[0] / -d[0]
    right = [(start[0] + d[0] * reach * t, start[1] + d[1] * reach * t) for t in (0.18, 0.4, 0.6, 0.8, 0.93)]
    bottom = (0.0, start[1] + d[1] * reach + 0.012)
    left = [(-x, y) for x, y in reversed(right)]
    return left + [bottom] + right


def dashes(points, dash, gap):
    """Cuts a polyline into dashes `dash` long with `gap` between them."""
    dense = [points[0]]
    for a, b in zip(points, points[1:]):
        count = max(1, int(math.dist(a, b) / 0.004))
        dense += [tuple(a[i] + (b[i] - a[i]) * n / count for i in range(len(a))) for n in range(1, count + 1)]
    run, travelled, out = [dense[0]], 0.0, []
    for a, b in zip(dense, dense[1:]):
        travelled += math.dist(a, b)
        if travelled % (dash + gap) < dash:
            run.append(b)
        elif len(run) > 1:
            out.append(run)
            run = []
        else:
            run = [b]
    return out + ([run] if len(run) > 1 else [])


def paint(port):
    p = Painter("bandana", port)
    cloth = p.named("Halstuchrot__bandana_cloth")
    tails = p.named("Halstuchrot__bandana_tails")
    dots = p.named("Halstuchpunkte")
    band = p.named("Halstuchband")
    p.shade(0.58)
    p.tile("fabric", cloth + tails + dots + band, scale=3.5, opacity=0.62)

    p.layer("hem stitches", cloth)
    line = [front(x, y) for x, y in hem_line()]
    p.stroke(cloth[0], line, tone(0.7), 0.021, opacity=65, hardness=30)
    for dash in dashes(line, 0.026, 0.016):
        p.stroke(cloth[0], dash, tone(1.58), 0.012)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7913)
