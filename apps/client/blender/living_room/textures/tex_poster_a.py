"""poster_a: a jelly platformer. A mint jelly leaps over floating blocks under a peach sun,
coins in an arc, lime hills, stepped lilac sky, title bars instead of text."""
import math
from tclib import Canvas
from shapes import place, rect, rrect, sparkle, strip, curve
from motifs import jelly_char, stars, bands, INK

W = 0.75  # canvas is 0.75 x 1 (3:4)


def paint(c):
    c.fill_layer("Sky top", "#5b36c4")
    c.paint_layer("Sky")
    bands(c, 0, W, 0.08, 0.86, ["#6a3fd0", "#7a48da", "#8e58e2", "#a86be6", "#c884ec", "#e39cf0"])
    stars(c, [(0.08, 0.2, 0.018), (0.2, 0.13, 0.005), (0.64, 0.17, 0.014), (0.36, 0.22, 0.004),
              (0.11, 0.37, 0.004), (0.68, 0.33, 0.005), (0.28, 0.32, 0.012), (0.58, 0.45, 0.004)])
    c.paint_layer("Sun")
    c.circle(0.52, 0.33, 0.13, "#ffdc8a")
    c.circle(0.52, 0.33, 0.1, "#ffe9b5")
    c.paint_layer("Hills")
    c.ellipse(0.12, 0.92, 0.34, 0.16, "#36b83c")
    c.ellipse(0.66, 0.95, 0.36, 0.2, "#2fa535")
    c.ellipse(0.4, 1.02, 0.5, 0.16, "#4cc94f")
    c.paint_layer("Blocks")
    for x0, y0, nb in ((0.06, 0.66, 2), (0.47, 0.56, 3)):
        for i in range(nb):
            bx = x0 + i * 0.075
            c.poly(rrect(bx, y0, bx + 0.07, y0 + 0.07, 0.012), "#ed7448")
            c.poly(rrect(bx, y0, bx + 0.07, y0 + 0.022, 0.01), "#f2c11d")
            c.circle(bx + 0.035, y0 + 0.045, 0.009, "#ffb08a", n=16)
    c.paint_layer("Coins")
    for k in range(5):
        t = k / 4
        x = 0.2 + t * 0.3
        y = 0.5 - math.sin(t * math.pi) * 0.12
        c.ellipse(x, y, 0.018, 0.024, "#f2c11d", n=24)
        c.ellipse(x - 0.004, y, 0.007, 0.013, "#fff1a8", n=16)
    c.paint_layer("Hero")
    # Speed puffs under the leaping jelly.
    for i, (x, y, r) in enumerate(((0.16, 0.6, 0.022), (0.12, 0.64, 0.016), (0.09, 0.67, 0.011))):
        c.circle(x, y, r, "#ffffff", n=24)
    jelly_char(c, 0.33, 0.6, 0.2, "#23f5dc", rot=-0.18)
    c.paint_layer("Title")
    c.poly(rrect(0.1, 0.03, 0.65, 0.085, 0.025), "#f2c11d")
    c.poly(rrect(0.2, 0.1, 0.55, 0.125, 0.012), "#f1a5f3")
    c.poly(rrect(0.2, 0.91, 0.55, 0.95, 0.02), INK)
    c.poly(rrect(0.25, 0.922, 0.5, 0.938, 0.008), "#23f5dc")


if __name__ == "__main__":
    c = Canvas("poster_a", 1024, aspect=W)
    paint(c)
    print(c.export("poster_a", (384, 512)))
    print(c.save())
