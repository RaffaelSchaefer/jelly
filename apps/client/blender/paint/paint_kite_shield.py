"""Paints kite-shield.webp in TextureCraft, from scratch every run.

    python3 paint_kite_shield.py [port]      # a TextureCraft window with --control <port>

The board is wood under its paint: a grain running down the shield and a darker border set off
inside the rim. The board takes the wearer's colour, so it gets greys only. The gold cross gets a
darker line inside its edge like a painted band, the iron rim a light line along its crest, the
boss a light ring round its foot. Numbers mirror build_kite_shield.py.
"""
import math
import sys

from paintkit import Painter, tone

KITE = {"a": 0.53, "b": 0.44, "centre": -0.18, "tip": -1.02}
BOARD = {"front": 0.98, "across": 0.36, "along": 0.08, "half": 0.03}
CROSS = {"half": 0.07, "reach": 0.38, "top": 0.14, "bottom": -0.8}
RIM = {"radius": 0.046, "inset": 0.03}
BOSS = {"radius": 0.13}
# The model hangs round the gripping hand: every point of the shield's frame moves by this.
GRIP_AT = (0.0, -0.4, 0.66)


def outline():
    """The kite's outline seen from the front as a dense polygon: the top half of the ellipse, the
    straight sides down to the tip."""
    a, b, c, tip = KITE["a"], KITE["b"], KITE["centre"], KITE["tip"]
    t = math.asin(-b / (c - tip))
    return [(a * math.cos(u), c + b * math.sin(u)) for u in (t + (math.pi - 2 * t) * k / 96 for k in range(97))] + [(0.0, tip)]


def inside_by(x, y, polygon):
    """How far (x, y) lies inside `polygon`, negative outside."""
    best, inside = 1e9, False
    for (x0, y0), (x1, y1) in zip(polygon, polygon[1:] + polygon[:1]):
        dx, dy = x1 - x0, y1 - y0
        t = max(0.0, min(1.0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)))
        best = min(best, math.hypot(x - x0 - t * dx, y - y0 - t * dy))
        if (y0 > y) != (y1 > y) and x < x0 + (y - y0) * dx / dy:
            inside = not inside
    return best if inside else -best


def contour(inset, count=120, start=math.pi / 2, turns=1.0):
    """The outline `inset` inside, from `start` (radians, the top) round `turns` times: rays from
    the ellipse's centre."""
    polygon, out = outline(), []
    for k in range(int(count * turns) + 1):
        angle = start + 2 * math.pi * k / count
        low, high = 0.0, 1.2
        for _ in range(30):
            mid = (low + high) / 2
            low, high = (mid, high) if inside_by(mid * math.cos(angle), KITE["centre"] + mid * math.sin(angle), polygon) > inset else (low, mid)
        out.append((low * math.cos(angle), KITE["centre"] + low * math.sin(angle)))
    return out


def front(x, y, lift=0.04):
    """A point `lift` in front of the board's face at (x, y), in the model's frame round the hand."""
    z = BOARD["front"] - BOARD["across"] * x * x - BOARD["along"] * (y - KITE["centre"]) ** 2 + BOARD["half"] + lift
    return (x - GRIP_AT[0], y - GRIP_AT[1], z - GRIP_AT[2])


def cross_edge(inset):
    """The cross's outline `inset` inside, as four L-shaped runs between its arms (the round ends
    follow as arcs)."""
    c, h, reach = KITE["centre"], CROSS["half"] - inset, CROSS["reach"]
    arm = lambda cx, cy, start: [(cx + h * math.cos(math.radians(a)), cy + h * math.sin(math.radians(a))) for a in range(start, start + 181, 15)]
    runs = []
    for sx in (1, -1):
        for sy in (1, -1):
            end_y = CROSS["top"] if sy > 0 else CROSS["bottom"]
            runs.append([(sx * h, end_y), (sx * h, c + sy * h), (sx * reach, c + sy * h)])
    runs += [arm(0.0, CROSS["top"], 0), arm(0.0, CROSS["bottom"], 180), arm(reach, c, -90), arm(-reach, c, 90)]
    return runs


def paint(port):
    p = Painter("kite-shield", port)
    board, cross = p.named("Schildrot")[0], p.named("Schildgold")[0]
    rim, boss = p.named("Schildeisen")[0], p.named("Schildbuckel")[0]
    p.shade(0.45)

    # Wood under the paint: the grain runs down the shield. Greys only, the board is tinted.
    p.tile("wood", [board], scale=1.8, opacity=0.36)

    # A darker border set off inside the rim, all the way round.
    p.layer("border", [board])
    p.stroke(board, [front(x, y) for x, y in contour(RIM["inset"] + RIM["radius"] + 0.026)], tone(0.62), 0.07)

    # The cross: a darker line inside its edge, like a painted band.
    p.layer("cross edge", [cross])
    for run in cross_edge(0.016):
        p.stroke(cross, [front(x, y, 0.06) for x, y in run], tone(0.52), 0.018)

    # The iron rim catches a light line along its crest, the boss a light ring round its foot.
    p.layer("rim crest", [rim])
    # From the tip, a little past where it began: a seam of the UVs crosses the rim at the top.
    p.stroke(rim, [front(x, y, 0.1) for x, y in contour(RIM["inset"], 160, -math.pi / 2, 1.05)], tone(1.9), 0.016)
    p.layer("boss foot", [boss])
    ring = [(0.84 * BOSS["radius"] * math.cos(a), KITE["centre"] + 0.84 * BOSS["radius"] * math.sin(a)) for a in (2 * math.pi * k / 48 for k in range(49))]
    p.stroke(boss, [front(x, y, 0.08) for x, y in ring], tone(1.8), 0.014)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7914)
