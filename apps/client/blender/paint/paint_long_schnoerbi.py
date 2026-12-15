"""Paints long-schnoerbi.webp in TextureCraft, from scratch every run.

    python3 paint_long_schnoerbi.py [port]      # a TextureCraft window with --control <port>

The fur gets a plush toy's markings along the long body: a paler belly along
its underside, a darker stripe down its back, both from the neck to the feet,
and a stitched seam where belly and flank meet; the creases of fur and cream
tuft, paws and feet get a soft baked shade. The fur is tinted: greys only.
The hearts carry a stitched hem. Numbers mirror build_long_schnoerbi.py.
"""
import math
import sys

from paint_goose import FrontPainter
from paintkit import tone

SPINE = [
    (-1.36, -0.14), (-1.14, -0.42), (-0.92, -0.56), (-0.45, -0.64), (0.0, -0.66), (0.45, -0.64),
    (0.92, -0.56), (1.18, -0.63), (1.36, -0.76), (1.46, -0.93),
]


def catmull(points, per=12):
    """A Catmull-Rom curve through `points` (x, y), `per` samples between two of them."""
    padded = [points[0], *points, points[-1]]
    out = []
    for p0, p1, p2, p3 in zip(padded, padded[1:], padded[2:], padded[3:]):
        for n in range(per):
            t = n / per
            out.append(tuple(0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t**3) for a, b, c, d in zip(p0, p1, p2, p3)))
    return out + [points[-1]]


def side_line(offset, start, end):
    """The spine from `start` to `end` (shares of its samples), moved `offset` along its normal:
    positive towards the back (up), negative towards the belly."""
    dense = catmull(SPINE)
    out = []
    for k in range(int(start * (len(dense) - 1)), int(end * (len(dense) - 1)) + 1):
        a, b = dense[max(k - 1, 0)], dense[min(k + 1, len(dense) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = math.hypot(dx, dy) or 1.0
        out.append((dense[k][0] - dy / length * offset, dense[k][1] + dx / length * offset))
    return out


def dashes(points, dash, gap):
    """Cuts a polyline into dashes `dash` long with `gap` between them."""
    out, run, travelled = [], [points[0]], 0.0
    for a, b in zip(points, points[1:]):
        count = max(1, int(math.dist(a, b) / 0.004))
        for n in range(1, count + 1):
            point = (a[0] + (b[0] - a[0]) * n / count, a[1] + (b[1] - a[1]) * n / count)
            travelled += math.dist(a, b) / count
            if travelled % (dash + gap) < dash:
                run.append(point)
            else:
                if len(run) > 1:
                    out.append(run)
                run = [point]
    return out + ([run] if len(run) > 1 else [])


def paint(port):
    p = FrontPainter("long-schnoerbi", port)
    fur = p.named("Schnörbipink")[0]
    p.shade(0.3, parts=[fur, p.named("Buschcreme")[0]])

    # A paler belly along the underside, from the neck to the feet.
    p.layer("belly", [fur])
    p.line(fur, side_line(-0.2, 0.15, 0.93), tone(1.4), 0.085, hardness=85)

    # A darker stripe down the back.
    p.layer("back", [fur])
    p.line(fur, side_line(0.205, 0.16, 0.9), tone(0.78), 0.06, hardness=60)

    # The seam where belly and flank meet: small stitches just above the pale belly.
    p.layer("seam", [fur])
    for dash in dashes(side_line(-0.145, 0.17, 0.9), 0.03, 0.02):
        p.line(fur, dash, tone(0.64), 0.012)
    # Jedes Herz ist ein eigenes Stück Filz. Die Ringe des Abzeichens werden beim
    # Export geteilt. Aus den Abständen auf der x-Achse gewinnen wir die Gruppen wieder.
    for heart in p.named("Herzlila", "Herzmint", "Herzgelb"):
        p.layer("Filzstiche", [heart])
        patches = []
        for point in sorted(p.parts[heart]["positions"]):
            if not patches or point[0] - patches[-1][-1][0] > 0.12:
                patches.append([])
            patches[-1].append(point)
        for patch in patches:
            cx, cy = [(min(axis) + max(axis)) / 2 for axis in list(zip(*patch))[:2]]
            for angle in (0.4, 1.15, 2.0, 2.75, 3.65, 4.35, 5.1, 5.8):
                edge = max(patch, key=lambda pt: (pt[0] - cx) * math.cos(angle) + (pt[1] - cy) * math.sin(angle))
                thread = [(cx + t * (edge[0] - cx), cy + t * (edge[1] - cy)) for t in (0.62, 0.84)]
                p.line(heart, thread, tone(1.76), 0.009)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7911)
