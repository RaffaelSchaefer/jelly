"""Paints atlas_media.webp onto the media area (TV wall, shelves, lamp, arcade) from scratch.

    python3 paint_media.py         (TextureCraft on port 7881, paint/media.glb from --paint)

Points are module numbers in the unscaled Blender frame; parts are picked by name prefix and, where
there are several, by the centroid nearest to a point. Nothing here knows a UV number.
"""
import math
import sys
import time

from paintkit import Painter

T0 = time.time()
p = Painter("media", port=7881, resolution=2048)
print(f"open {time.time() - T0:.0f}s")


# ---------------------------------------------------------------- helpers

def centroid(name):
    pts = p.parts[name]["positions"]
    return tuple(sum(q[i] for q in pts) / len(pts) for i in range(3))


def part(prefix, near=None):
    names = [n for n in p.colours if n.split("__", 1)[1].startswith(prefix)]
    assert names, prefix
    if near is None:
        assert len(names) == 1, names
        return names[0]
    return min(names, key=lambda n: math.dist(centroid(n), near))


def turn(at, angle, local):
    """Local (x, y, z) of a group at `at` turned by `angle` around z, to world."""
    x, y, z = local
    c, s = math.cos(angle), math.sin(angle)
    return (at[0] + c * x - s * y, at[1] + s * x + c * y, at[2] + z)


def rrect(w, h, r, steps=3):
    """Points (a, b) around a rounded rectangle, centred."""
    out = []
    for corner, (ca, cb) in enumerate(((1, -1), (1, 1), (-1, 1), (-1, -1))):
        for k in range(steps + 1):
            a = -math.pi / 2 + (corner + k / steps) * math.pi / 2
            out.append((ca * (w / 2 - r) + r * math.cos(a), cb * (h / 2 - r) + r * math.sin(a)))
    return out


def ellipse(rx, rz, n=16):
    return [(rx * math.cos(math.tau * i / n), rz * math.sin(math.tau * i / n)) for i in range(n)]


def layer(name):
    """Two paint layers for a section: filled shapes below, lines and dots above (a path sublayer
    would otherwise cover the brush strokes of its own layer)."""
    p.shape_layer = p.s.run("layer.add.paint", {"name": name + " shapes"})["layer"]
    p.paint_layer = p.s.run("layer.add.paint", {"name": name + " lines"})["layer"]


# Brush sizes are a share of UV space: at 2048 with the even texel density one size step is about
# 0.075 room units on the model. `width` turns a wanted width on the model into a brush size.
UNIT = 0.075


def width(units):
    return units / UNIT


def line(name, pts, colour, units):
    p.stroke(name, list(pts), colour, size=width(units), step=0.01)


def loop(name, pts, colour, units):
    line(name, list(pts) + [pts[0]], colour, units)


def fill_poly(name, pts, colour):
    """A filled shape through 3D points on one face of a part (one UV island)."""
    uvs = [p.uv(name, q) for q in pts]
    p.s.run("layer.select", {"layer": p.shape_layer, "target": "content"})
    p.s.run("tool.material", {"channel": "baseColor", "color": colour})
    p.s.run("tool.path", {"uvPoints": uvs, "closed": True, "fill": True, "commit": True})


def dot(name, point, colour, units):
    uv = p.uv(name, point)
    p.stroke_uv([uv, [uv[0] + 0.0002, uv[1]]], colour, width(units))


def front(cx, y, cz):
    """Maps (a, b) in a wall-parallel plane (x right, z up) at depth y to 3D points."""
    return lambda pts: [(cx + a, y, cz + b) for a, b in pts]


def circle(cx, cy, r, n=16):
    return [(cx + r * math.cos(math.tau * i / n), cy + r * math.sin(math.tau * i / n)) for i in range(n)]


# ---------------------------------------------------------------- recolours on whole parts

leaves = sorted(n for n in p.colours if n.startswith("leaf__"))
p.fill("leaf light", "#3cc47e", leaves[1::3])
p.fill("leaf deep", "#178f55", leaves[2::3])
p.fill("vine", "#1d9450", [n for n in p.colours if "shelf_vine" in n])
p.fill("soil", "#5e3b25", [part("shelf_soil")])
p.fill("plinth", "#6b4226", [part("trophy_plinth")])


