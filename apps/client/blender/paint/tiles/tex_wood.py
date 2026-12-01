"""wood: near-white toon grain, multiplied over a part's own colour: two-tone bands along v with a thin darker line
at each change. Slow noise lets the bands drift together and apart, two grain "eyes" bend
them into rings. No planks, so it covers any face."""
import math
from fn import *
from mcbuild import Graph


def eye(x, y, ex, ey, rx, ry):
    """Gaussian bump around a wrapped centre (an elongated eye in the grain)."""
    dx = (frac(x - ex + 0.5) - 0.5) / rx
    dy = (frac(y - ey + 0.5) - 0.5) / ry
    return E("exp", [-(dx * dx + dy * dy)])


def build(s, size=1024):
    g = Graph(s, "wood", size)
    p = get2("$pos")
    x, y = sw1(p, 0), sw1(p, 1)
    drift = (vnoise(x, y, 2, 7.0) - 0.5) * 1.4 + (vnoise(x, y, 5, 2.0) - 0.5) * 0.35
    eyes = eye(x, y, 0.3, 0.28, 0.07, 0.17) * 1.6 + eye(x, y, 0.78, 0.74, 0.05, 0.12) * 1.2
    f = x * 6.0 + drift + eyes
    band = frac(f)
    mid = smooth(0.5, 0.55, band) * (1.0 - smooth(0.95, 1.0, band))
    line = smooth(0.46, 0.5, band) * (1.0 - smooth(0.54, 0.58, band))
    pores = vnoise2(x, y, 48, 6, 4.0)
    tone = clamp01(0.74 - mid * 0.2 - line * 0.26 + (pores - 0.5) * 0.1)
    tone_n = g.pp(tone, at=[0, 0], label="Grain")
    col = g.gradient(tone_n, [(0, "#b4b4b4"), (0.5, "#dcdcdc"), (1, "#ffffff")], at=[200, 0], label="Neutral white")
    g.output(col, at=[400, 0])
    return g
