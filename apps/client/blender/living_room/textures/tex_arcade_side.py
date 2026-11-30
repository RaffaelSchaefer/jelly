"""arcade_side: side art of the arcade cabinet. Deep lilac to ink, three neon swooshes
sweeping up, a big jelly peeking over the top swoosh, pixel blocks and sparkles."""
import math
from tclib import Canvas
from shapes import place, rect, rrect, sparkle, strip, curve
from motifs import jelly_char, stars, bands, INK

W = 0.5  # canvas is 0.5 x 1 (1:2)


def swoosh(c, dy, width, color):
    pts = curve((-0.1, 0.98 + dy), (0.12, 0.55 + dy), (0.62, 0.42 + dy), 40)
    c.poly(strip(pts, width * 0.6, width), color)


def paint(c):
    c.fill_layer("Base", "#3a1f8a")
    c.paint_layer("Gradient")
    bands(c, 0, W, 0.0, 1.0, ["#6a3fd0", "#5b33c0", "#4b29a8", "#3b2290", "#2c1d72", "#1f1a58"])
    stars(c, [(0.08, 0.06, 0.016), (0.4, 0.1, 0.005), (0.3, 0.04, 0.004), (0.44, 0.3, 0.012),
              (0.06, 0.34, 0.005), (0.22, 0.86, 0.004), (0.42, 0.78, 0.014), (0.1, 0.7, 0.005),
              (0.36, 0.93, 0.005)])
    c.paint_layer("Swooshes")
    swoosh(c, 0.0, 0.11, "#e8619f")
    swoosh(c, 0.1, 0.07, "#f2c11d")
    swoosh(c, 0.17, 0.05, "#23f5dc")
    c.paint_layer("Jelly")
    jelly_char(c, 0.25, 0.27, 0.3, "#23f5dc", shine="#e9fffb")
    c.paint_layer("Pixels")
    for x, y, col in ((0.07, 0.5, "#f2c11d"), (0.1, 0.53, "#f2c11d"), (0.4, 0.62, "#f1a5f3"),
                      (0.43, 0.65, "#f1a5f3"), (0.4, 0.68, "#f1a5f3"), (0.06, 0.44, "#ffdc8a"),
                      (0.38, 0.47, "#23f5dc")):
        c.poly(rect(x, y, x + 0.02, y + 0.02, 6), col)
    c.paint_layer("Stripe")
    c.poly(rect(-0.05, 0.955, W + 0.05, 0.968, 30), "#f1a5f3")
    c.poly(rect(-0.05, 0.975, W + 0.05, 1.05, 30), "#141739")


if __name__ == "__main__":
    c = Canvas("arcade_side", 1024, aspect=W)
    paint(c)
    print(c.export("arcade_side", (512, 1024)))
    print(c.save())
