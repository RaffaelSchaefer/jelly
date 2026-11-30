"""rug: round mint rug painted in TextureCraft. Pink rim with stitches, a band of twelve little
Jellies (head, dome body, floating hands, ink outline) looking outwards, a calm mint middle with faint toon rings."""
import math
from tclib import Canvas
from shapes import place, sparkle
from motifs import jelly_char

INK = "#1b1f4b"
COLORS = ["#f2c11d", "#e8619f", "#ed7448", "#8045df"]
BLUSH = ["#ffb08a", "#ffc2dc", "#ffc2a6", "#f1a5f3"]


def paint(c):
    c.fill_layer("Rim", "#f1a5f3")          # also fills the corners, never seen
    c.paint_layer("Stitches")
    C = 0.5
    # Rim stitches: a ring of light dots.
    n = 44
    for k in range(n):
        a = 2 * math.pi * (k + 0.5) / n
        c.circle(C + 0.477 * math.cos(a), C + 0.477 * math.sin(a), 0.0075, "#ffe3fb", n=20)
    c.paint_layer("Rings")
    c.circle(C, C, 0.456, "#4fd0c2")           # deep mint edge line
    c.circle(C, C, 0.443, "#b9f6ec")           # light motif band
    c.paint_layer("Field")
    c.circle(C, C, 0.352, "#f1a5f3")           # thin pink ring
    c.circle(C, C, 0.340, "#7fe3d6")           # mint field
    c.circle(C, C, 0.255, "#86e7db")           # faint toon rings towards the middle
    c.circle(C, C, 0.160, "#8eeadf")

    c.paint_layer("Jellies")
    R = 0.397
    m = 12
    for k in range(m):
        phi = 2 * math.pi * k / m - math.pi / 2
        cx, cy = C + R * math.cos(phi), C + R * math.sin(phi)
        rot = phi + math.pi / 2
        jelly_char(c, cx, cy, 0.074, COLORS[k % 4], rot, blush=BLUSH[k % 4])
        # Sparkle between two jellies.
        phi2 = phi + math.pi / m
        c.poly(place(sparkle(), C + R * math.cos(phi2), C + R * math.sin(phi2), 0.017, rot), "#ffffff")


if __name__ == "__main__":
    c = Canvas("rug", 1024)
    paint(c)
    print(c.export("rug", (1024, 1024)))
    print(c.save())
