"""Paints cat-ears.webp in TextureCraft, from scratch every run.

    python3 paint_cat_ears.py [port]      # a TextureCraft window with --control <port>

The fur darkens softly toward the tip like a cat's ear, the pink
lining deepens toward the bowl's floor, the pale tuft gets a soft line along each lock so it reads
as strands. Fur and tuft take the wearer's colour: greys only. Numbers mirror build_cat_ears.py.
"""
import math
import sys

from paintkit import Painter, tone

HEAD_R, HEAD_Y = 0.62, 0.66
SEAT = {"rise": 50, "lean": 62}
FOOT = (HEAD_R * math.cos(math.radians(SEAT["rise"])), HEAD_Y + HEAD_R * math.sin(math.radians(SEAT["rise"])))
UP = (math.cos(math.radians(SEAT["lean"])), math.sin(math.radians(SEAT["lean"])))
ACROSS = (UP[1], -UP[0])
OUTLINE = [(0.225, -0.18), (0.22, 0.06), (0.17, 0.27), (0.075, 0.415), (0.0, 0.445), (-0.075, 0.39), (-0.155, 0.23), (-0.205, 0.04), (-0.215, -0.18), (0.0, -0.26)]
# The darker tip: soft bands along the top of the outline, the outer one darker.
TIP = [
    ([(0.15, 0.3), (0.07, 0.4), (0.0, 0.43), (-0.07, 0.38), (-0.14, 0.25)], 0.06, 0.78),
    ([(0.09, 0.39), (0.03, 0.45), (-0.04, 0.42)], 0.06, 0.66),
]
LOCKS = [
    [(-0.08, 0.07), (-0.1, 0.16), (-0.09, 0.245)],
    [(-0.06, 0.07), (-0.05, 0.17), (-0.02, 0.26)],
    [(-0.05, 0.07), (0.0, 0.145), (0.055, 0.205)],
    [(-0.04, 0.06), (0.025, 0.095), (0.09, 0.12)],
    [(-0.09, 0.08), (-0.13, 0.155), (-0.15, 0.21)],
    [(-0.07, 0.1), (-0.06, 0.175), (-0.04, 0.215)],
]


class FrontPainter(Painter):
    """A painter that lays 2D points (x, y) onto the frontmost surface of a part, as the camera
    sees it, and checks every point lands on the part."""

    def front(self, part, x, y):
        """The point of `part` that a ray from the front at (x, y) hits first."""
        mesh, best = self.parts[part], None
        for i, j, k in mesh["triangles"]:
            a, b, c = (mesh["positions"][n] for n in (i, j, k))
            det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(det) < 1e-12:
                continue
            u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det
            v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det
            if u < 0 or v < 0 or u + v > 1:
                continue
            z = u * a[2] + v * b[2] + (1 - u - v) * c[2]
            if best is None or z > best:
                best = z
        assert best is not None, f"({x:.3f}, {y:.3f}) misses {part}"
        return (x, y, best)

    def stroke2d(self, part, points, colour, width=0.01, **more):
        """A stroke through screen points (x, y), each laid onto the front of `part`; points that
        miss it are dropped."""
        laid = []
        for x, y in points:
            try:
                laid.append(self.front(part, x, y))
            except AssertionError:
                continue
        if laid:
            self.stroke(part, laid, colour, width, **more)


def ear(across, up, side=1):
    """A screen point (x, y) of an ear's frame; `side` -1 is the mirrored ear."""
    return (side * (FOOT[0] + across * ACROSS[0] + up * UP[0]), FOOT[1] + across * ACROSS[1] + up * UP[1])


def curve(points, count):
    """`count` samples on a Catmull-Rom curve through 2D `points`, ends included."""
    padded = [points[0], *points, points[-1]]
    out = []
    for n in range(count):
        t = n / (count - 1) * (len(points) - 1)
        k = min(int(t), len(points) - 2)
        u = t - k
        p0, p1, p2, p3 = padded[k : k + 4]
        out.append(tuple(0.5 * (2 * p1[i] + (p2[i] - p0[i]) * u + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * u**2 + (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * u**3) for i in range(2)))
    return out


def paint(port):
    p = FrontPainter("cat-ears", port)
    fur = p.named("Katzenfell")[0]
    lining = p.named("Katzenrosa")[0]
    tuft = p.named("Katzenflaum")[0]
    p.shade(0.45)

    for side in (1, -1):
        # A darker tip: a soft band along the top of the outline, inside it.
        p.layer(f"tip {side}", [fur])
        for tip, width, shade in TIP:
            p.stroke2d(fur, [ear(a, u, side) for a, u in curve(tip, 14)], tone(shade), width, hardness=20)
        # The lining deepens toward the bowl's floor.
        p.layer(f"lining {side}", [lining])
        p.stroke2d(lining, [ear(0.0, 0.2 + 0.08 * t, side) for t in (-1, 0, 1)], tone(0.8), 0.09, hardness=0, opacity=70)
        # One soft line along each lock of the tuft.
        p.layer(f"tuft {side}", [tuft])
        for lock in LOCKS:
            p.stroke2d(tuft, [ear(a, u, side) for a, u in curve(lock, 8)[1:]], tone(0.8), 0.01, hardness=40)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7912)
