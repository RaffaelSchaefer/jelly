"""Paints cat-tail.webp in TextureCraft, from scratch every run.

    python3 paint_cat_tail.py [port]      # a TextureCraft window with --control <port>

The tabby goes on: the model has three stripes as parts of their own, the picture adds one more on
each side of them in the same spacing and the same darker shade, one near the root where the tail
leaves the body and one between the last stripe and the pale tip. Each is a whole ring round the
tube. The fur takes the wearer's colour: greys only. Numbers mirror build_cat_tail.py.
"""
import math
import sys

from paintkit import Painter, tone

LINE = [(0.5, -0.72), (0.8, -0.86), (1.1, -0.84), (1.33, -0.66), (1.43, -0.4), (1.42, -0.13), (1.31, 0.06), (1.13, 0.12), (1.02, 0.05)]
RADIUS = [(0.0, 0.085), (0.3, 0.1), (0.6, 0.108), (0.84, 0.118), (1.0, 0.1)]
Z, FLAT = -0.02, 0.85
# The stripes of the model are (0.3, 0.355), (0.43, 0.485), (0.56, 0.615) of the length, in the
# shade 0.72 of the wearer's colour. The painted ones keep their width and spacing.
STRIPES = [(0.17, 0.225), (0.69, 0.745)]
# The modelled stripes are 0.45 of the fur in linear light in their own colours, but 0.72 once the
# wearer picks a colour (toon.vert.glsl multiplies it in linear light). A grey in between sits
# close to both.
SHADE = 0.58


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


def along(share):
    """The centre, the unit tangent in the plane and the radius at `share` of the tail's length."""
    samples = curve(LINE, 961)
    k = min(round(share * 960), 959)
    (x0, y0), (x1, y1) = samples[k], samples[k + 1]
    length = math.hypot(x1 - x0, y1 - y0)
    radius = next(r0 + (r1 - r0) * (share - s0) / (s1 - s0) for (s0, r0), (s1, r1) in zip(RADIUS, RADIUS[1:]) if s0 <= share <= s1)
    return (x0, y0), ((x1 - x0) / length, (y1 - y0) / length), radius


def ring(share, out=1.15, count=28):
    """A closed ring of points round the tube at `share`, a little outside its surface."""
    (x, y), (tx, ty), r = along(share)
    nx, ny = -ty, tx
    return [(x + nx * out * r * math.cos(a), y + ny * out * r * math.cos(a), Z + out * r * FLAT * math.sin(a)) for a in (2 * math.pi * k / count for k in range(count + 1))]


def paint(port):
    p = Painter("cat-tail", port)
    fur = p.named("Schwanzfell")[0]
    p.shade(0.35)

    # Each painted stripe as rings across its width, so it fills like the modelled ones; the outer
    # rings reach the tufts that stand out of the outline.
    for n, (low, high) in enumerate(STRIPES):
        p.layer(f"stripe {n}", [fur])
        steps = 6
        for out in (1.0, 1.3):
            for k in range(steps + 1):
                p.stroke(fur, ring(low + (high - low) * k / steps, out), tone(SHADE), 0.035, step=0.006)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7912)
