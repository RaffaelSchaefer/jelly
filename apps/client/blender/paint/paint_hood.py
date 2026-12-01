"""Paints hood.webp in TextureCraft, from scratch every run.

    python3 paint_hood.py [port]      # a TextureCraft window with --control <port>

Shell and rim get a soft cotton weave, the shell its centre seam from the rim over the peak and a
row of light topstitches round the face just outside the rim, the drawstrings a fine twisted grain.
Shell, rim and tips are tinted: greys only. Numbers mirror build_hood.py and shapes.py.
"""
import math
import sys

from paintkit import Painter, tone

HEAD_Y, HEAD_Z, HEAD_R, HEAD_DEPTH = 0.66, 0.2, 0.62, 0.9
OPENING = {"y": 0.585, "half": 0.495, "top": 0.38, "bottom": 0.365, "power": 2.0}
RIM = {-90: (0.125, 0.1), -45: (0.1, 0.08), 0: (0.074, 0.062), 90: (0.066, 0.056)}
BACK = {-90: 60, -60: 76, -30: 78, 0: 74, 45: 112, 90: 132}


def smoothstep(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def head_point(psi, phi, offset):
    """The point `offset` above the head, `psi` from its front axis and `phi` around that axis."""
    scale = HEAD_R + offset
    across, depth = scale * math.sin(psi), scale * HEAD_DEPTH * math.cos(psi)
    return (across * math.cos(phi), HEAD_Y + across * math.sin(phi), HEAD_Z + depth)


def opening_psi(phi):
    """Where the rim's centre line crosses direction `phi`, as an angle from the head's front axis."""
    o = OPENING
    lo, hi = 0.0, HEAD_R
    for _ in range(32):
        rho = (lo + hi) / 2
        x, y = rho * math.cos(phi), HEAD_Y + rho * math.sin(phi) - o["y"]
        b = o["top"] if y > 0 else o["bottom"]
        if (abs(x) / o["half"]) ** o["power"] + (abs(y) / b) ** o["power"] < 1:
            lo = rho
        else:
            hi = rho
    return math.asin(lo / HEAD_R)


def by_elevation(table, phi):
    keys = sorted(table)
    elevation = math.degrees(math.asin(max(-1.0, min(1.0, math.sin(phi)))))
    k = sum(1 for key in keys[1:-1] if key <= elevation)
    u = smoothstep(keys[k], keys[k + 1], elevation)
    a, b = table[keys[k]], table[keys[k + 1]]
    if isinstance(a, tuple):
        return tuple(x + (y - x) * u for x, y in zip(a, b))
    return a + (b - a) * u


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
    p = Painter("hood", port)
    shell = p.named("Kapuzengrün")
    rim = p.named("Kapuzensaum__hood_rim")
    cords = p.named("Kordel")
    p.shade(0.45)
    p.tile("fabric", shell + rim, scale=4, opacity=0.5)
    p.pattern("cord twist", "stripes", cords, low=tone(0.8), high=tone(1.05), scale=60)

    # The centre seam: from the rim's top over the peak to the back edge.
    top = math.pi / 2
    start = opening_psi(top) + (by_elevation(RIM, top)[0] + 0.01) / HEAD_R
    seam = [head_point(start + (math.radians(BACK[90] - 4) - start) * k / 40, top, 0.25) for k in range(41)]
    p.layer("centre seam", shell)
    p.stroke(shell[0], seam, tone(0.55), 0.02)

    # Topstitches round the face, a little outside the rim, from collar to collar over the top.
    ring = []
    for k in range(97):
        phi = -math.pi / 2 + 0.35 + (2 * math.pi - 0.7) * k / 96
        across = by_elevation(RIM, phi)[0]
        ring.append(head_point(opening_psi(phi) + (across + 0.04) / HEAD_R, phi, 0.25))
    p.layer("topstitch", shell)
    for dash in dashes(ring, 0.022, 0.014):
        p.stroke(shell[0], dash, tone(1.5), 0.014)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7913)
