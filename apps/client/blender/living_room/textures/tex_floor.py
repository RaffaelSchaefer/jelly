"""floor: honey wooden boards, six across, two staggered joints per board and tile."""
from fn import *
from mcbuild import Graph

BOARDS = 6.0


def build(s, size=1024):
    g = Graph(s, "floor", size)
    p = get2("$pos")
    x, y = sw1(p, 0), sw1(p, 1)
    bx = x * BOARDS
    i = floor(bx)                       # board index 0..5
    lu = bx - i                         # 0..1 across the board
    a = hash1(i + 3.0)                  # first joint
    length = 0.42 + 0.16 * hash1(i + 11.0)
    t = frac(y - a)                     # 0..1 along the column from the first joint
    seg = ifelse(t < length, 0.0, 1.0)
    piece = i * 2.0 + seg               # 12 board pieces per tile

    # Tone per piece, a long soft streak and the grain lines.
    tone = 0.18 + 0.64 * hash1(piece * 1.7 + 5.0)
    streak = vnoise(x * 1.0, y, 4, 2.0)
    warp = (vnoise(x, y, 6, 4.0) - 0.5) * 0.9 + hash1(piece + 9.0) * 3.0
    gl = frac(lu * 4.0 + warp)          # four grain lines per board
    grain = smooth(0.0, 0.12, gl) * (1.0 - smooth(0.2, 0.34, gl))
    toneval = clamp01(tone + (streak - 0.5) * 0.25 - grain * 0.16)
    tone_n = g.pp(toneval, at=[0, 0], label="Board tone")
    wood = g.gradient(tone_n, [(0, "#eaa45f"), (0.5, "#f4bd80"), (1, "#ffdcab")], at=[200, 0], label="Honey")

    # Grooves: the long sides and the two joints, in board-local distances (uv).
    du = mn(lu, 1.0 - lu) / BOARDS
    dv = mn(mn(t, fabs(t - length)), 1.0 - t)
    groove = 1.0 - smooth(0.0012, 0.0032, mn(du, dv))
    groove_n = g.pp(groove, at=[0, 200], label="Grooves")

    # Toon bevel: a light lip on the left of each board and at the start of each piece,
    # a soft shade on the right side.
    lip = (1.0 - smooth(0.004, 0.011, lu / BOARDS)) + (1.0 - smooth(0.004, 0.011, mn(t, fabs(t - length))))
    lip_n = g.pp(clamp01(lip), at=[0, 400], label="Bevel light")
    shade_n = g.pp(1.0 - smooth(0.0, 0.03, (1.0 - lu) / BOARDS), at=[0, 600], label="Bevel shade")

    light = g.uniform("#fff0d2", at=[200, 400])
    dark = g.uniform("#d98d52", at=[200, 600])
    gap = g.uniform("#c47a48", at=[200, 200])
    b1 = g.blend(light, wood, lip_n, opacity=0.55, at=[400, 300], label="Lip")
    b2 = g.blend(dark, b1, shade_n, opacity=0.35, at=[600, 300], label="Shade")
    b3 = g.blend(gap, b2, groove_n, opacity=1.0, at=[800, 300], label="Gaps")
    g.output(b3, at=[1000, 300])
    return g
