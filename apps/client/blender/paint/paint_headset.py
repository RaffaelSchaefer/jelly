"""Paints headset.webp in TextureCraft, from scratch every run.

    python3 paint_headset.py [port]      # a TextureCraft window with --control <port>

The headband gets a soft middle seam with a row of stitches on either side, each cup a round
speaker grille of dots on its outer cap and a row of dimples round its rim, the cushions soft
pleats where they are gathered round the cup and a fine cloth grain. Band, cups and mic take the
wearer's colour: greys only. The model has no generator (modelled by hand), so every measure comes
from its own vertices (`HeadsetPainter`); paint_headset_neutral.py paints its twin the same way.
"""
import math
import statistics
import sys

from paintkit import Painter, tone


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


class HeadsetPainter(Painter):
    """Measures band, cups and cushions of a headset from their vertices."""

    def arc(self, part):
        """The headband as an arc round (0, cy) in the x-y plane: cy, the radii of its inner and
        outer side and its front depth, per angle (degrees from the top, +x positive)."""
        points = self.parts[part]["positions"]

        def bins(cy):
            found = {}
            for x, y, z in points:
                a = round(math.degrees(math.atan2(x, y - cy)) / 5) * 5
                r = math.hypot(x, y - cy)
                low, high, front = found.get(a, (9, 0, -9))
                found[a] = (min(low, r), max(high, r), max(front, z))
            return found

        cy = min((c / 100 for c in range(40, 95)), key=lambda c: statistics.pstdev([(lo + hi) / 2 for a, (lo, hi, _) in bins(c).items() if abs(a) <= 60]))
        return cy, bins(cy)

    def along_band(self, part, offset, out=0.03, reach=80, step=2):
        """A line along the band's front, `offset` from the middle of its width (outwards
        positive), from -reach to reach degrees."""
        cy, found = self.arc(part)
        line = []
        for d in range(-reach, reach + 1, step):
            near = min(found, key=lambda a: abs(a - d))
            low, high, front = found[near]
            r = (low + high) / 2 + offset
            line.append((r * math.sin(math.radians(d)), cy + r * math.cos(math.radians(d)), front + out))
        return line

    def disc(self, part, side):
        """Centre (y, z), radius and outer x of the round part on one side (+1 right, -1 left)."""
        points = [p for p in self.parts[part]["positions"] if p[0] * side > 0]
        ys, zs = [p[1] for p in points], [p[2] for p in points]
        xs = [abs(p[0]) for p in points]
        return ((min(ys) + max(ys)) / 2, (min(zs) + max(zs)) / 2), (max(ys) - min(ys)) / 2, min(xs), max(xs)


def paint_headset(name, port, band, cup, pad, stitch=0.05, bold=1.0):
    """Paints the headset `name` from its parts band, cup and pad; `stitch` is how far the rows of
    stitches lie from the band's middle, `bold` widens seam and stitches on the band."""
    p = HeadsetPainter(name, port)
    p.shade(0.62)

    # Headband: a soft middle seam and a row of stitches on either side of it.
    p.layer("band seam", [band])
    p.stroke(band, p.along_band(band, 0.0), tone(0.74), 0.016 * bold, hardness=50)
    p.layer("band stitches", [band])
    for offset in (-stitch, stitch):
        for dash in dashes(p.along_band(band, offset), 0.032 * bold, 0.022 * bold):
            p.stroke(band, dash, tone(1.45 + 0.15 * (bold - 1) / 0.3), 0.013 * bold)

    for side in (1, -1):
        (cy, cz), radius, inner, outer = p.disc(cup, side)
        # The speaker grille: dots on a hex grid inside a circle on the outer cap.
        p.layer(f"cup grille {side}", [cup])
        spacing, reach = 0.056, 0.5 * radius
        rows = int(reach / (spacing * 0.866)) + 1
        for row in range(-rows, rows + 1):
            for col in range(-rows - 1, rows + 2):
                dy, dz = row * spacing * 0.866, (col + 0.5 * (row % 2)) * spacing
                if math.hypot(dy, dz) <= reach:
                    p.dot(cup, (side * (outer + 0.05), cy + dy, cz + dz), tone(0.68), 0.026)
        # A stitched seam round the cup's rim, halfway across its side.
        p.layer(f"cup seam {side}", [cup])
        middle = inner + 0.53 * (outer - inner)
        # One circular row of pressed dimples. A wide spacing keeps the marks separate
        # at desktop size, even where the curved shell turns away from the viewer.
        for k in range(32):
            t = math.tau * (k + 0.5) / 32
            point = (side * middle, cy + radius * math.sin(t), cz + radius * math.cos(t))
            p.dot(cup, point, tone(0.65), 0.024, hardness=68)
            p.dot(cup, (side * (middle + 0.009), *point[1:]), tone(1.48), 0.016)

        # The cushion: gathered pleats across it, all round.
        (py, pz), pr, pin, pout = p.disc(pad, side)
        p.layer(f"pad pleats {side}", [pad])
        for k in range(18):
            t = 2 * math.pi * (k + 0.25) / 18
            pleat = [(side * x, py + (pr + 0.04) * math.sin(t), pz + (pr + 0.04) * math.cos(t)) for x in (pin + 0.02, (pin + pout) / 2, pout - 0.04)]
            p.stroke(pad, pleat, tone(0.8), 0.024, hardness=30)
    p.tile("padding", [pad], scale=8, opacity=0.78)
    p.tile("fabric", [band], scale=1.6, opacity=0.24)
    p.save()
    return p.publish()


def paint(port):
    return paint_headset("headset", port, "Bügelstoff__band", "Erdbeere__cup", "Ohrpolster__pad")


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7915)
