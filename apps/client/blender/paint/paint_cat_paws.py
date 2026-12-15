"""Paints cat-paws.webp in TextureCraft, from scratch every run.

    python3 paint_cat_paws.py [port]      # a TextureCraft window with --control <port>

One paw round the origin, drawn on both hands. The fur gets a short dark groove between each two
toes, so the toes read as separate even at small size; the pink beans get a soft darker ring just
inside their rim, so they read as cushions. The fur takes the wearer's colour: greys only. Numbers
mirror build_cat_paws.py.
"""
import math
import sys

from paintkit import Painter, tone

TOES = [36, 72, 108, 144]
TOE_REACH = [0.222, 0.242, 0.242, 0.222]
BEAN, BEAN_DROP = (0.041, 0.048), 0.014
PAD = {"centre": (0.0, -0.115), "circles": [(0.0, -0.082, 0.078), (-0.063, -0.135, 0.051), (0.0, -0.148, 0.055), (0.063, -0.135, 0.051)]}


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


def arc(angle, reach):
    """A screen point at `angle` degrees round the palm's centre, `reach` from it."""
    a = math.radians(angle)
    return (reach * math.cos(a), -0.02 + reach * math.sin(a))


def pad_rim(inset):
    """The outline of the big pad (a union of circles), each circle shrunk by `inset`, as runs of
    screen points: the parts of each ring that lie outside every other ring."""
    runs = []
    for n, (x, y, r) in enumerate(PAD["circles"]):
        run = []
        for k in range(49):
            t = 2 * math.pi * k / 48
            px, py = x + inset * r * math.cos(t), y + inset * r * math.sin(t)
            if all(math.dist((px, py), (ox, oy)) > inset * orad for m, (ox, oy, orad) in enumerate(PAD["circles"]) if m != n):
                run.append((px, py))
            elif len(run) > 1:
                runs.append(run)
                run = []
            else:
                run = []
        runs += [run] if len(run) > 1 else []
    return runs


def paint(port):
    p = FrontPainter("cat-paws", port)
    fur = p.named("Pfotenfell")[0]
    beans = p.named("Pfotenrosa")[0]
    p.shade(0.45)

    # A groove between each two toes, from the outline in toward the palm, tapering.
    p.layer("toe grooves", [fur])
    for left, right in zip(TOES, TOES[1:]):
        middle = (left + right) / 2
        p.stroke2d(fur, [arc(middle, r) for r in (0.275, 0.26, 0.24, 0.215)], tone(0.55), 0.022, hardness=60, step=0.004)
        p.stroke2d(fur, [arc(middle, r) for r in (0.225, 0.2, 0.175)], tone(0.64), 0.013, hardness=60, step=0.004)

    # The beans deepen toward their rim, so they read as cushions: an inset ring round each.
    p.layer("bean rims", [beans])
    for angle, reach in zip(TOES, TOE_REACH):
        x, y = arc(angle, reach)
        ring = [(x + 0.8 * BEAN[0] * math.cos(t), y - BEAN_DROP + 0.8 * BEAN[1] * math.sin(t)) for t in (2 * math.pi * k / 24 for k in range(25))]
        p.stroke2d(beans, ring, tone(0.66), 0.014, hardness=30)
    for run in pad_rim(0.8):
        p.stroke2d(beans, run, tone(0.66), 0.017, hardness=30)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7912)
