"""Paints nail-sword.webp in TextureCraft, from scratch every run.

    python3 paint_nail_sword.py [port]      # a TextureCraft window with --control <port>

The pale upper facet gets a fuller, a darker groove along the ridge from the guard to the point's
start, and a darker line where its edge is ground. The darker lower facet gets a light ground edge.
Guard and ring step catch light along their long edges, the grip shows its wrapping as light
diagonal turns. The sword lies round the hand's centre, pointing down and out along `AXIS`. Numbers
mirror build_nail_sword.py.
"""
import math
import sys

from paintkit import Painter, tone

AXIS = math.radians(48)
ALONG = (-math.sin(AXIS), -math.cos(AXIS))
ACROSS = (math.cos(AXIS), -math.sin(AXIS))
BLADE = {"start": 0.245, "tip": 0.95, "half": 0.064, "waist": 0.057, "taper": 0.45, "thick": 0.03, "edge": 0.007}
GUARD = {"span": (0.15, 0.21, 0.125), "deep": 0.048}
STEP_RING = {"span": (0.21, 0.255, 0.088), "deep": 0.052}
GRIP = {"from": -0.155, "radius": 0.037}


def at(along, across, z):
    """A point of the sword's frame: `along` its axis from the hand, `across` it (minus is the upper
    side), `z` towards the camera."""
    return (ALONG[0] * along + ACROSS[0] * across, ALONG[1] * along + ACROSS[1] * across, z)


def half_width(along):
    """The blade's half width at `along`: nearly parallel, then the long point."""
    b = BLADE
    waist = b["start"] + (b["tip"] - b["start"]) * b["taper"]
    if along <= waist:
        return b["half"] + (b["waist"] - b["half"]) * (along - b["start"]) / (waist - b["start"])
    return b["waist"] * (b["tip"] - along) / (b["tip"] - waist)


def on_blade(along, across):
    """A point just in front of the blade's face: its facets rise from the edge to the ridge, and a
    point high above them would snap towards the ridge."""
    inward = min(max((half_width(along) - abs(across)) / BLADE["half"], 0.0), 1.0)
    return at(along, across, BLADE["edge"] + (BLADE["thick"] - BLADE["edge"]) * inward + 0.004)


def edge_line(side, inset, start, end, count=30):
    """A line `inset` inside the blade's edge on `side` (-1 upper, 1 lower)."""
    return [on_blade(s, side * max(half_width(s) - inset, 0.004)) for s in (start + (end - start) * k / count for k in range(count + 1))]


def paint(port):
    p = Painter("nail-sword", port)
    blade, facet = p.named("Nagelklinge")[0], p.named("Nagelfacette")[0]
    guard, ring = p.named("Nagelparier")[0], p.named("Nagelkragen__nail_sword_ring")[0]
    grip = p.named("Nagelgriff")[0]
    # Shade only where the hilt's parts meet: on the thin blade the bake comes out ragged.
    p.shade(0.4, parts=[guard, ring, grip, *p.named("Nagelwicklung", "Nagelkragen__nail_sword_pommel")])

    # The fuller along the ridge on the pale facet, and its ground edge.
    p.layer("fuller", [blade])
    p.stroke(blade, [on_blade(s, -0.02) for s in (0.27 + 0.43 * k / 20 for k in range(21))], tone(0.62), 0.016)
    p.stroke(blade, edge_line(-1, 0.03, 0.27, 0.88), tone(0.78), 0.009)

    # The lower facet's ground edge catches light.
    p.layer("facet edge", [facet])
    p.stroke(facet, edge_line(1, 0.028, 0.27, 0.88), tone(1.9), 0.011)

    # Guard and ring step: light along both long edges on their face.
    for part, (start, end, half), deep in ((guard, GUARD["span"], GUARD["deep"]), (ring, STEP_RING["span"], STEP_RING["deep"])):
        p.layer(f"edges {part}", [part])
        for s in (start + 0.009, end - 0.009):
            p.stroke(part, [at(s, c, deep + 0.05) for c in (-half + 0.015 + (2 * half - 0.03) * k / 12 for k in range(13))], tone(1.9), 0.01)

    # The grip's wrapping: light turns running diagonally round it.
    p.layer("grip wraps", [grip])
    for start in (GRIP["from"], GRIP["from"] - 0.017, GRIP["from"] - 0.034):
        turn = [at(start - 0.012 * k / 6, GRIP["radius"] * math.sin(math.pi * (k / 6 - 0.5)), GRIP["radius"] * math.cos(math.pi * (k / 6 - 0.5)) + 0.03) for k in range(7)]
        p.stroke(grip, turn, tone(1.9), 0.008)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7914)
