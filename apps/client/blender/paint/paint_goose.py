"""Paints goose.webp in TextureCraft, from scratch every run.

    python3 paint_goose.py [port]      # a TextureCraft window with --control <port>

The wing gets darker flight feathers below the coverts, whose rounded tips
repeat the scallops of the outline one row higher, the chest a few soft rows
of feather scales, the webbed feet a darker line along each toe, the creases
of body, wing and curl a soft baked shade. Body and wing are tinted: greys
only. Face and beak stay as they are. Numbers mirror build_goose.py.

`FrontPainter` lays points given as seen from the camera onto the model; the
other plush scripts (chicken, kitten, long-schnoerbi, schnoerbi-mask, octopus)
import it from here.
"""
import math
import sys

from paintkit import Painter, tone

SCALLOPS = [(0.13, -0.5, 0.084), (0.256, -0.461, 0.073), (0.375, -0.418, 0.059)]
FEET = [(-0.12, -0.86, 1.18, -12), (0.22, -0.87, 1.14, 8)]
FOOT_R = 0.12
TOES = [(-0.5, -0.36), (0.0, -0.5), (0.5, -0.36)]


class FrontPainter(Painter):
    def front(self, part, x, y, inside=None, margin=0.04):
        """The point of `part` seen at (x, y) from the camera: the frontmost hit of a ray along -z.
        With `inside` (x, y), a point that misses the part moves towards it until it hits, so an
        outline drawn round a part stays on its front."""
        hit = self.hit(part, x, y)
        if inside and hit is None:
            # Step in until the ray hits, then a little further, off the rim.
            length = math.dist((x, y), inside)
            n = next((n for n in range(1, 201) if self.hit(part, x + (inside[0] - x) * n / 200, y + (inside[1] - y) * n / 200) is not None), 200)
            t = min(1.0, n / 200 + margin / max(length, 1e-6))
            x, y = x + (inside[0] - x) * t, y + (inside[1] - y) * t
            hit = self.hit(part, x, y)
        # Off the part: a point in front of it, which snaps to the nearest rim.
        return (x, y, hit if hit is not None else max(q[2] for q in self.parts[part]["positions"]))

    def hit(self, part, x, y):
        """The largest z of `part` at (x, y), or None."""
        mesh, best = self.parts[part], None
        positions = mesh["positions"]
        for i, j, k in mesh["triangles"]:
            a, b, c = positions[i], positions[j], positions[k]
            det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(det) < 1e-12:
                continue
            u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det
            v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det
            if u < 0 or v < 0 or u + v > 1:
                continue
            z = u * a[2] + v * b[2] + (1 - u - v) * c[2]
            if best is None or z > best:
                best = z
        return best

    def lay(self, part, points2d, step=0.008, inside=None, closed=False):
        """Points (x, y) of the camera's view, made dense and laid on the front of `part`. Dense,
        because a long chord between two surface points dips under a curved or thin part and
        snaps to its back."""
        points2d = [*points2d, points2d[0]] if closed else points2d
        dense = [points2d[0]]
        for a, b in zip(points2d, points2d[1:]):
            count = max(1, int(math.dist(a, b) / step))
            dense += [(a[0] + (b[0] - a[0]) * n / count, a[1] + (b[1] - a[1]) * n / count) for n in range(1, count + 1)]
        return [self.front(part, x, y, inside) for x, y in dense[:-1] if closed] if closed else [self.front(part, x, y, inside) for x, y in dense]

    def line(self, part, points2d, colour, width, **more):
        """A stroke through points given as (x, y) in the camera's view, laid on the front of `part`."""
        self.stroke(part, self.lay(part, points2d), colour, width, **more)

    def area(self, part, points2d, colour, inside):
        """A filled outline through points (x, y) of the camera's view on the front of `part`. Points
        off the part move towards `inside` until they lie on it. Across a seam of the UVs every
        piece is filled on its own island, closed along the seam."""
        points = self.lay(part, points2d, inside=inside, closed=True)
        runs = self.runs(part, [*points, points[0]], 0.006)
        if len(runs) > 1:
            # The loop closes where it began: its last piece and its first are one.
            runs = [runs[-1] + runs[0], *runs[1:-1]]
        self.set_pen(colour, 0.004)
        for run in runs:
            if len(run) > 2:
                self.s.run("tool.path", {"uvPoints": run, "closed": True, "fill": True, "commit": True})


def paint(port):
    p = FrontPainter("goose", port)
    body = p.named("Gänseweiß__goose_body")[0]
    wing = p.named("Gänseflügel")[0]
    orange = p.named("Gänseorange")[0]
    p.shade(0.35, parts=[body, wing, p.named("Gänseweiß__goose_curl")[0]])

    # Unter den drei Federbögen liegt ein schmaler Schatten auf der Brust.
    p.layer("Federsaum", [body])
    for cx, cy, r in SCALLOPS:
        bow = [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in (math.pi * (1.16 + n / 16) for n in range(12))]
        p.line(body, bow, tone(0.63), 0.042, hardness=12)

    # Wing: the flight feathers a shade darker below the coverts, whose rounded tips repeat the
    # scallops of the outline one row higher, and part into the notches between them.
    rows = [(cx - 0.04, cy + 0.075, r) for cx, cy, r in [(0.02, -0.47, 0.085), *SCALLOPS]]
    tips = [(cx + 0.95 * r * math.cos(a), cy + 0.8 * r * math.sin(a)) for cx, cy, r in rows for a in (math.pi * (1.05 + 0.9 * n / 10) for n in range(11))]
    below = [(0.5, -0.35), (0.42, -0.43), (0.3, -0.49), (0.2, -0.54), (0.1, -0.6), (0.0, -0.61), (-0.1, -0.56), (-0.15, -0.46), (-0.1, -0.41)]
    p.layer("flight feathers", [wing])
    p.area(wing, tips + below, tone(0.8), inside=(0.15, -0.43))
    p.layer("feather lines", [wing])
    for cx, cy, r in rows:
        p.line(wing, [(cx + 0.95 * r * math.cos(a), cy + 0.8 * r * math.sin(a)) for a in (math.pi * (1.05 + 0.9 * n / 10) for n in range(11))], tone(0.68), 0.012)
    for (ax, ay), (bx, by) in [((0.19, -0.44), (0.195, -0.5)), ((0.305, -0.405), (0.315, -0.44))]:
        p.line(wing, [(ax, ay), (bx, by)], tone(0.68), 0.011)

    # Chest: soft rows of feather scales, offset row by row.
    p.layer("chest feathers", [body])
    for row, y in enumerate((-0.41, -0.5, -0.59)):
        for col in range(2):
            cx = -0.37 + 0.1 * col + (0.05 if row % 2 else 0.0) + 0.02 * row
            p.line(body, [(cx + 0.04 * math.cos(a), y + 0.028 * math.sin(a)) for a in (math.pi * (1.1 + 0.8 * n / 8) for n in range(9))], tone(0.7), 0.011)

    # Feet: a darker line from the heel along each toe, the web stays between them.
    p.layer("feet", [orange])
    for x, y, _, roll in FEET:
        r = math.radians(roll)
        at = lambda u, v: (x + FOOT_R * (u * math.cos(r) - v * math.sin(r)), y + FOOT_R * 0.95 * (u * math.sin(r) + v * math.cos(r)))
        for u, v in TOES:
            p.line(orange, [at(0.12 * u, 0.12), at(0.7 * u, 0.7 * v)], tone(0.72), 0.01)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7911)
