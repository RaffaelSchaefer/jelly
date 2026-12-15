"""Paints kitten.webp in TextureCraft, from scratch every run.

    python3 paint_kitten.py [port]      # a TextureCraft window with --control <port>

The fur gets a paler muzzle round nose and mouth, tabby stripes on the sides
of the head and the flanks that answer the stripes on forehead and tail, and
the front paws a line between their toes, the creases of fur, bib and stripes
a soft baked shade. The fur is tinted: greys only. Eyes, nose, mouth, ears,
collar and bell stay as they are. Numbers mirror build_kitten.py.
"""
import math
import sys

from paint_goose import FrontPainter
from paintkit import tone

PAWS = {"at": (0.11, -0.88), "size": (0.085, 0.07)}


def mirrored(points):
    return [points, [(-x, y) for x, y in points]]


def spindle(line, width):
    """A stripe round a polyline of (x, y), `width` wide in its middle and pointed at both ends."""
    left, right = [], []
    for n, (a, b) in enumerate(zip(line, line[1:] + [line[-1]])):
        a0 = line[n - 1] if n == len(line) - 1 else a
        dx, dy = b[0] - a0[0], b[1] - a0[1]
        length = math.hypot(dx, dy) or 1.0
        half = 0.5 * width * math.sin(math.pi * n / (len(line) - 1)) ** 0.7
        left.append((a[0] - dy / length * half, a[1] + dx / length * half))
        right.append((a[0] + dy / length * half, a[1] - dx / length * half))
    return left + right[::-1]


def curve(points, count=9):
    """A quadratic curve through three points (x, y), as `count` points."""
    (ax, ay), (bx, by), (cx, cy) = points
    return [((1 - t) ** 2 * ax + 2 * t * (1 - t) * bx + t * t * cx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * by + t * t * cy) for t in (n / (count - 1) for n in range(count))]


def paint(port):
    p = FrontPainter("kitten", port)
    fur = p.named("Kätzchenfell")[0]
    p.shade(0.35, parts=[fur, *p.named("Kätzchenbauch", "Kätzchenstreifen")])

    # Die Glocke wirft einen weichen Schatten auf das Lätzchen.
    bib = p.named("Kätzchenbauch__kitten_bib")[0]
    p.layer("Glöckchenschatten", [bib])
    p.dot(bib, p.front(bib, 0, -0.677), tone(0.54), 0.145, hardness=8)

    # A paler muzzle: two soft round pads either side below the nose, the mouth lies on them.
    p.layer("muzzle", [fur])
    for side in (1, -1):
        p.dot(fur, p.front(fur, side * 0.048, -0.392), tone(1.45), 0.1, hardness=40)
    p.dot(fur, p.front(fur, 0.0, -0.425), tone(1.45), 0.07, hardness=40)

    # Tabby: two stripes on each side of the head, reaching in from behind the cheeks.
    p.layer("head stripes", [fur])
    for row, (y, length) in enumerate([(-0.2, 0.085), (-0.26, 0.07)]):
        for line in mirrored([(0.375, y - 0.015), (0.375 - length * 0.55, y), (0.375 - length, y + 0.012)]):
            stripe = curve(line)
            p.area(fur, spindle(stripe, 0.03 - 0.005 * row), tone(0.62), inside=stripe[4])

    # Tabby: two stripes curving round each flank, beside the bib.
    p.layer("flank stripes", [fur])
    for y in (-0.66, -0.76):
        for line in mirrored([(0.285, y + 0.02), (0.235, y), (0.19, y - 0.012)]):
            stripe = curve(line)
            p.area(fur, spindle(stripe, 0.026), tone(0.62), inside=stripe[4])

    # Front paws: two lines part three toes at the bottom of each.
    p.layer("toes", [fur])
    (px, py), (rx, ry) = PAWS["at"], PAWS["size"]
    for side in (1, -1):
        for across in (-0.3, 0.3):
            x = side * px + across * rx
            p.line(fur, [(x, py - 0.25 * ry), (x, py - 0.85 * ry)], tone(0.66), 0.011)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7911)