# ---------------------------------------------------------------- TV wall (root at y 6)

layer("sideboard doors")
DOORS = (("lilac", "#9b6cf0", "#5a2db0", 1), ("peach", "#f7976f", "#c24f2a", 1), ("blue", "#4f80f5", "#1440b0", -1))
for index, (key, light, dark, knob) in enumerate(DOORS):
    x = (index - 1) * 1.92
    name = f"{key}__sideboard_door_{index}"
    ys = [q[1] for q in p.parts[name]["positions"]]
    at = front(x - 0.1 * knob, min(ys) - 0.06, 0.62)
    fill_poly(name, at(rrect(1.2, 0.38, 0.08)), light)
    loop(name, at(rrect(1.2, 0.38, 0.08)), dark, 0.035)
    # a finger groove beside the knob
    kx = x + 0.68 * knob
    line(name, [(kx, min(ys) - 0.06, 0.62 + 0.1), (kx, min(ys) - 0.06, 0.62 + 0.16)], dark, 0.025)
print(f"doors {time.time() - T0:.0f}s")

layer("tv and speakers")
tv = part("tv")
loop(tv, front(0, 5.68, 3.0)(rrect(4.4, 2.5, 0.06, steps=2)), "#3d448c", 0.022)
fill_poly(tv, front(0, 5.68, 1.735)([(-0.18, -0.018), (0.18, -0.018), (0.18, 0.018), (-0.18, 0.018)]), "#2a2f66")
dot(tv, (1.95, 5.68, 1.735), "#23f5dc", 0.04)
for side in ("left", "right"):
    name = part(f"speaker_{side}")
    x = -3.55 if side == "left" else 3.55
    y = min(q[1] for q in p.parts[name]["positions"]) - 0.06
    panel = front(x, y, 0.93)(rrect(0.64, 1.56, 0.14))
    fill_poly(name, panel, "#2c3274")
    loop(name, panel, "#5d52c8", 0.03)
    loop(name, front(x, y, 0.93)(rrect(0.56, 1.48, 0.1)), "#3b4290", 0.012)
    for z, radius in ((1.33, 0.19), (0.68, 0.28)):
        loop(name, front(x, y, z)(circle(0, 0, radius * 1.06 + 0.07, 24)), "#3b4290", 0.016)
    fill_poly(name, front(x, y, 0.27)(rrect(0.16, 0.05, 0.02, steps=1)), "#f1a5f3")
print(f"tv {time.time() - T0:.0f}s")

layer("console and games")
CONSOLE = ((-1.55, 5.38, 1.12), 0.12)
console = part("console")
on_top = lambda lx, ly: turn(*CONSOLE, (lx, ly, 0.33))
on_front = lambda lx, lz: turn(*CONSOLE, (lx, -0.42, lz))
fill_poly(console, [on_top(a, b) for a, b in [(0.12, -0.27), (0.5, -0.27), (0.5, 0.27), (0.12, 0.27)]], "#e2dbfa")
line(console, [on_top(0.1, -0.3), on_top(0.1, 0.3)], "#b9b0dc", 0.02)
for ly in (-0.18, -0.12, -0.06, 0.0, 0.06, 0.12, 0.18):
    line(console, [on_top(-0.46, ly), on_top(-0.12, ly)], "#bdb5dd", 0.016)
dot(console, on_top(0.31, 0.0), "#c9c1ea", 0.09)
dot(console, on_top(0.31, 0.0), "#8045df", 0.035)
line(console, [on_front(-0.46, 0.065), on_front(0.0, 0.065)], "#8f87bd", 0.018)
for lx in (0.16, 0.24):
    dot(console, on_front(lx, 0.07), "#6f68a0", 0.028)
dot(console, on_front(0.42, 0.075), "#2059ed", 0.05)
for index, key in enumerate(("peach", "blue", "green", "rose")):
    name = f"{key}__game_case_{index}"
    case = ((1.55, 5.38, 1.16 + index * 0.08), index * 0.22 - 0.35)
    line(name, [turn(*case, (-0.24, -0.48, 0)), turn(*case, (0.24, -0.48, 0))], "#fff4e0", 0.024)
    dot(name, turn(*case, (-0.2, -0.48, 0)), "#1b1f4b", 0.02)
