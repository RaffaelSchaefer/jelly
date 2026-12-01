"""Paints octopus.webp in TextureCraft, from scratch every run.

    python3 paint_octopus.py [port]      # a TextureCraft window with --control <port>

Each tentacle gets a row of pale suckers along the inside of its curl, the
head a few darker freckles on its crown, away from face and painted glint. The
body is tinted: greys only. The picture sits on the model, so it pulses and
sways with it. Face, eyes, cheeks and mouth stay as they are. Numbers mirror
build_octopus.py.
"""
import math
import sys

from paint_goose import FrontPainter
from paintkit import tone

TILT = 35
HEAD_Y = 0.66
MANTLE = {"at": (0.0, 1.45, 0.36), "size": 0.195}
TENTACLES = [
    {"angle": 20, "bend": 8, "length": 0.2, "radius": (0.058, 0.036), "curl": 0.042, "turn": 0.55, "tip": 0.018},
    {"angle": 60, "bend": 12, "length": 0.24, "radius": (0.058, 0.036), "curl": 0.046, "turn": 0.6, "tip": 0.018},
    {"angle": 100, "bend": 14, "length": 0.26, "radius": (0.058, 0.034), "curl": 0.05, "turn": 0.65, "tip": 0.017},
]
ROOT = (0.0, 1.27)
FACE = (0.0, -0.18, 1.0)
# Freckles on the crown as (turn, up) on the face's frame and their width; the glint lies at the
# head's upper left, the face below.
FRECKLES = [(0.28, 0.55, 0.034), (0.55, 0.4, 0.028), (0.5, 0.72, 0.03)]


def turned(x, y):
    """A point (x, y) of the upright octopus, turned round the head's front-back axis like it."""
    c, s = math.cos(math.radians(TILT)), math.sin(math.radians(TILT))
    y -= HEAD_Y
    return x * c + y * s, HEAD_Y - x * s + y * c


def unit(v):
    length = math.sqrt(sum(c * c for c in v))
    return tuple(c / length for c in v)


def tentacle(spec, side):
    """Points (x, y, radius, inward x, inward y) along one tentacle, upright and unturned: `inward`
    points to the inside of its curl, where the suckers are."""
    path = []
    for i in range(7):
        t = i / 6
        angle = math.radians(spec["angle"] + spec["bend"] * t * 0.5)
        reach = spec["length"] * t
        path.append((reach * math.sin(angle), -reach * math.cos(angle), spec["radius"][0] + (spec["radius"][1] - spec["radius"][0]) * t))
    (px, py, _), (ex, ey, _) = path[-2], path[-1]
    along = unit((ex - px, ey - py))
    up = (along[1], -along[0])
    centre = (ex + up[0] * spec["curl"], ey + up[1] * spec["curl"])
    out = [(x, y, r, up[0], up[1]) for x, y, r in path]
    for k in range(1, 11):
        u = k / 10
        a = 2 * math.pi * spec["turn"] * u
        reach = spec["curl"] * (1 - 0.35 * u)
        x = centre[0] + (-up[0] * math.cos(a) + along[0] * math.sin(a)) * reach
        y = centre[1] + (-up[1] * math.cos(a) + along[1] * math.sin(a)) * reach
        out.append((x, y, spec["radius"][1] + (spec["tip"] - spec["radius"][1]) * u, *unit((centre[0] - x, centre[1] - y))))
    return [(ROOT[0] + side * x, ROOT[1] + y, r, side * ix, iy) for x, y, r, ix, iy in out]


def crown(turn, up):
    """The point of the upright head at (turn, up) from the face's middle, turned."""
    face = unit(FACE)
    side = unit((face[2], 0, -face[0]))
    rise = (face[1] * side[2] - face[2] * side[1], face[2] * side[0] - face[0] * side[2], face[0] * side[1] - face[1] * side[0])
    d = unit(tuple(f + s * math.tan(turn) + r * math.tan(up) for f, s, r in zip(face, side, rise)))
    x, y, z = (MANTLE["at"][i] + d[i] * (MANTLE["size"] + 0.01) for i in range(3))
    return (*turned(x, y), z)


def circle(x, y, r, count=14):
    return [(x + r * math.cos(2 * math.pi * n / count), y + r * math.sin(2 * math.pi * n / count)) for n in range(count)]


def paint(port):
    p = FrontPainter("octopus", port)
    body = p.named("Krakenrosa__octopus")[0]

    # Suckers: pale dots along the inside of each tentacle's last stretch and curl.
    p.layer("suckers", [body])
    for spec in TENTACLES:
        for side in (1, -1):
            points = tentacle(spec, side)
            for x, y, r, ix, iy in points[5:15:2]:
                at = turned(x + ix * 0.4 * r, y + iy * 0.4 * r)
                p.area(body, circle(*at, max(0.009, 0.32 * r)), tone(1.5), inside=at)

    # Freckles on the crown.
    p.layer("freckles", [body])
    for turn, up, width in FRECKLES:
        x, y, _ = crown(turn, up)
        p.area(body, circle(x, y, width / 2), tone(0.78), inside=(x, y))
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7911)
