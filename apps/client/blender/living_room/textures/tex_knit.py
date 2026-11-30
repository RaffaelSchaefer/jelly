"""knit: a near-white V-stitch knit (rows of chevrons), multiplied over the painted rug in
TextureCraft to give it a soft knitted surface."""
from fn import *
from mcbuild import Graph

COLS = 8.0
ROWS = 8.0


def build(s, size=256):
    g = Graph(s, "knit", size)
    p = get2("$pos")
    x, y = sw1(p, 0), sw1(p, 1)
    cx, cy = frac(x * COLS), frac(y * ROWS)
    # Two leaning loops per stitch: left half leans one way, right half the other.
    side = ifelse(cx < 0.5, -1.0, 1.0)
    lx = (frac(cx * 2.0) - 0.5) * 2.0          # -1..1 across one loop
    ly = (cy - 0.5) * 2.0
    lean = lx - side * ly * 0.45
    loop = 1.0 - smooth(0.25, 1.0, sqrt(lean * lean * 1.0 + ly * ly * 0.35))
    tone = clamp01(0.72 + loop * 0.28)
    tone_n = g.pp(tone, at=[0, 0], label="Stitches")
    col = g.gradient(tone_n, [(0, "#cfcfcf"), (1, "#ffffff")], at=[200, 0], label="Knit white")
    g.output(col, at=[400, 0])
    return g
