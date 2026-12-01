"""Paints nasal-helmet.webp in TextureCraft, from scratch every run.

    python3 paint_nasal_helmet.py [port]      # a TextureCraft window with --control <port>

The skull is hammered into calm lighter and darker fields and riveted together from four plates:
a dark seam with a light lap beside it from the band up to the apex. Its ridge catches a light
line, the band a light edge along top and foot, the nasal a light rim round stem and trefoil.
Numbers mirror build_nasal_helmet.py.
"""
import math
import sys

from paintkit import Painter, tone

HEAD_Y, HEAD_Z, HEAD_R, HEAD_DEPTH = 0.66, 0.2, 0.62, 0.9
A = HEAD_R + 0.035
TIP = 0.895
BETA = math.acos(A / TIP) + math.radians(20)
ARC = (TIP**2 - A**2) / (2 * (A - TIP * math.cos(BETA)))
RIM = {"front": 0.245, "drop": 0.2, "drop_from": 15, "drop_to": 84, "back": 0.36, "rise_from": 86, "rise_to": 165}
BAND = {"height": 0.1, "proud": 0.025}
# Where two plates of the skull meet, degrees from the front.
SEAMS = [-140, -36, 36, 140]


def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def skull_radius(h):
    if h <= A * math.cos(BETA):
        return math.sqrt(max(A * A - h * h, 0.0))
    return max(math.sqrt(max((A + ARC) ** 2 - (h + ARC * math.cos(BETA)) ** 2, 0.0)) - ARC * math.sin(BETA), 0.0)


def rim(phi):
    angle = abs(math.degrees(math.atan2(math.sin(phi), math.cos(phi))))
    down = RIM["drop"] * smoothstep(RIM["drop_from"], RIM["drop_to"], angle)
    return RIM["front"] - down + RIM["back"] * smoothstep(RIM["rise_from"], RIM["rise_to"], angle)


def at(degrees, h, out=0.0):
    """A point on the skull's outline at `degrees` from the front and height `h` over the head's
    centre, `out` beyond it, squashed onto the oval head like the generator does."""
    phi, r = math.radians(degrees), skull_radius(h) + out
    return (r * math.sin(phi), HEAD_Y + h, HEAD_Z + r * math.cos(phi) * HEAD_DEPTH)


def nasal_front(x, y):
    """A point in front of the nasal's face, which snaps onto it."""
    h = y - HEAD_Y
    return (x, y, HEAD_Z + HEAD_DEPTH * math.sqrt(max(A * A - x * x - h * h, 0.0)) + 0.12)


def paint(port):
    p = Painter("nasal-helmet", port)
    skull, nasal = p.named("Helmstahl__nasal_helmet_skull")[0], p.named("Helmstahl__nasal_helmet_nasal")[0]
    band = p.named("Helmband")[0]
    # Hammered steel: broad, calm fields a little lighter or darker, no grain. A pattern covers what
    # lies under it, so it comes before the shade.
    p.pattern("hammered", "voronoi", [skull], low=tone(0.7), high=tone(1.45), scale=4)
    p.shade(0.45)

    # Four plates: a dark seam, the lap of the next plate light beside it.
    p.layer("plate seams", [skull])
    for seam in SEAMS:
        foot = rim(math.radians(seam)) + BAND["height"] + 0.01
        hs = [foot + (TIP - 0.03 - foot) * k / 24 for k in range(25)]
        p.stroke(skull, [at(seam, h, 0.02) for h in hs], tone(0.4), 0.022)
        lap = 6 if seam > 0 else -4
        p.stroke(skull, [at(seam + lap * (1 + 2 * k / 24), h, 0.02) for k, h in enumerate(hs[:-4])], tone(2.0), 0.03)

    # The ridge from the trefoil over the apex to the back catches a light line.
    p.layer("ridge", [skull])
    for side in (0, 180):
        hs = [0.56 + (TIP - 0.04 - 0.56) * k / 20 for k in range(21)] if side == 0 else [rim(math.pi) + BAND["height"] + 0.02 + (TIP - 0.04 - rim(math.pi) - BAND["height"] - 0.02) * k / 20 for k in range(21)]
        p.stroke(skull, [at(side, h, 0.05) for h in hs], tone(2.0), 0.035)

    # The band: a light edge along its top and its foot, all the way round.
    p.layer("band edges", [band])
    for lift, colour in ((BAND["height"] - 0.014, tone(2.0)), (0.014, tone(1.9))):
        ring = [(d, rim(math.radians(d)) + lift) for d in range(-180, 181, 4)]
        p.stroke(band, [at(d, h, BAND["proud"] + 0.03) for d, h in ring], colour, 0.015)

    # The nasal: a light rim inside its edge, down the stem and round each lobe of the trefoil.
    p.layer("nasal rim", [nasal])
    for side in (-1, 1):
        stem = [(side * (0.055 - 0.014 - (0.013 * k / 10)), 0.6 + (1.06 - 0.6) * k / 10) for k in range(11)]
        p.stroke(nasal, [nasal_front(x, y) for x, y in stem], tone(1.9), 0.014)
    for cx, cy, radius, start, end in [(0.0, 1.135, 0.04, -40, 220), (-0.062, 1.066, 0.038, 30, 300), (0.062, 1.066, 0.038, -120, 150)]:
        arc = [math.radians(start + (end - start) * k / 20) for k in range(21)]
        p.stroke(nasal, [nasal_front(cx + radius * math.cos(a), cy + radius * math.sin(a)) for a in arc], tone(1.9), 0.014)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7914)
