"""Paints wizard-hat.webp in TextureCraft, from scratch every run.

    python3 paint_wizard_hat.py [port]      # a TextureCraft window with --control <port>

Felt over cone, brim and hem, the two pinched folds of the cone as soft creases, a stitched seam
up the cone's back, a row of top stitching on the brim inside its hem (top and underside), a woven
grain on the band with a darker selvage along both edges and a light thread between, and the
patch with a stitched hem. Stars, moon, clasp and tip star stay plain. The hat is the largest
cosmetic, so a model unit gets few texels (about 86 at 512 px): lines need 0.015 and more to
survive. Numbers mirror build_wizard.py (`build_hat`) and build_wizard_hat.py (`fit`).
"""
import math
import sys

from paintkit import Painter, tone

# build_wizard.py
HAT_PATH = [(0.0, 0.97, 0.2), (0.03, 1.28, 0.19), (0.0, 1.55, 0.17), (-0.16, 1.77, 0.15), (-0.42, 1.87, 0.15), (-0.62, 1.80, 0.17), (-0.70, 1.66, 0.2)]
HAT_SECTIONS = [(0.5, 0.46), (0.41, 0.38), (0.30, 0.28), (0.20, 0.19), (0.125, 0.12), (0.08, 0.075), (0.055, 0.052)]
HAT_SAMPLES = 30
FOLDS = [(0.36, 0.10), (0.60, 0.09)]
BRIM = {"y": 0.99, "rx": 0.98, "rz": 0.86, "half": 0.04, "tilt": math.radians(5), "droop": 0.075, "ripple": 0.03, "waves": 5}
HEAD_Z = 0.2
# build_wizard_hat.py
PIVOT = (0.0, 0.99, 0.2)
CONE_WIDE, DROP = 1.05, -0.06


def fit(p, wide=CONE_WIDE):
    return (PIVOT[0] + (p[0] - PIVOT[0]) * wide, p[1] + DROP, PIVOT[2] + (p[2] - PIVOT[2]) * wide)


