"""Paints party-hat.webp in TextureCraft, from scratch every run.

    python3 paint_party_hat.py [port]      # a TextureCraft window with --control <port>

A soft shade where stripes, ruffle and pompom meet the cone, a faint paper grain on the cone, a darker
cut edge along both sides of every foil stripe and a crease in every notch of the ruffle, where its
lobes are gathered. The cone is tinted: greys only. Numbers mirror build_party_hat.py.
"""
import math
import sys

from paintkit import Painter, tone

HEAD_Y, HEAD_Z, HEAD_R, HEAD_DEPTH = 0.66, 0.2, 0.62, 0.9
SEAT, LEAN = (14, 31), (27, 12)
FOOT_R, HEIGHT, BULGE, SINK = 0.25, 0.285, 0.85, 0.012
STRIPES = 3
STRIPE = {"phase": 0.5, "half": 0.45, "twist": 2.4, "from": 0.03, "to": 0.9, "fade": 0.05, "lift": 0.003, "rise": 0.016, "taper": 0.6}
RUFFLE = {"tuck": 0.05, "reach": 0.08, "scallop": 0.5, "lobes": 12, "lift": 0.006, "thick": 0.032}


def add(a, b, k=1.0):
    return tuple(x + k * y for x, y in zip(a, b))


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def unit(a):
    length = math.sqrt(dot(a, a))
    return tuple(x / length for x in a)


def tilt(aside, forward):
    a, f = math.radians(aside), math.radians(forward)
    return (math.sin(a), math.cos(a) * math.cos(f), math.cos(a) * math.sin(f))


def inside(p):
    return (p[0] / HEAD_R) ** 2 + ((p[1] - HEAD_Y) / HEAD_R) ** 2 + ((p[2] - HEAD_Z) / (HEAD_R * HEAD_DEPTH)) ** 2 - 1


def land(p, direction, sink=SINK):
    low, high = -0.6, 0.6
    for _ in range(40):
        mid = (low + high) / 2
        low, high = (mid, high) if inside(add(p, direction, mid)) < 0 else (low, mid)
    return add(p, direction, low - sink)


def head_normal(p):
    return unit((p[0], p[1] - HEAD_Y, (p[2] - HEAD_Z) / HEAD_DEPTH**2))


AXIS = tilt(*LEAN)
SEAT_AT = land(add((0, HEAD_Y, HEAD_Z), tilt(*SEAT), HEAD_R), tilt(*SEAT))
TIP = add(SEAT_AT, AXIS, HEIGHT)
SIDE = unit(cross(AXIS, (0, 0, 1)))
FRONT = cross(SIDE, AXIS)


def radial(phi):
    return add(tuple(x * math.cos(phi) for x in SIDE), FRONT, math.sin(phi))


def foot(phi):
    return land(add(SEAT_AT, radial(phi), FOOT_R), AXIS)


def cone_at(s, phi):
    down = add(foot(phi), TIP, -1)
    axial = tuple(x * dot(down, AXIS) for x in AXIS)
    return add(add(TIP, axial, 1 - s), add(down, axial, -1), (1 - s) ** BULGE)


def cone_normal(s, phi, step=1e-3):
    along = add(cone_at(s + step, phi), cone_at(s - step, phi), -1)
    return unit(cross(along, add(cone_at(s, phi + step), cone_at(s, phi - step), -1)))


def stripe_edge(k, side, inset=0.85, rows=40):
    """A line along stripe `k` on its `side` (1 or -1), `inset` of its half width from the middle."""
    phase = STRIPE["phase"] + 2 * math.pi * k / STRIPES
    s0, s1 = STRIPE["from"] + 0.04, STRIPE["to"] - 0.05
    points = []
    for i in range(rows + 1):
        s = s0 + (s1 - s0) * i / rows
        fade = min(1.0, 0.25 + min(s - STRIPE["from"], STRIPE["to"] - s) / STRIPE["fade"])
        phi = phase + STRIPE["twist"] * s + side * STRIPE["half"] * fade * inset
        rise = STRIPE["rise"] * fade * (1 - STRIPE["taper"] * s)
        points.append(add(cone_at(s, phi), cone_normal(s, phi), STRIPE["lift"] + rise * math.sqrt(1 - inset**2) + 0.01))
    return points


def crease(phi):
    """A short line across the ruffle at angle `phi`, from under the cone to its edge, on its top."""
    at = foot(phi)
    up = head_normal(at)
    r = radial(phi)
    out = unit(add(r, up, -dot(r, up)))
    points = []
    for d, h in ((0.0, 1.0), (0.03, 1.0), (0.06, 0.8), (0.09, 0.5), (0.11, 0.2)):
        p = land(add(at, out, d), up, 0.0)
        points.append(add(p, head_normal(p), RUFFLE["lift"] + RUFFLE["thick"] * h + 0.01))
    return points


def paint(port):
    p = Painter("party-hat", port)
    cone = p.named("Partygelb")
    ruffle = p.named("Rüschencreme")[0]
    p.shade(0.5)
    p.pattern("paper", "noise", cone, low=tone(0.93), high=tone(1.04), scale=24)

    for k in range(STRIPES):
        part = f"Partytürkis__party_hat_stripe_{k}"
        p.layer(f"stripe {k} edges", [part])
        for side in (1, -1):
            p.stroke(part, stripe_edge(k, side, inset=0.93), tone(0.72), 0.012)

    p.layer("ruffle creases", [ruffle])
    lobes = RUFFLE["lobes"]
    for k in range(lobes):
        p.stroke(ruffle, crease((2 * k + 1) * math.pi / lobes), tone(0.6), 0.026)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7913)
