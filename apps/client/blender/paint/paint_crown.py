"""Paints crown.webp in TextureCraft, from scratch every run.

    python3 paint_crown.py [port]      # a TextureCraft window with --control <port>

The band gets two engraved grooves, so a raised middle band carries heart and gems, and soft
contact shade where the stones sit in it. Every point gets an engraved arch inside its edge. The
velvet cushion (tinted: greys only) gets a soft pile and gathered pleats running down from its
top. Gold stays clean: no scratches, no baked gloss. Numbers mirror build_crown.py.
"""
import math
import sys

from paintkit import Painter, tone

# build_crown.py and shapes.py
TILT = {"forward": math.radians(13), "side": math.radians(8)}
HEAD_Y, HEAD_Z, HEAD_DEPTH, HEAD_R = 0.66, 0.2, 0.9, 0.62
BAND = {"radius": 0.38, "height": 0.573, "radial": 0.055, "half": 0.085}
POINT = {"radius": 0.335, "valley": 0.655, "width": 0.41, "half": 0.042, "flare": 0.2}
POINTS = [(0, 0.95), (66, 0.85), (-66, 0.85), (147, 0.78), (-147, 0.78)]
PEARL = 0.05
CAP = {"radius": 0.345, "dome": 0.25}


def place(p):
    """The crown's upright frame to the cosmetic's: tipped forward, then aside, squashed in depth."""
    x, y, z = p
    s, c = math.sin(-TILT["side"]), math.cos(-TILT["side"])
    x, y = c * x - s * y, s * x + c * y  # around z
    f, g = math.sin(TILT["forward"]), math.cos(TILT["forward"])
    y, z = g * y - f * z, f * y + g * z  # around x
    return (x, HEAD_Y + y, HEAD_Z + z * HEAD_DEPTH)


def around(angle, radius, height):
    a = math.radians(angle)
    return (radius * math.sin(a), height, radius * math.cos(a))


def on_point(angle, x, y, out):
    """A point of the flat point's frame (x along the crown, y up from the valley) `out` in front
    of its face."""
    return place(around(angle + math.degrees(x / POINT["radius"]), POINT["radius"] + POINT["half"] + out + POINT["flare"] * y, POINT["valley"] + y))


def unplace(p):
    """The inverse of `place`: back into the crown's upright frame."""
    x, y, z = p[0], p[1] - HEAD_Y, (p[2] - HEAD_Z) / HEAD_DEPTH
    f, g = math.sin(TILT["forward"]), math.cos(TILT["forward"])
    y, z = g * y + f * z, -f * y + g * z
    s, c = math.sin(-TILT["side"]), math.cos(-TILT["side"])
    return (c * x + s * y, -s * x + c * y, z)


def arch(vertices, angle, inset=0.05, step=0.012):
    """An engraved line `inset` inside the outline of a point, from one foot over the tip to the
    other, in the point's flat frame (x along the crown, y up from the valley). The outline comes
    from the point's own vertices, so it follows the rounded gumdrop."""
    half = {}
    for v in vertices:
        x, y, z = unplace(v)
        along = math.radians(math.degrees(math.atan2(x, z)) - angle) * POINT["radius"]
        row = round((y - POINT["valley"]) / step)
        half[row] = max(half.get(row, 0.0), abs(along))
    right = [(half[row] - inset, row * step) for row in sorted(half) if row * step >= 0.035 and half[row] > inset]
    # Smooth the rows a little; the top closes where both sides meet.
    smooth = [(sum(x for x, _ in right[max(0, i - 1) : i + 2]) / len(right[max(0, i - 1) : i + 2]), y) for i, (_, y) in enumerate(right)]
    smooth.append((0.0, smooth[-1][1] + 0.6 * step))
    return [(-x, y) for x, y in reversed(smooth)] + smooth[1:]


def paint(port):
    p = Painter("crown", port)
    band = p.named("Kronengold__crown_band")[0]
    cap = p.named("Kronensamt")[0]
    points = p.named("Kronenzacken")
    p.shade(0.4)

    # Two engraved grooves round the band: a raised middle band holds heart and gems.
    p.layer("band grooves", [band])
    front = BAND["radius"] + BAND["radial"] + 0.02
    for height in (BAND["height"] - 0.058, BAND["height"] + 0.058):
        ring = [place(around(a, front, height)) for a in range(0, 361, 3)]
        p.stroke(band, ring, tone(0.7), 0.022, hardness=70)

    # An engraved arch inside the edge of every point.
    for k, (angle, _) in enumerate(POINTS):
        part = points[k]
        p.layer(f"point arch {k}", [part])
        p.stroke(part, [on_point(angle, x, y, 0.02) for x, y in arch(p.parts[part]["positions"], angle)], tone(0.72), 0.018, hardness=70)

    # Velvet: a soft pile and gathered pleats from the cushion's top down to the band.
    p.pattern("velvet pile", "clouds", [cap], low=tone(0.88), high=tone(1.08), scale=10)
    p.layer("velvet pleats", [cap])
    seat = math.sqrt(HEAD_R**2 - CAP["radius"] ** 2)
    for k in range(10):
        a = 36 * k + 18
        pleat = [place(around(a, CAP["radius"] * r + 0.06 * r, seat + CAP["dome"] * (1 - r**3.5) ** (1 / 3.5) + 0.06)) for r in (0.15, 0.4, 0.65, 0.85, 1.0)]
        p.stroke(cap, pleat, tone(0.75), 0.03, hardness=30)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7915)
