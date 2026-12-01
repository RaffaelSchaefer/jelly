"""Paints hollow-helmet.webp in TextureCraft, from scratch every run.

    python3 paint_hollow_helmet.py [port]      # a TextureCraft window with --control <port>

The pale shell gets a soft shade where the horns grow out of it and fine growth lines like a shell
or a horn: rings across each horn, closer towards the tip, and two lines that follow the face
opening round the brow and down the cheeks. The helmet is
one part. Numbers mirror build_hollow_helmet.py.
"""
import math
import sys

from paintkit import Painter, tone

HEAD_Y, HEAD_Z, HEAD_R, HEAD_DEPTH = 0.66, 0.2, 0.62, 0.9
OUTER = HEAD_R + 0.045
OPENING = {"centre": 0.6, "half": 0.5, "top": 0.31, "bottom": 0.36, "power": 2.4}
BOTTOM = 0.36
HORN = {"centre": (0.4, 1.26), "radius": 0.25, "start": -62, "end": 70, "z": 0.2, "lean": 25, "thick": 0.125, "tip": 0.07, "balls": 12}


def horn_balls():
    """The horn at +x as balls (x, y, z, radius) along its arc, like the generator."""
    h, lean, out = HORN, math.radians(HORN["lean"]), []
    for n in range(h["balls"]):
        t = n / (h["balls"] - 1)
        angle = math.radians(h["start"] + (h["end"] - h["start"]) * t)
        x, y = h["centre"][0] + h["radius"] * math.cos(angle), h["centre"][1] + h["radius"] * math.sin(angle)
        rise = y - out[0][1] if out else 0.0
        root = out[0][1] if out else y
        out.append((x, root + rise * math.cos(lean), h["z"] - rise * math.sin(lean), h["thick"] + (h["tip"] - h["thick"]) * t))
    return out


def along_horn(t):
    """The centre, radius and unit direction of the horn at `t` (0 root, 1 tip) along its arc."""
    balls = horn_balls()
    f = t * (len(balls) - 1)
    i = min(int(f), len(balls) - 2)
    a, b, w = balls[i], balls[i + 1], f - i
    centre = tuple(a[k] + (b[k] - a[k]) * w for k in range(3))
    d = tuple(b[k] - a[k] for k in range(3))
    length = math.sqrt(sum(c * c for c in d))
    return centre, a[3] + (b[3] - a[3]) * w, tuple(c / length for c in d)


def ring(centre, radius, axis, count=28):
    """A circle of `radius` round `axis` through `centre`."""
    helper = (0.0, 0.0, 1.0) if abs(axis[2]) < 0.9 else (1.0, 0.0, 0.0)
    u = (axis[1] * helper[2] - axis[2] * helper[1], axis[2] * helper[0] - axis[0] * helper[2], axis[0] * helper[1] - axis[1] * helper[0])
    length = math.sqrt(sum(c * c for c in u))
    u = tuple(c / length for c in u)
    v = (axis[1] * u[2] - axis[2] * u[1], axis[2] * u[0] - axis[0] * u[2], axis[0] * u[1] - axis[1] * u[0])
    return [tuple(centre[k] + radius * (math.cos(a) * u[k] + math.sin(a) * v[k]) for k in range(3)) for a in (2 * math.pi * j / count for j in range(count + 1))]


def on_shell(x, y, out=0.05):
    """A point just in front of the shell seen from the front at (x, y)."""
    h = y - HEAD_Y
    return (x, y, HEAD_Z + HEAD_DEPTH * math.sqrt(max(OUTER * OUTER - x * x - h * h, 0.0)) + out)


def opening_line(grow):
    """The face opening's outline grown by `grow` each way, from one cheek over the brow to the
    other, cut where the guards end."""
    o, line = OPENING, []
    for j in range(81):
        t = 2 * math.pi * j / 80 - math.pi / 2
        c, s = math.cos(t), math.sin(t)
        reach = (o["top"] if s > 0 else o["bottom"]) + grow
        x = (o["half"] + grow) * math.copysign(abs(c) ** (2 / o["power"]), c)
        y = o["centre"] + reach * math.copysign(abs(s) ** (2 / o["power"]), s)
        if y >= BOTTOM + 0.03:
            line.append((x, y))
    return line


def paint(port):
    p = Painter("hollow-helmet", port)
    shell = p.named("Hohlschale")[0]
    p.shade(0.5)

    # Growth lines round the face opening, fainter further out.
    p.layer("shell lines", [shell])
    for grow, colour in ((0.08, tone(0.55)), (0.16, tone(0.64))):
        p.stroke(shell, [on_shell(x, y) for x, y in opening_line(grow)], colour, 0.012)

    # Growth rings across each horn, closer together towards the tip.
    for side in (1, -1):
        p.layer(f"horn rings {side}", [shell])
        for t in (0.24, 0.44, 0.6, 0.73):
            (cx, cy, cz), radius, (dx, dy, dz) = along_horn(t)
            p.stroke(shell, [(side * x, y, z) for x, y, z in ring((cx, cy, cz), radius + 0.02, (dx, dy, dz))], tone(0.55), 0.014)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7914)
