"""fabric: near-white neutral soft cloth (tinted by the material colour), linen weave and plush mottling."""
from fn import *
from mcbuild import Graph

THREADS = 48.0


def build(s, size=1024):
    g = Graph(s, "fabric", size)
    p = get2("$pos")
    x, y = sw1(p, 0), sw1(p, 1)
    wx = 0.5 + 0.5 * cos(x * THREADS * 6.2831853)
    wy = 0.5 + 0.5 * cos(y * THREADS * 6.2831853)
    over = ((floor(x * THREADS) + floor(y * THREADS)) % 2.0)
    weave = lerp(wx, wy, over)
    slub = vnoise(x * 1.0, y, 24, 5.0)   # uneven threads
    mottle = fbm(x, y, 3, 3, 8.0)
    tone = clamp01(0.62 + (weave - 0.5) * 0.22 + (slub - 0.5) * 0.18 + (mottle - 0.5) * 0.45)
    tone_n = g.pp(tone, at=[0, 0], label="Linen")
    col = g.gradient(tone_n, [(0, "#e6e6e6"), (1, "#ffffff")], at=[200, 0], label="Neutral white")
    g.output(col, at=[400, 0])
    return g
