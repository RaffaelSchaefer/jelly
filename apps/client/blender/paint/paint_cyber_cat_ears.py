"""Paints cyber-cat-ears.webp in TextureCraft, from scratch every run.

    python3 paint_cyber_cat_ears.py [port]      # a TextureCraft window with --control <port>

The lighter inner plate is cut into panels by a few seams, dark grooves, and a baked shade
deepens the steps between the layers. The dark outer plate stays as it is: even the brightest tone
(twice its colour) leaves #1d212e nearly black, a bevel line there did not show. Panel, halo, strip
and lights are neon and ignore the picture. Plates are not tinted.
Numbers mirror build_cyber_cat_ears.py.
"""
import math
import sys

from paintkit import Painter, tone

HEAD_R, HEAD_Y = 0.62, 0.66
SEAT = {"rise": 54, "lean": 64}
FOOT = (HEAD_R * math.cos(math.radians(SEAT["rise"])), HEAD_Y + HEAD_R * math.sin(math.radians(SEAT["rise"])))
UP = (math.cos(math.radians(SEAT["lean"])), math.sin(math.radians(SEAT["lean"])))
ACROSS = (UP[1], -UP[0])
# The seams on the inner plate as (across, up) from, to, where it shows round the halo: one across
# the foot with two joints down from it, one from the halo out to the notch, one out to the step.
SEAMS = [
    ((-0.16, 0.055), (0.165, 0.055)),
    ((0.11, 0.055), (0.11, -0.03)),
    ((-0.07, 0.055), (-0.07, -0.03)),
    ((0.115, 0.115), (0.152, 0.152)),
    ((-0.098, 0.228), (-0.13, 0.232)),
]

class FrontPainter(Painter):
    """A painter that lays 2D points (x, y) onto the frontmost surface of a part, as the camera
    sees it."""

    def front(self, part, x, y):
        """The point of `part` that a ray from the front at (x, y) hits first, or None."""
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
            best = z if best is None or z > best else best
        return None if best is None else (x, y, best)

    def stroke2d(self, part, points, colour, width=0.01, **more):
        """A stroke through screen points (x, y), each laid onto the front of `part`; it breaks
        where points miss the part (it lies behind another)."""
        run = []
        for x, y in points:
            hit = self.front(part, x, y)
            if hit:
                run.append(hit)
            elif run:
                self.stroke(part, run, colour, width, **more)
                run = []
        if run:
            self.stroke(part, run, colour, width, **more)


def ear(across, up, side=1):
    """A screen point (x, y) of an ear's frame; `side` -1 is the mirrored ear."""
    return (side * (FOOT[0] + across * ACROSS[0] + up * UP[0]), FOOT[1] + across * ACROSS[1] + up * UP[1])


def dense(points, step=0.01):
    """Points every `step` along the polyline."""
    out = [points[0]]
    for a, b in zip(points, points[1:]):
        count = max(1, int(math.dist(a, b) / step))
        out += [(a[0] + (b[0] - a[0]) * n / count, a[1] + (b[1] - a[1]) * n / count) for n in range(1, count + 1)]
    return out


def paint(port):
    p = FrontPainter("cyber-cat-ears", port)
    inner = p.named("Cybergrau")[0]
    p.shade(0.4)

    for side in (1, -1):
        # Seams on the inner plate: dark grooves, no light lip (that would be baked light).
        p.layer(f"seams {side}", [inner])
        for start, end in SEAMS:
            line = dense([start, end], 0.006)
            p.stroke2d(inner, [ear(a, u, side) for a, u in line], tone(0.4), 0.012, step=0.003)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7912)