top = ((1.55, 5.38, 1.16 + 3 * 0.08), 3 * 0.22 - 0.35)
cover = lambda pts: [turn(*top, (a, b, 0.1)) for a, b in pts]
fill_poly("rose__game_case_3", cover([(-0.25, 0.24), (0.25, 0.24), (0.25, 0.37), (-0.25, 0.37)]), "#fff4e0")
fill_poly("rose__game_case_3", cover(ellipse(0.15, 0.15, 24)), "#f2c11d")
fill_poly("rose__game_case_3", cover([(a, b) for a, b in ellipse(0.075, 0.075, 16)]), "#8045df")
line("rose__game_case_3", cover([(-0.18, 0.305), (0.1, 0.305)]), "#e8619f", 0.03)
print(f"console {time.time() - T0:.0f}s")

layer("sign board")
board = part("sign_board")
loop(board, front(5.5, 5.87, 3.64)(rrect(1.9, 1.34, 0.2)), "#3b3288", 0.03)
for a in (-0.9, 0.9):
    for b in (-0.62, 0.62):
        dot(board, (5.5 + a, 5.87, 3.64 + b), "#c8d0de", 0.06)
        dot(board, (5.5 + a, 5.87, 3.64 + b), "#8f97c8", 0.02)


# ---------------------------------------------------------------- shelves (root at -5.6, 6)

layer("books")
# (band, title block, lettering) per cover colour
SPINES = {"blue": ("#f2c11d", "#fff4e0", "#2059ed"), "peach": ("#fff4e0", "#8045df", "#fff4e0"),
          "lilac": ("#f2c11d", "#fff4e0", "#8045df"), "green": ("#fff4e0", "#f2c11d", "#1b1f4b"),
          "rose": ("#fff4e0", "#8045df", "#fff4e0"), "gold": ("#1b1f4b", "#e8619f", "#fff4e0"),
          "white": ("#8045df", "#1fa3e6", "#fff4e0")}
x = -1.2
for index, key in enumerate(("blue", "peach", "lilac", "green", "rose", "gold", "white", "blue")):
    tall = 0.62 + 0.12 * ((index * 7) % 3)
    thick = 0.14 + 0.03 * ((index * 5) % 2)
    deep = 0.38 + 0.04 * ((index * 3) % 3)
    band, title, letters = SPINES[key]
    name = f"{key}__book_{index}"
    y = 6 - 0.08 - deep - 0.05
    wx, w = x - 5.6, thick / 2 - 0.03
    for z in (2.55 + 0.07, 2.55 + tall - 0.07):
        line(name, [(wx - w, y, z), (wx + w, y, z)], band, 0.03)
    mid, half = 2.55 + tall * 0.55, 0.1 + 0.03 * (index % 2)
    tw = thick / 2 - 0.035
    fill_poly(name, [(wx - tw, y, mid - half), (wx + tw, y, mid - half), (wx + tw, y, mid + half), (wx - tw, y, mid + half)], title)
    line(name, [(wx, y, mid - half + 0.035), (wx, y, mid + half - 0.035)], letters if title != letters else band, 0.012)
    dot(name, (wx, y, 2.55 + 0.2), band, 0.035)
    x += thick + 0.012
lean, angle = (x + 0.12 - 5.6, 2.88), 0.35
spine = lambda lx, lz: (lean[0] + lx * math.cos(angle) + lz * math.sin(angle), 6 - 0.28 - 0.25, lean[1] - lx * math.sin(angle) + lz * math.cos(angle))
for lz in (-0.28, 0.28):
    line("rose__book_leaning", [spine(-0.058, lz), spine(0.058, lz)], "#fff4e0", 0.03)
fill_poly("rose__book_leaning", [spine(-0.035, -0.12), spine(0.035, -0.12), spine(0.035, 0.12), spine(-0.035, 0.12)], "#8045df")
print(f"books {time.time() - T0:.0f}s")

