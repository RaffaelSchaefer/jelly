"""Reusable painted motifs (all filled paths, so they survive the non-square resize)."""
import math
from shapes import place, jelly, sparkle, strip, arc, rect, rrect

INK = "#1b1f4b"


def _ell(cx, cy, rx, ry, n=40):
    return [(cx + rx * math.cos(2 * math.pi * k / n), cy + ry * math.sin(2 * math.pi * k / n)) for k in range(n)]


def _body(grow=0.0):
    """Dome body below the head: half ellipse on top, straight sides, rounded bottom corners."""
    rx, top, bottom, r = 0.4 + grow, 0.0 - grow, 0.42 + grow, 0.1
    pts = [(rx * math.cos(a), 0.17 - (0.17 - top) * math.sin(a)) for a in [math.pi * k / 24 for k in range(25)]][::-1]
    pts += [(rx + 0.0, 0.17 + (bottom - r - 0.17) * k / 4) for k in range(1, 5)]
    pts += [(rx - r + r * math.cos(a), bottom - r + r * math.sin(a)) for a in [math.pi / 2 * k / 6 for k in range(7)]]
    pts += [(-rx + r + r * math.cos(a), bottom - r + r * math.sin(a)) for a in [math.pi / 2 + math.pi / 2 * k / 6 for k in range(7)]]
    pts += [(-rx, bottom - r - (bottom - r - 0.17) * k / 4) for k in range(1, 4)]
    return pts


def jelly_char(c, cx, cy, size, color, rot=0.0, shine="#ffffff", blush="#f1a5f3", outline=INK, smile=True):
    """The Jelly as in the app icon: round head on a dome body, two floating hands, ink outline.
    size is its height in canvas units, (cx, cy) the middle of head and body."""
    o = 0.035
    P = lambda pts: place(pts, cx, cy, size, rot)
    head = (0.0, -0.27, 0.27)
    hands = ((-0.57, 0.22), (0.57, 0.22))
    if outline:
        for hx, hy in hands:
            c.poly(P(_ell(hx, hy, 0.09 + o, 0.09 + o, 24)), outline)
        c.poly(P(_body(o)), outline)
        c.poly(P(_ell(head[0], head[1], head[2] + o, head[2] + o)), outline)
    for hx, hy in hands:
        c.poly(P(_ell(hx, hy, 0.09, 0.09, 24)), color)
    c.poly(P(_body()), color)
    c.poly(P(_ell(head[0], head[1], head[2], head[2])), color)
    c.poly(P(_ell(0.0, -0.45, 0.12, 0.045, 24)), shine)
    c.poly(P(_ell(0.0, 0.06, 0.2, 0.035, 24)), shine)
    for ex in (-0.1, 0.1):
        c.poly(P(_ell(ex, -0.27, 0.04, 0.055, 20)), INK)
    if blush:
        for bx in (-0.17, 0.17):
            c.poly(P(_ell(bx, -0.17, 0.05, 0.025, 16)), blush)
    if smile:
        c.poly(P(strip(arc(0.0, -0.22, 0.075, 0.45, math.pi - 0.45, 10), 0.03)), INK)


def stars(c, spots, color="#ffffff"):
    for x, y, r in spots:
        if r < 0.006:
            c.circle(x, y, r, color, n=16)
        else:
            c.poly(place(sparkle(), x, y, r), color)


def bands(c, x0, x1, y0, y1, colors):
    """Stepped toon gradient from top (first colour) to bottom."""
    n = len(colors)
    for i, col in enumerate(colors):
        top = y0 + (y1 - y0) * i / n
        c.poly(rect(x0 - 0.05, top, x1 + 0.05, y1 + 0.05, 10), col)
