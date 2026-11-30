"""poster_b: a jelly space shooter. A lilac saucer with a peach jelly under a glass dome
flies past a ringed rose planet, mint lasers, stars, a neon grid horizon, title bars."""
import math
from tclib import Canvas
from shapes import place, rect, rrect, sparkle, strip, arc
from motifs import jelly_char, stars, bands, INK

W = 0.75


def circle_band(cx, cy, r, y0, y1, n=16):
    """The part of a circle between two heights (relative to its centre)."""
    a0, a1 = math.asin(y0 / r), math.asin(y1 / r)
    right = [(cx + r * math.cos(a0 + (a1 - a0) * k / n), cy + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
    left = [(cx - r * math.cos(a1 + (a0 - a1) * k / n), cy + r * math.sin(a1 + (a0 - a1) * k / n)) for k in range(n + 1)]
    return right + left


def paint(c):
    c.fill_layer("Space", "#141739")
    c.paint_layer("Sky")
    bands(c, 0, W, 0.1, 0.74, ["#171a42", "#1b1f4b", "#232659", "#2c2c66", "#3a3173"])
    stars(c, [(0.07, 0.17, 0.016), (0.2, 0.3, 0.005), (0.67, 0.6, 0.012), (0.4, 0.14, 0.005),
              (0.12, 0.47, 0.004), (0.6, 0.12, 0.004), (0.33, 0.4, 0.004), (0.55, 0.7, 0.005),
              (0.05, 0.62, 0.005), (0.7, 0.38, 0.004), (0.26, 0.2, 0.011)])
    c.paint_layer("Planet")
    px, py, pr = 0.53, 0.3, 0.15
    ring = arc(0, 0, 1, math.pi, 2 * math.pi, 40)              # back half of the ring
    c.poly(place([(x * 0.27, y * 0.07) for x, y in ring] + [(x * 0.2, y * 0.04) for x, y in ring][::-1], px, py, 1.0, -0.35), "#f2c11d")
    c.circle(px, py, pr, "#e8619f")
    for y0, y1, col in ((-0.09, -0.05, "#f58cbc"), (0.02, 0.07, "#d24f8d"), (0.1, 0.125, "#f58cbc")):
        c.poly(circle_band(px, py, pr, y0, y1), col)
    c.ellipse(px - 0.06, py - 0.08, 0.035, 0.018, "#ffd0e6", rot=-0.6)
    for cx, cy, r in ((px - 0.05, py + 0.02, 0.018), (px + 0.07, py - 0.02, 0.012)):
        c.circle(cx, cy, r, "#c94b86", n=32)
    ring = arc(0, 0, 1, 0.0, math.pi, 40)                       # front half over the planet
    c.poly(place([(x * 0.27, y * 0.07) for x, y in ring] + [(x * 0.2, y * 0.04) for x, y in ring][::-1], px, py, 1.0, -0.35), "#f2c11d")
    c.paint_layer("Grid")
    c.poly(rect(-0.05, 0.74, W + 0.05, 1.05, 10), "#3b1f6b")
    for k in range(5):
        y = 0.76 + 0.012 * (k * (k + 3) / 2)
        c.poly(rect(-0.05, y, W + 0.05, y + 0.006, 30), "#e8619f")
    for k in range(-6, 7):
        x0 = W / 2 + k * 0.03
        x1 = W / 2 + k * 0.17
        c.poly(strip([(x0, 0.745), (x1, 1.05)], 0.006, 0.012), "#e8619f")
    c.paint_layer("Lasers")
    for y in (0.5, 0.56):
        c.poly(rrect(0.02, y, 0.26, y + 0.014, 0.007), "#23f5dc")
    c.paint_layer("Saucer")
    sx, sy = 0.36, 0.54
    c.poly([(sx - 0.06, sy + 0.04), (sx + 0.06, sy + 0.04), (sx + 0.12, sy + 0.2), (sx - 0.12, sy + 0.2)], "#7af8e8")
    c.ellipse(sx, sy - 0.045, 0.085, 0.085, "#bdf9ff")          # glass dome
    jelly_char(c, sx, sy - 0.05, 0.11, "#ed7448", blush="#ffb08a")
    c.ellipse(sx - 0.035, sy - 0.1, 0.02, 0.012, "#ffffff", rot=-0.5)
    c.ellipse(sx, sy + 0.01, 0.2, 0.05, "#8045df")
    c.ellipse(sx, sy - 0.004, 0.17, 0.028, "#a36cf0")
    for k in range(5):
        c.circle(sx - 0.12 + k * 0.06, sy + 0.022, 0.011, ("#ffdc8a", "#23f5dc", "#f1a5f3")[k % 3], n=20)
    c.paint_layer("Title")
    c.poly(rrect(0.08, 0.03, 0.67, 0.085, 0.025), "#23f5dc")
    c.poly(rrect(0.18, 0.1, 0.57, 0.125, 0.012), "#f1a5f3")
    c.poly(rrect(0.22, 0.93, 0.53, 0.96, 0.015), "#f2c11d")


if __name__ == "__main__":
    c = Canvas("poster_b", 1024, aspect=W)
    paint(c)
    print(c.export("poster_b", (384, 512)))
    print(c.save())