layer("thesis")
# The bound thesis under the trophy (0.62 x 0.44 x 0.17 around (-4.75, 5.7, 2.635)): gold lettering
# along its spine between two pairs of bands, the page block showing at both ends.
THESIS = 0.17
thesis = part("book_thesis")
spine = front(-4.75, 5.48, 2.55 + THESIS / 2)
GLYPHS = {"T": [[(0, 1), (1, 1)], [(0.5, 1), (0.5, 0)]],
          "H": [[(0, 0), (0, 1)], [(1, 0), (1, 1)], [(0, 0.5), (1, 0.5)]],
          "E": [[(1, 1), (0, 1), (0, 0), (1, 0)], [(0, 0.5), (0.8, 0.5)]],
          "S": [[(1, 0.82), (0.75, 1), (0.25, 1), (0, 0.82), (0, 0.64), (0.25, 0.5), (0.75, 0.5), (1, 0.36), (1, 0.18), (0.75, 0), (0.25, 0), (0, 0.18)]],
          "I": [[(0.5, 0), (0.5, 1)], [(0.2, 1), (0.8, 1)], [(0.2, 0), (0.8, 0)]]}
wide, tall, gap = 0.05, 0.085, 0.024
left = -(6 * wide + 5 * gap) / 2
for index, letter in enumerate("THESIS"):
    for path in GLYPHS[letter]:
        line(thesis, spine([(left + index * (wide + gap) + a * wide, (b - 0.5) * tall) for a, b in path]), "#f2c11d", 0.014)
for a in (-0.275, -0.25, 0.25, 0.275):
    line(thesis, spine([(a, -0.05), (a, 0.05)]), "#f2c11d", 0.01)
for side in (-1, 1):
    x = -4.75 + side * 0.31
    fill_poly(thesis, [(x, 5.53, 2.55 + 0.04), (x, 5.89, 2.55 + 0.04), (x, 5.89, 2.55 + THESIS - 0.04), (x, 5.53, 2.55 + THESIS - 0.04)], "#fff4e0")
    for z in (2.55 + 0.07, 2.55 + THESIS - 0.07):
        line(thesis, [(x, 5.55, z), (x, 5.87, z)], "#d9c7a3", 0.006)
print(f"thesis {time.time() - T0:.0f}s")

layer("trophy and plush")
plinth = part("trophy_plinth")
plaque = front(-4.75, 5.48, 2.61 + THESIS)
fill_poly(plinth, plaque(rrect(0.26, 0.07, 0.015, steps=1)), "#f2c11d")
loop(plinth, plaque(rrect(0.235, 0.05, 0.01, steps=1)), "#c8941a", 0.006)
# No star on the cup: the lathe has a seam down its front, a filled shape there splits.
# Faces: blush and a small smile (no belly patch, it would cross the seam down the body).
PLUSH = (((-6.4, 5.7, 3.75), 0.2, 0.42), ((-5.75, 5.7, 3.75), -0.3, 0.32))
for at, angle, s in PLUSH:
    head = part("plush_head", turn(at, angle, (0, 0, 0.72 * s)))
    for side in (-1, 1):
        dot(head, turn(at, angle, (side * 0.205 * s, -0.45 * s, 0.655 * s)), "#ff8fb8", 0.13 * s)
    smile = [turn(at, angle, (a * s, -0.45 * s, (0.655 - 0.022 * math.cos(a / 0.075 * math.pi / 2)) * s)) for a in (-0.075, -0.05, -0.025, 0.0, 0.025, 0.05, 0.075)]
    line(head, smile, "#1b1f4b", 0.011)
print(f"plush {time.time() - T0:.0f}s")

layer("pot")
pot = part("shelf_pot")
centre = (-4.75, 5.7, 3.75)
ring = lambda r, z, n=32: [(centre[0] + r * math.cos(math.tau * i / n), centre[1] + r * math.sin(math.tau * i / n), centre[2] + z) for i in range(n)]
front_half = lambda pts: [q for q in pts if q[1] < centre[1] + 0.05]
loop(pot, ring(0.26, 0.235), "#fff4e0", 0.045)
for i, q in enumerate(front_half(ring(0.24, 0.1, 18))):
    dot(pot, q, "#fff4e0" if i % 2 else "#ffd36b", 0.035)


