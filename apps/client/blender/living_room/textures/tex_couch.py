"""couch: sunny yellow upholstery: soft heathered twill (fine diagonal ribs), slubby threads
and gentle cloudy mottling. Low contrast, so cushions read as one soft fabric."""
from fn import *
from mcbuild import Graph

TWILL = 40.0


def build(s, size=1024):
    g = Graph(s, "couch", size)
    p = get2("$pos")
    x, y = sw1(p, 0), sw1(p, 1)
    twill = 0.5 + 0.5 * cos((x + y) * TWILL * 6.2831853)       # integer period along both axes
    slub = vnoise2(x, y, 64, 16, 5.0)                         # uneven threads along u
    mottle = fbm(x, y, 3, 3, 3.0)
    tone = clamp01(0.5 + (twill - 0.5) * 0.16 + (slub - 0.5) * 0.22 + (mottle - 0.5) * 0.55)
    tone_n = g.pp(tone, at=[0, 0], label="Twill")
    col = g.gradient(tone_n, [(0, "#e2a43f"), (0.5, "#f2c25c"), (1, "#ffdf8c")], at=[200, 0], label="Mustard to butter")
    g.output(col, at=[400, 0])
    return g
