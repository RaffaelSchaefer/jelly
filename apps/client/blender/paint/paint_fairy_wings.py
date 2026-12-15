"""Paints fairy-wings.webp in TextureCraft, from scratch every run.

    python3 paint_fairy_wings.py [port]      # a TextureCraft window with --control <port>

The light felt patches get a soft shade at the root that brightens towards the round tips, and a
fan of darker veins from the root out into each lobe. Wing and patch are tinted: greys only. The
sparkles stay as they are. Numbers mirror build_fairy_wings.py (right side, mirrored to the left).
"""
import math
import sys

from paintkit import Painter, tone

# The lobes' round ends (x, y, radius) and the root, from UPPER, LOWER in build_fairy_wings.py.
UPPER_END = (1.08, 0.49, 0.3)
LOWER_END = (0.94, -0.025, 0.125)
ROOT = (0.64, 0.07)
# Dicht vor der gewölbten Fläche bleiben, damit die Projektion auch die Außenkante trifft.
FRONT = 0.2
# The veins of the upper lobe end at these angles (degrees round its end's centre), `REACH` out.
UPPER_VEINS = [118, 70, 22]
REACH = 0.195
# The margin vein runs round the upper lobe between these angles, `REACH` out.
MARGIN = (165, -40)
VEIN = tone(0.46)


def at(x, y, side):
    return (side * x, y, FRONT)


def vein(start, end, bow, side, count=10):
    """A gently bowed line from `start` to `end`: its middle is pushed `bow` to the left of it."""
    (x0, y0), (x1, y1) = start, end
    length = math.hypot(x1 - x0, y1 - y0)
    nx, ny = -(y1 - y0) / length, (x1 - x0) / length
    points = []
    for k in range(count + 1):
        t = k / count
        lift = bow * 4 * t * (1 - t)
        points.append(at(x0 + (x1 - x0) * t + nx * lift, y0 + (y1 - y0) * t + ny * lift, side))
    return points


def paint(port):
    p = Painter("fairy-wings", port)
    wing = p.named("Feenflügellila")[0]
    panel = p.named("Feenflügelhell")[0]
    p.tile("fabric", [panel], scale=4.0, opacity=0.44)
    p.shade(0.51)

    cx, cy, _ = UPPER_END
    lx, ly, _ = LOWER_END
    for side in (1, -1):
        # A soft shade where the patch leaves the root, a soft glow out at the round tips.
        p.layer(f"patch light {side}", [panel])
        for end in ((0.78, 0.24), (0.76, 0.02)):
            p.stroke(panel, [at(*ROOT, side), at(*end, side)], tone(0.72), 0.18, opacity=60, hardness=0)
        p.dot(panel, at(cx + 0.04, cy + 0.04, side), tone(1.4), 0.3, opacity=70, hardness=0)
        p.dot(panel, at(lx + 0.02, ly, side), tone(1.3), 0.12, opacity=60, hardness=0)

        # Veins: a fan from the root into the upper lobe that meets a vein round its margin, and
        # one down the middle of the lower lobe.
        p.layer(f"veins {side}", [panel])
        for angle in UPPER_VEINS:
            a = math.radians(angle)
            end = (cx + REACH * math.cos(a), cy + REACH * math.sin(a))
            line = vein((0.72, 0.14), end, 0.035 * (1 if angle > 60 else -1), side)
            p.stroke(panel, line[:5], VEIN, 0.021)
            p.stroke(panel, line[4:8], VEIN, 0.015)
            p.stroke(panel, line[7:], VEIN, 0.01)
        arc = [math.radians(MARGIN[0] + (MARGIN[1] - MARGIN[0]) * k / 40) for k in range(41)]
        p.stroke(panel, [at(cx + REACH * math.cos(a), cy + REACH * math.sin(a), side) for a in arc], VEIN, 0.014)
        p.stroke(panel, vein((0.7, 0.05), (lx + 0.04, ly + 0.003), 0.012, side), VEIN, 0.014)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7916)
