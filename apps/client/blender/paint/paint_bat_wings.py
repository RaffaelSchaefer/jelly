"""Paints bat-wings.webp in TextureCraft, from scratch every run.

    python3 paint_bat_wings.py [port]      # a TextureCraft window with --control <port>

The membrane gets its finger bones as lighter lines from the wrist out to the points between the
scallops, soft creases of skin between them and a darker margin round its edge. The frame is
left as it is: it is so dark that a lighter arm bone on it does not show. All parts are tinted:
greys only. Numbers mirror build_bat_wings.py (right side, mirrored to the left).
"""
import math
import sys

from paintkit import Painter, tone

# Where the fingers spread from (just inside the wrist) and where they end, inside the panel's
# points between the scallops (POINTS and TIP in build_bat_wings.py, less the panel's inset).
WRIST = (0.99, 0.55)
FINGERS = [(1.255, 0.42), (1.075, 0.15), (0.875, 0.05)]
# The panel's outline is found from its vertices round this point (PANEL["centre"]), which sees
# all of it; its darker margin runs `MARGIN` inside it.
CENTRE = (0.95, 0.3)
MARGIN = 0.03
# Points a little in front of the panel's front (z 0.09..0.11) snap onto it.
FRONT = 0.2

BONE = tone(1.58)
CREASE = tone(0.59)
EDGE = tone(0.62)


def at(x, y, side):
    return (side * x, y, FRONT)


class BatPainter(Painter):
    def outline(self, part, centre, bins=72):
        """The 2D outline of a flat part on the right side: per angle round `centre` (which must see
        all of it) its farthest vertex, as (angle, radius) sorted by angle."""
        far = {}
        for x, y, _ in self.parts[part]["positions"]:
            if x <= 0:
                continue
            angle, radius = math.atan2(y - centre[1], x - centre[0]), math.hypot(x - centre[0], y - centre[1])
            key = int((angle + math.pi) / (2 * math.pi) * bins) % bins
            if radius > far.get(key, (0, 0))[1]:
                far[key] = (angle, radius)
        return [far[key] for key in sorted(far)]


def ring(outline, offset):
    """Points of `outline` moved `offset` out from `CENTRE` (negative: in)."""
    return [(CENTRE[0] + (radius + offset) * math.cos(angle), CENTRE[1] + (radius + offset) * math.sin(angle)) for angle, radius in outline]


def paint(port):
    p = BatPainter("bat-wings", port)
    panel = p.named("Fledermaushaut")[0]
    outline = p.outline(panel, CENTRE)
    p.pattern("Flughaut", "noise", [panel], low=tone(0.92), high=tone(1.08), scale=22)
    p.shade(0.46)

    for side in (1, -1):
        # A darker margin round the membrane, scallops and all, and soft creases between the bones.
        p.layer(f"membrane shade {side}", [panel])
        edge = ring(outline, -MARGIN)
        p.stroke(panel, [at(x, y, side) for x, y in [*edge, edge[0]]], EDGE, 0.06, opacity=70, hardness=0)
        for a, b in zip(FINGERS, FINGERS[1:]):
            middle = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            end = (WRIST[0] + 0.62 * (middle[0] - WRIST[0]), WRIST[1] + 0.62 * (middle[1] - WRIST[1]))
            p.stroke(panel, [at(*WRIST, side), at(*end, side)], CREASE, 0.03, opacity=65, hardness=0)

        # The finger bones, from the wrist out to the points.
        p.layer(f"bones {side}", [panel])
        for finger in FINGERS:
            line = [at(*WRIST, side), at(*finger, side)]
            p.stroke(panel, line, BONE, 0.042, opacity=55, hardness=20)
            p.stroke(panel, line, BONE, 0.016)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7916)
