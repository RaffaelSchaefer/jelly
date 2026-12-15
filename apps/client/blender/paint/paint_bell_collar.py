"""Paints bell-collar.webp in TextureCraft, from scratch every run.

    python3 paint_bell_collar.py [port]      # a TextureCraft window with --control <port>

The pillow collar gets a soft cotton weave and a row of light stitches round each lobe, inside its
lower edge; the bell the seam where its two halves meet, a darker ring round its middle above the
keyhole. The collar is tinted: greys only. Numbers mirror build_bell_collar.py.
"""
import math
import sys

from paintkit import Painter, tone

LOBE = {"centre": (0.3, 0.065), "size": (0.18, 0.135), "from": -125}
NECK = {"z": 0.455, "y": 0.07, "curve": 6.0, "half": 0.56}
# The bell's centre (chin_y(0) less 0.3 of its radius) and radius; its front comes from the GLB.
BELL_Y, BELL_R = 0.087 - 0.3 * 0.21, 0.21
# The stitches run on an ellipse this share of the lobe's, from `from` to `to` degrees.
STITCH = {"scale": 0.78, "from": -125, "to": 35}


def neck_z(x, y):
    n = NECK
    return (n["z"] + n["curve"] * (y - n["y"]) ** 2) * math.sqrt(max(0.0, 1 - (x / n["half"]) ** 2))


def stitch_line(side):
    """The stitches' path round the lobe on `side` (1 right, -1 left), in front of the pillow."""
    (cx, cy), (rx, ry) = LOBE["centre"], LOBE["size"]
    s = STITCH
    points = []
    for k in range(49):
        a = math.radians(s["from"] + (s["to"] - s["from"]) * k / 48)
        x, y = cx + s["scale"] * rx * math.cos(a), cy + s["scale"] * ry * math.sin(a)
        points.append((side * x, y, neck_z(x, y) + 0.08))
    return points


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
    p = Painter("bell-collar", port)
    collar = p.named("Glöckchenrosa")
    bell = p.named("Glöckchengold")[0]
    p.shade(0.65)
    p.tile("fabric", collar, scale=3.6, opacity=0.64)

    p.layer("collar stitches", collar)
    for side in (1, -1):
        for dash in dashes(stitch_line(side), 0.022, 0.014):
            p.stroke(collar[0], dash, tone(1.55), 0.012)

    # The bell's seam: round its front at the height of its centre, where the GLB's front is deepest.
    front = p.bounds(bell)[1][2]
    centre_z = front - BELL_R
    seam = []
    for k in range(41):
        x = -0.95 * BELL_R + 1.9 * BELL_R * k / 40
        seam.append((x, BELL_Y, centre_z + math.sqrt(BELL_R**2 - x * x) + 0.03))
    p.layer("bell seam", [bell])
    p.stroke(bell, seam, tone(0.57), 0.016, step=0.002)
    lip = [(x, y + 0.013, z) for x, y, z in seam]
    p.stroke(bell, lip, tone(1.35), 0.009, step=0.002)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7913)
