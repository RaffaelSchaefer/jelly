"""Paints santa-hat.webp in TextureCraft, from scratch every run.

    python3 paint_santa_hat.py [port]      # a TextureCraft window with --control <port>

The felt gets a calm, mottled grain and one quiet seam that runs diagonally up the cone from the
rim into the fold, a darker line with a row of light stitches beside it. The white roll
and the bommel get a woolly cloud and short strands of fur all round, and a soft baked shade where
the roll meets the felt and the bommel rests on the roll. The felt is tinted: greys only. White can
only be darkened, so the strands stay soft. Shapes come from the GLB (build_santa_hat.py).
"""
import math
import random
import sys

from paint_goose import FrontPainter
from paintkit import tone

# The seam as seen from the camera (x, y): from the rim at the front right diagonally up the cone
# into the fold, where the felt was sewn into a cone.
SEAM = [(0.24, 1.06), (0.18, 1.17), (0.1, 1.28), (0.0, 1.37), (-0.1, 1.44), (-0.2, 1.49)]
# Stitches beside the seam: every `every`-th point of the dense seam, `aside` to its right.
STITCH = {"every": 4, "aside": 0.02, "length": 0.016}
# Strands of fur: how many on roll and bommel, how long, and their tone.
STRANDS = {"roll": 420, "bommel": 110, "length": 0.065, "tone": 0.75, "width": 0.015}


def strands(p, part, count, seed):
    """Short strands of fur on `part`: from vertices spread over it, each a little bent line in a
    random direction, which the surface takes up."""
    rng = random.Random(seed)
    points = p.parts[part]["positions"]
    p.layer(f"{part} strands", [part])
    for _ in range(count):
        start = points[rng.randrange(len(points))]
        turn, lean = rng.uniform(0, 2 * math.pi), rng.uniform(-1, 1)
        d = (math.cos(turn) * math.sqrt(1 - lean**2), lean, math.sin(turn) * math.sqrt(1 - lean**2))
        bend = rng.uniform(-0.4, 0.4)
        length = STRANDS["length"] * rng.uniform(0.6, 1.2)
        line = [tuple(start[i] + d[i] * length * t + bend * length * t * t * (1 if i == 1 else 0) for i in range(3)) for t in (0, 0.5, 1)]
        p.stroke(part, line, tone(STRANDS["tone"] + rng.uniform(-0.06, 0.06)), STRANDS["width"])


def seam(p, felt):
    """The seam up the felt and a row of light stitches beside it."""
    line = p.lay(felt, SEAM)
    p.layer("seam", [felt])
    p.stroke(felt, line, tone(0.62), 0.017)
    p.layer("stitches", [felt])
    for k in range(STITCH["every"], len(line) - STITCH["every"], STITCH["every"]):
        (x0, y0, _), (x1, y1, _) = line[k - 1], line[k + 1]
        length = math.hypot(x1 - x0, y1 - y0) or 1.0
        tx, ty = (x1 - x0) / length, (y1 - y0) / length
        x, y = line[k][0] + ty * STITCH["aside"], line[k][1] - tx * STITCH["aside"]
        half = STITCH["length"] / 2
        p.line(felt, [(x - tx * half, y - ty * half), (x + tx * half, y + ty * half)], tone(1.32), 0.01)


def paint(port):
    p = FrontPainter("santa-hat", port)
    felt = p.named("Mützenrot__")[0]
    roll = p.named("Mützenweiß__santa_hat_roll")[0]
    bommel = p.named("Mützenweiß__santa_hat_bommel")[0]
    p.pattern("felt", "noise", [felt], low=tone(0.86), high=tone(1.06), scale=12)
    p.pattern("wool", "clouds", [roll, bommel], low=tone(0.8), high=tone(1.02), scale=8)
    p.shade(0.4)
    seam(p, felt)
    strands(p, roll, STRANDS["roll"], "muetzenrand")
    strands(p, bommel, STRANDS["bommel"], "muetzenbommel")
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7882)
