"""Paints snail-shell.webp in TextureCraft, from scratch every run.

    python3 paint_snail_shell.py [port]      # a TextureCraft window with --control <port>

The shell gets a soft light at the spiral's eye that darkens towards its rim, and fine growth lines
across the whorls, from one turn of the cord to the next and on the outer whorl out to the rim.
The shell and the modelled growth lines are tinted: greys only. The cream cord stays as it is.
Numbers mirror build_snail_shell.py.
"""
import math
import sys

from paintkit import Painter, tone

DISK = {"at": (0.7, 0.35), "size": (0.345, 0.37)}
DOME = {"z": -0.05, "front": 0.2}
SPIRAL = {"eye": (0.8, 0.34), "outer": 0.25, "turns": 2.5, "growth": 2.1, "end": 165.0}
# Growth lines: every `step` degrees round the eye on the outer whorl (from `first`), every other
# one on the inner whorls, on whorls wider than `widest`, inset `gap` from either turn and `margin`
# from the rim, bending `bend` degrees with the spiral. The outer whorl skips directions within
# `clear` degrees of the modelled growth lines (GROWTH["angles"] in build_snail_shell.py).
GROWTH = {"first": 3, "step": 15, "widest": 0.05, "gap": 0.012, "margin": 0.035, "bend": 12, "clear": 8}
MODELLED = (228, 258, 288)
# A point counts as on the shell when its triangles cover the cells round it (cell size).
CELL = 0.012

LINE = tone(0.59)


def spiral():
    """Growth rate b, radius at phi 0, the angle where phi = 0, and phi's end (counter-clockwise)."""
    b = math.log(SPIRAL["growth"]) / (2 * math.pi)
    total = 2 * math.pi * SPIRAL["turns"]
    return b, SPIRAL["outer"] * math.exp(-b * total), math.radians(SPIRAL["end"]) - total, total


def turns(angle):
    """The radii of the spiral's turns in the direction `angle` (radians) from the eye, inside out."""
    b, rho0, start, total = spiral()
    local = (angle - start) % (2 * math.pi)
    return [rho0 * math.exp(b * phi) for phi in (local + 2 * math.pi * n for n in range(4)) if phi <= total]


def disk_rho(x, y):
    (cx, cy), (rx, ry) = DISK["at"], DISK["size"]
    return math.hypot((x - cx) / rx, (y - cy) / ry)


def on_front(x, y):
    """A point a little in front of the shell's front at (x, y)."""
    base = math.sqrt(max(0.0, 1 - disk_rho(x, y) ** 2))
    return (x, y, DOME["z"] + DOME["front"] * base + 0.05)


def rim_reach(angle):
    """How far from the eye the ray at `angle` leaves the disk."""
    ex, ey = SPIRAL["eye"]
    reach = 0.0
    while disk_rho(ex + reach * math.cos(angle), ey + reach * math.sin(angle)) < 1:
        reach += 0.002
    return reach


class SnailPainter(Painter):
    def footprint(self, part, cell=CELL):
        """The (x, y) cells `part` covers as the camera sees it, less its outermost ring of cells."""
        mesh, cells = self.parts[part], set()
        for triangle in mesh["triangles"]:
            a, b, c = (mesh["positions"][i] for i in triangle)
            for u in range(5):
                for v in range(5 - u):
                    w = 4 - u - v
                    cells.add((math.floor((u * a[0] + v * b[0] + w * c[0]) / 4 / cell), math.floor((u * a[1] + v * b[1] + w * c[1]) / 4 / cell)))
        return {(i, j) for i, j in cells if all((i + di, j + dj) in cells for di in (-1, 0, 1) for dj in (-1, 0, 1))}

    def covers(self, footprint, point, cell=CELL):
        return (math.floor(point[0] / cell), math.floor(point[1] / cell)) in footprint


def growth_lines():
    """The growth lines as 2D polylines, one across each whorl per direction."""
    ex, ey = SPIRAL["eye"]
    lines = []
    for n, degrees in enumerate(range(GROWTH["first"], 360, GROWTH["step"])):
        angle = math.radians(degrees)
        radii = turns(angle)
        spans = list(zip(radii, radii[1:])) if n % 2 == 0 else []
        if all(abs(degrees - other) > GROWTH["clear"] for other in MODELLED):
            spans.append((radii[-1], rim_reach(angle) - GROWTH["margin"]))
        for inner, outer in spans:
            if outer - inner < GROWTH["widest"]:
                continue
            line = []
            for k in range(9):
                t = k / 8
                rho = inner + GROWTH["gap"] + (outer - inner - 2 * GROWTH["gap"]) * t
                a = angle + math.radians(GROWTH["bend"]) * t
                line.append((ex + rho * math.cos(a), ey + rho * math.sin(a)))
            lines.append(line)
    return lines


def paint(port):
    p = SnailPainter("snail-shell", port)
    shell = p.named("Schneckenkaramell")[0]
    footprint = p.footprint(shell)
    p.shade(0.55)

    # Light at the eye, darker towards the rim.
    p.layer("shell light", [shell])
    p.dot(shell, on_front(*SPIRAL["eye"]), tone(1.48), 0.22, opacity=78, hardness=0)
    (cx, cy), (rx, ry) = DISK["at"], DISK["size"]
    rim = [on_front(cx + 0.9 * rx * math.cos(a), cy + 0.9 * ry * math.sin(a)) for a in (2 * math.pi * k / 72 for k in range(73))]
    for run in split(rim, lambda q: p.covers(footprint, q)):
        p.stroke(shell, run, tone(0.68), 0.09, opacity=65, hardness=0)

    p.layer("growth lines", [shell])
    for line in growth_lines():
        for run in split([on_front(x, y) for x, y in line], lambda q: p.covers(footprint, q)):
            # Zarter Beginn an der Kordel, breiterer Saum zur Außenwindung.
            mid = len(run) // 2
            p.stroke(shell, run[:mid + 1], LINE, 0.008)
            p.stroke(shell, run[mid:], LINE, 0.014)
    p.save()
    return p.publish()


def split(points, keep):
    """The runs of `points` that `keep` accepts, at least two points long."""
    runs, run = [], []
    for point in points:
        if keep(point):
            run.append(point)
        elif run:
            runs.append(run)
            run = []
    runs.append(run)
    return [run for run in runs if len(run) > 1]


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7916)
