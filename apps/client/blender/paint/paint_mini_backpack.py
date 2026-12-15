"""Paints mini-backpack.webp in TextureCraft, from scratch every run.

    python3 paint_mini_backpack.py [port]      # a TextureCraft window with --control <port>

The frog gets darker freckles, the straps a woven webbing with two rows of
stitches, the pocket a stitched hem. Numbers mirror build_mini_backpack.py.
"""
import math
import sys

from paintkit import Painter, tone

PET_BODY = [(0.5, -1.05), (0.7, -1.025), (0.81, -0.95), (0.86, -0.79), (0.86, -0.55), (0.83, -0.33), (0.75, -0.14), (0.6, 0.02), (0.4, 0.11), (0.18, 0.15), (0.0, 0.16)]
LEAN = math.radians(16)
ORIGIN = (0.78, 0.22, 0.12)
PADDED = [(0.465, 0.12), (0.45, 0.02), (0.46, -0.1), (0.48, -0.21)]
BELLY = {"at": (-0.01, -0.155), "size": (0.1, 0.07)}


def frog(across, up, deep=0.3):
    """A point of the frog's frame (it leans out to +x) in front of its surface."""
    return (ORIGIN[0] + across * math.cos(LEAN) + up * math.sin(LEAN), ORIGIN[1] - across * math.sin(LEAN) + up * math.cos(LEAN), ORIGIN[2] + deep)


def chest(x, y):
    """A point on the pet's front at (x, y), where the straps lie."""
    (r0, y0), (r1, y1) = next((a, b) for a, b in zip(PET_BODY, PET_BODY[1:]) if a[1] <= y <= b[1])
    radius = r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return (x, y, math.sqrt(max(radius * radius - x * x, 0.0)) + 0.03)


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


def paint(port):
    p = Painter("mini-backpack", port)
    body = p.named("Rucksackgrün")[0]
    straps = p.named("Rucksackriemen")[0]
    pocket = p.named("Rucksackcreme__backpack_pocket")[0]
    # Webbing: a woven grain over the whole strap, then a stitched row along each edge. The frog is
    # tinted: greys only, darker freckles round its face.
    p.pattern("webbing", "weave", [straps], low=tone(0.62), high=tone(1.23), scale=35)
    # After the fills: a fill covers what lies below it, the baked shade too.
    p.tile("fabric", [pocket], scale=4.5, opacity=0.64)
    p.shade(0.62, resolution=2048)
    p.layer("frog freckles", [body])
    for across, up, size in [(-0.11, 0.07, 0.03), (-0.135, 0.03, 0.02), (0.12, 0.06, 0.026), (0.145, 0.02, 0.018), (0.0, 0.12, 0.024), (-0.03, 0.15, 0.016), (-0.15, -0.14, 0.03), (0.15, -0.16, 0.028), (-0.12, -0.2, 0.02), (0.13, -0.22, 0.02)]:
        p.dot(body, frog(across, up), tone(0.5), size * 1.24)

    p.layer("strap stitches", [straps])
    for side in (1, -1):
        for edge in (-0.036, 0.036):
            line = [chest(side * (x + edge), y) for x, y in [(0.47, 0.1), *PADDED[1:], (0.485, -0.3)]]
            for dash in dashes(line, 0.02, 0.014):
                p.stroke(straps, dash, tone(1.72), 0.009)

    # The pocket: a darker hem inside its edge and a row of light stitches on it.
    p.layer("pocket hem", [pocket])
    (cx, cy), (rx, ry) = BELLY["at"], BELLY["size"]
    ring = [frog(cx + 0.8 * rx * math.cos(a), cy + 0.78 * ry * math.sin(a)) for a in (2 * math.pi * k / 48 for k in range(49))]
    p.stroke(pocket, ring, tone(0.67), 0.014)
    for dash in dashes(ring, 0.012, 0.01):
        p.stroke(pocket, dash, tone(1.55), 0.006)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7901)
