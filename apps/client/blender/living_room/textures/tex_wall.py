"""wall: pale lilac wallpaper, two stripe pairs per tile, sparkles in the light stripes."""
from fn import *
from mcbuild import Graph

STRIPES = 4.0


def sparkle(dx, dy, r):
    """1 inside a four-point star (astroid) of radius r, soft edge."""
    d = sqrt(fabs(dx)) + sqrt(fabs(dy))
    return 1.0 - smooth(sqrt(lift(r)) - 0.012, sqrt(lift(r)) + 0.012, d)


def dot(dx, dy, r):
    d = sqrt(dx * dx + dy * dy)
    return 1.0 - smooth(r - 0.003, r + 0.003, d)


def build(s, size=1024):
    g = Graph(s, "wall", size)
    p = get2("$pos")
    x, y = sw1(p, 0), sw1(p, 1)
    sx = x * STRIPES
    k = floor(sx)
    lu = sx - k
    odd = k % 2.0                       # 0: wide pale stripe, 1: deeper stripe
    stripe_n = g.pp(odd, at=[0, 0], label="Stripes")

    # Paper: soft cloudy mottling, very low contrast.
    paper_n = g.pp(fbm(x, y, 4, 3, 1.0), at=[0, 200], label="Paper")
    pale = g.gradient(paper_n, [(0, "#e2d7ff"), (1, "#ebe3ff")], at=[200, 200], label="Pale lilac")
    deep = g.gradient(paper_n, [(0, "#cdbdfb"), (1, "#d6c8fd")], at=[200, 350], label="Deep lilac")
    base = g.blend(deep, pale, stripe_n, at=[400, 250], label="Stripe colours")

    # Thin light pinstripes on both sides of each deep stripe.
    edge = mn(fabs(lu - 0.06), fabs(lu - 0.94))
    pin = (1.0 - smooth(0.006, 0.012, edge)) * odd
    pin_n = g.pp(pin, at=[0, 450], label="Pinstripes")

    # Motifs centred in the pale stripes: a sparkle, and a dot half a step lower.
    cx = lu - 0.5
    row = y * 4.0
    cy = (frac(row + 0.5 * floor(k / 2.0)) - 0.5) / STRIPES
    cy2 = (frac(row + 0.5 + 0.5 * floor(k / 2.0)) - 0.5) / STRIPES
    star = sparkle(cx / STRIPES, cy, 0.05) * (1.0 - odd)
    dots = dot(cx / STRIPES, cy2, 0.014) * (1.0 - odd)
    star_n = g.pp(star, at=[0, 650], label="Sparkles")
    dot_n = g.pp(dots, at=[0, 850], label="Dots")

    white = g.uniform("#f6f1ff", at=[200, 450])
    motif = g.uniform("#c3aef8", at=[200, 650])
    dotc = g.uniform("#f3b8f0", at=[200, 850])
    b1 = g.blend(white, base, pin_n, opacity=0.9, at=[600, 400], label="Pins")
    b2 = g.blend(motif, b1, star_n, at=[800, 500], label="Sparkle")
    b3 = g.blend(dotc, b2, dot_n, at=[1000, 600], label="Dot")
    g.output(b3, at=[1200, 600])
    return g