# ---------------------------------------------------------------- arcade (root at 6.55, 4.75, turned -0.55)

layer("arcade")
ARC = ((6.55, 4.75, 0), -0.55)
arc = lambda lx, ly, lz: turn(*ARC, (lx, ly, lz))
body = part("arcade_body")
fill_poly(body, [arc(-0.5, -0.56, 0.03), arc(0.5, -0.56, 0.03), arc(0.5, -0.56, 0.17), arc(-0.5, -0.56, 0.17)], "#5a2db0")
for lx in (-0.22, 0.22):
    line(body, [arc(lx, -0.38, 2.98), arc(lx, 0.4, 2.98)], "#f2c11d", 0.045)
deck = math.atan2(1.3 - 1.12, -0.44 + 0.85)


def on_deck(lx, ly):
    """A point just above the control deck: (lx, ly) in its own plane."""
    py, pz = ly, 0.07
    y = py * math.cos(deck) - pz * math.sin(deck)
    z = py * math.sin(deck) + pz * math.cos(deck)
    return arc(lx, -0.66 + y, 1.235 + z)


panel = part("arcade_panel")
loop(panel, [on_deck(a, b) for a, b in rrect(1.1, 0.32, 0.06)], "#8045df", 0.025)
for index in range(3):
    cx, cy = index * 0.18, -0.02 * index
    loop(panel, [on_deck(a, b) for a, b in circle(cx, cy, 0.095, 18)], "#4b50a8", 0.02)
loop(panel, [on_deck(a, b) for a, b in circle(-0.3, -0.04, 0.13, 20)], "#4b50a8", 0.02)
for k in range(8):
    t = math.tau * k / 8
    line(panel, [on_deck(-0.3 + 0.09 * math.cos(t), -0.04 + 0.09 * math.sin(t)), on_deck(-0.3 + 0.115 * math.cos(t), -0.04 + 0.115 * math.sin(t))], "#6b70c0", 0.01)
for lx, colour in ((-0.08, "#f7f3ff"), (0.0, "#f1a5f3")):
    line(panel, [on_deck(lx - 0.02, 0.1), on_deck(lx + 0.02, 0.1)], colour, 0.022)
door = part("arcade_door")
at_door = lambda pts: [arc(a, -0.6, 0.48 + b) for a, b in pts]
loop(door, at_door(rrect(0.5, 0.45, 0.05)), "#8f97c8", 0.025)
for a in (-0.12, 0.12):
    fill_poly(door, at_door([(a - 0.06, 0.135), (a + 0.06, 0.135), (a + 0.06, 0.175), (a - 0.06, 0.175)]), "#fff4e0")
    line(door, at_door([(a - 0.03, 0.155), (a + 0.03, 0.155)]), "#e8619f", 0.012)
fill_poly(door, at_door([(-0.12, -0.2), (0.12, -0.2), (0.12, -0.12), (-0.12, -0.12)]), "#3c418c")
line(door, at_door([(-0.08, -0.16), (0.08, -0.16)]), "#23163f", 0.015)
dot(door, arc(0, -0.6, 0.395), "#f2c11d", 0.04)
dot(door, arc(0, -0.6, 0.395), "#5a3a10", 0.012)
for a in (-0.21, 0.21):
    for b in (-0.18, 0.18):
        dot(door, arc(a, -0.6, 0.48 + b), "#8f97c8", 0.018)
tilt = math.atan2(-0.28 + 0.44, 2.32 - 1.3)
mid = (0, (-0.28 - 0.44) / 2, (2.32 + 1.3) / 2)
out, up = (0, -math.cos(tilt), math.sin(tilt)), (0, math.sin(tilt), math.cos(tilt))
bezel = part("arcade_bezel")
loop(bezel, [arc(a, mid[1] + out[1] * 0.1 + up[1] * b, mid[2] + out[2] * 0.1 + up[2] * b) for a, b in rrect(1.06, 0.86, 0.04, steps=2)], "#3c418c", 0.018)
print(f"arcade {time.time() - T0:.0f}s")

p.shade(0.3, resolution=2048)
print(p.publish(size=2048, quality=82, sharp=True))
p.save()
print(f"done {time.time() - T0:.0f}s")
