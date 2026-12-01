"""Floor, walls, rug and the fairy lights: what the stage draws with its own pictures."""
import math

from mathutils import Vector

from .kit import *  # noqa: F403


def build_shell():
    w, d, h, t = ROOM["width"], ROOM["depth"], ROOM["wall"], ROOM["thick"]
    box("floor", (w + 2 * t, d + t, 0.4), (0, t / 2, -0.2), "floor", bevel=0.1)
    box("wall_back", (w + 2 * t, t, h), (0, d / 2 + t / 2, h / 2), "wall", bevel=0.08)
    side = [(-d / 2, 0), (d / 2, 0), (d / 2, h), (ROOM["slope"], h), (-d / 2, ROOM["front"])]
    for sign in (-1, 1):
        prism("wall_side", side, t, (sign * (w / 2 + t / 2), 0, 0), "wall", bevel=0.08)
        box("baseboard", (0.1, d, 0.28), (sign * (w / 2 - 0.05), 0, 0.14), "trim", bevel=0.04)
    box("baseboard", (w, 0.1, 0.28), (0, d / 2 - 0.05, 0.14), "trim", bevel=0.04)


RUG = {"radius": 3.9, "height": 0.07, "binding": 0.075}


def build_rug():
    """The round rug: its picture lies on it once from above, up toward the back wall."""
    r, h = RUG["radius"], RUG["height"]
    profile = [(0, 0), (r - 0.02, 0), (r, 0.025), (r, h - 0.025), (r - 0.06, h), (r * 0.5, h), (0, h)]
    lathe("rug", profile, (FREE["x"], FREE["y"], 0), "rug", segments=64, uv=lambda co: (0.5 + co.x / (2 * r), 0.5 + co.y / (2 * r)))
    torus("rug_rim", r, RUG["binding"], (FREE["x"], FREE["y"], RUG["binding"] * 0.8), "rug_rim", major=64, minor=6)


def build_garland():
    """Fairy lights along the back wall, sagging between four nails."""
    left, back = -ROOM["width"] / 2, ROOM["depth"] / 2
    points = []
    for step in range(49):
        share = step / 48
        span = (share * 3) % 1
        points.append((left + 0.4 + share * (ROOM["width"] - 0.8), back - 0.08, ROOM["wall"] - 0.15 - span * (1 - span)))
    sweep("garland", points, 0.018, "ink", sides=5)
    for index, (x, y, z) in enumerate(points[2:-1:3]):
        lathe("garland_bulb", [(0, -0.2), (0.05, -0.17), (0.08, -0.08), (0.05, 0), (0, 0)], (x, y - 0.04, z), NEONS[index % len(NEONS)], segments=8)