def catmull(points, count):
    padded = [points[0], *points, points[-1]]
    out = []
    for i in range(count):
        t = i / (count - 1) * (len(points) - 1)
        k = min(int(t), len(points) - 2)
        u = t - k
        p0, p1, p2, p3 = padded[k : k + 4]
        out.append(tuple(0.5 * (2 * p1[j] + (p2[j] - p0[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u**2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u**3) for j in range(3)))
    return out


def sections(count):
    out = []
    for i in range(count):
        t = i / (count - 1) * (len(HAT_SECTIONS) - 1)
        k = min(int(t), len(HAT_SECTIONS) - 2)
        u = t - k
        ease = u * u * (3 - 2 * u)
        (h0, w0), (h1, w1) = HAT_SECTIONS[k], HAT_SECTIONS[k + 1]
        out.append((h0 + (h1 - h0) * ease, w0 + (w1 - w0) * ease))
    return out


def cone(u, count=200):
    """Centre, tangent and half sizes (h, w) of the cone at `u` along it, folds pinched in."""
    points, sizes = catmull(HAT_PATH, count), sections(count)
    i = min(int(u * (count - 1)), count - 2)
    pinch = 1 - sum(depth * math.exp(-(((u - at) / 0.035) ** 2)) for at, depth in FOLDS)
    a, b = points[i], points[i + 1]
    tangent = [b[j] - a[j] for j in range(3)]
    norm = math.sqrt(sum(t * t for t in tangent))
    return a, [t / norm for t in tangent], sizes[i][0] * pinch, sizes[i][1] * pinch


def cone_ring(u, out=0.06, count=48, start=0.0, end=2 * math.pi):
    """Points just outside the cone around it at `u`, in the plane across its path, fitted."""
    centre, t, h, w = cone(u)
    # A frame across the path: x-ish and z.
    z = (0.0, 0.0, 1.0)
    x = (t[1] * z[2] - t[2] * z[1], t[2] * z[0] - t[0] * z[2], t[0] * z[1] - t[1] * z[0])
    nx = math.sqrt(sum(c * c for c in x))
    x = [c / nx for c in x]
    pts = []
    for k in range(count + 1):
        a = start + (end - start) * k / count
        pts.append(fit(tuple(centre[j] + (h + out) * math.cos(a) * x[j] + (w + out) * math.sin(a) * z[j] for j in range(3))))
    return pts


def brim_top(theta, s, lift=0.08):
    """A point above the brim's top at angle `theta` and `s` of its radius (fitted, no widening)."""
    x = BRIM["rx"] * s * math.cos(theta)
    z = BRIM["rz"] * s * math.sin(theta)
    y = BRIM["y"] + s * s * (-BRIM["droop"] * math.cos(theta) ** 2 + BRIM["ripple"] * math.sin(BRIM["waves"] * theta + 0.4)) - z * math.tan(BRIM["tilt"])
    return fit((x, y + BRIM["half"] + lift, HEAD_Z + z), 1.0)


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


class HatPainter(Painter):
    def hug(self, part, axis, y, angles, out=0.012, band=0.012):
        """Points `out` outside `part` at height `y`, one per angle around the vertical through
        `axis` (x, z): the radius is the part's own there, so a rounded edge does not pull a line
        snapping from afar to its widest point."""
        points = self.parts[part]["positions"]
        found = []
        for a in angles:
            near = [p for p in points if abs(p[1] - y) < band and abs(math.remainder(math.atan2(p[2] - axis[1], p[0] - axis[0]) - a, 2 * math.pi)) < math.radians(6)]
            if near:
                r = max(math.hypot(p[0] - axis[0], p[2] - axis[1]) for p in near) + out
                found.append((axis[0] + r * math.cos(a), y, axis[1] + r * math.sin(a)))
        return found

    def badge_ring(self, part, frac, lift=0.03, count=64):
        """A loop on the front face of a flat badge at `frac` of its outline, found from its
        vertices: the badge's plane comes from its spread, the outline from its farthest
        vertex per direction."""
        points = self.parts[part]["positions"]
        c = self.centre(part)
        # The plane: the longest extent, then the longest one across it; the normal crosses both.
        def unit(v):
            n = math.sqrt(sum(x * x for x in v))
            return [x / n for x in v]

        def across(p, axis):
            v = [p[i] - c[i] for i in range(3)]
            d = sum(v[i] * axis[i] for i in range(3))
            return [v[i] - d * axis[i] for i in range(3)]

        e1 = unit([x - y for x, y in zip(max(points, key=lambda q: math.dist(q, c)), c)])
        e2 = unit(max((across(q, e1) for q in points), key=lambda v: sum(x * x for x in v)))
        normal = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
        if normal[2] < 0:
            normal = [-v for v in normal]
        ring = []
        for k in range(count + 1):
            a = 2 * math.pi * k / count
            d = [math.cos(a) * e1[i] + math.sin(a) * e2[i] for i in range(3)]
            reach = max(sum((p[i] - c[i]) * d[i] for i in range(3)) for p in points)
            ring.append(tuple(c[i] + frac * reach * d[i] + lift * normal[i] for i in range(3)))
        return ring


def paint(port):
    p = HatPainter("wizard-hat", port)
    cone_part = p.named("Nachtblau__wizard_hat_cone")[0]
    brim = p.named("Nachtblau__wizard_hat_brim")[0]
    hem = p.named("Saum")[0]
    band = p.named("Weinrot")[0]
    patch = p.named("Flicken")[0]
    p.shade(0.45)

    # Felt: a soft cloth grain over cone, brim and hem.
    p.tile("fabric", [cone_part, brim, hem], scale=2.5, opacity=0.5)

    # The folds: a soft darker crease around the cone where it pinches.
    p.layer("folds", [cone_part])
    for at, _ in FOLDS:
        p.stroke(cone_part, cone_ring(at), tone(0.6), 0.12, hardness=40)

    # A seam up the back of the cone, from the brim to the tip's bend.
    p.layer("cone seam", [cone_part])
    back = [fit(tuple(cone(u)[0][j] - (0, 0, cone(u)[3] + 0.08)[j] for j in range(3))) for u in [k / 40 * 0.85 for k in range(1, 41)]]
    p.stroke(cone_part, back, tone(0.62), 0.03)
    for dash in dashes(back, 0.04, 0.028):
        p.stroke(cone_part, dash, tone(1.7), 0.014)

    # Top stitching on the brim, inside the rolled hem.
    p.layer("brim stitches", [brim])
    for lift in (0.08, -0.08 - 2 * BRIM["half"]):  # top and underside
        loop = [brim_top(2 * math.pi * k / 160, 0.82, lift) for k in range(161)]
        for dash in dashes(loop, 0.05, 0.032):
            p.stroke(brim, dash, tone(1.8), 0.022)

    # The band: a fine woven grain and a darker selvage along both edges and a light thread between.
    p.pattern("band weave", "weave", [band], low=tone(0.72), high=tone(1.2), scale=26)
    p.layer("band selvage", [band])
    for y, shade, width in [(0.957, 0.45, 0.032), (1.043, 0.45, 0.032), (1.0, 1.45, 0.016)]:
        p.stroke(band, p.hug(band, (0.0, PIVOT[2]), y, [math.radians(a) for a in range(-14, 195, 3)]), tone(shade), width)

    # The patch: its own coarser cloth and a stitched hem inside its edge.
    p.tile("fabric", [patch], scale=6, opacity=0.6)
    p.layer("patch stitches", [patch])
    ring = p.badge_ring(patch, 0.76)
    for dash in dashes(ring, 0.03, 0.02):
        p.stroke(patch, dash, tone(1.9), 0.018)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7915)
