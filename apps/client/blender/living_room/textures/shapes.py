"""Shape outlines (lists of points) for the painted textures."""
import math


def place(pts, cx, cy, scale, rot=0.0, sx=1.0):
    """Scale, rotate (radians, 0 = up is -y) and move local points."""
    c, s = math.cos(rot), math.sin(rot)
    out = []
    for x, y in pts:
        x, y = x * scale * sx, y * scale
        out.append((cx + x * c - y * s, cy + x * s + y * c))
    return out


def jelly(n=60):
    """Gumdrop jelly, height about 1, centre near (0, 0), bottom at y = +0.4 with three soft scallops."""
    pts = []
    # Dome from the right foot over the top to the left foot.
    for k in range(n + 1):
        a = math.pi * k / n
        pts.append((0.5 * math.cos(a), -0.12 - 0.5 * math.sin(a)))
    # Left side down.
    for k in range(1, 6):
        pts.append((-0.5 - 0.03 * math.sin(math.pi * k / 6), -0.12 + 0.48 * k / 6))
    # Hem: three scallops from left to right.
    for k in range(25):
        t = k / 24
        x = -0.5 + t
        pts.append((x, 0.38 + 0.05 * abs(math.sin(t * 3 * math.pi))))
    for k in range(1, 6):
        pts.append((0.5 + 0.03 * math.sin(math.pi * (6 - k) / 6), 0.36 - 0.48 * k / 6))
    return pts


def sparkle(n=48, pinch=3.0):
    """Four-point star with radius 1."""
    pts = []
    for k in range(n):
        a = 2 * math.pi * k / n
        c, s = math.cos(a), math.sin(a)
        pts.append((math.copysign(abs(c) ** pinch, c), math.copysign(abs(s) ** pinch, s)))
    return pts


def circle_pts(r=1.0, n=48):
    return [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def rect(x0, y0, x1, y1, per_side=8):
    """Rectangle with dense points so the spline keeps the corners nearly sharp."""
    pts = []
    for k in range(per_side):
        pts.append((x0 + (x1 - x0) * k / per_side, y0))
    for k in range(per_side):
        pts.append((x1, y0 + (y1 - y0) * k / per_side))
    for k in range(per_side):
        pts.append((x1 - (x1 - x0) * k / per_side, y1))
    for k in range(per_side):
        pts.append((x0, y1 - (y1 - y0) * k / per_side))
    return pts


def strip(pts, w0, w1=None):
    """A filled band along a polyline, width w0 at the start to w1 at the end, round-free ends."""
    w1 = w0 if w1 is None else w1
    left, right = [], []
    n = len(pts)
    for i, (x, y) in enumerate(pts):
        a = pts[max(i - 1, 0)]
        b = pts[min(i + 1, n - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        d = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / d, dx / d
        w = (w0 + (w1 - w0) * i / max(n - 1, 1)) / 2
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
    return left + right[::-1]


def curve(p0, p1, p2, n=24):
    """Quadratic Bezier points."""
    out = []
    for k in range(n + 1):
        t = k / n
        out.append(((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
                    (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]))
    return out


def arc(cx, cy, r, a0, a1, n=24):
    return [(cx + r * math.cos(a0 + (a1 - a0) * k / n), cy + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]


def rrect(x0, y0, x1, y1, r, n=6):
    """Rounded rectangle."""
    pts = []
    for cx, cy, a in ((x1 - r, y0 + r, -math.pi / 2), (x1 - r, y1 - r, 0.0), (x0 + r, y1 - r, math.pi / 2), (x0 + r, y0 + r, math.pi)):
        for k in range(n + 1):
            t = a + (math.pi / 2) * k / n
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return pts
