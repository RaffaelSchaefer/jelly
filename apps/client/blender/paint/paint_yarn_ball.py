"""Paints yarn-ball.webp in TextureCraft, from scratch every run.

    python3 paint_yarn_ball.py [port]      # a TextureCraft window with --control <port>

The windings are many thin round threads, cut into countless small islands of the UVs: no strokes
here, only flat layers. A baked shade sinks the gaps where threads cross and lie on the ball, so the
winding reads as layers; the ball deep in the gaps goes a little darker. The plush shader gives
the wool its grain already. Ball and threads take the wearer's colour: greys only.
"""
import sys

from paintkit import Painter, tone


def paint(port):
    p = Painter("yarn-ball", port)
    ball = p.named("Wollknäuel")[0]
    # Fills replace what lies under them: the ball's tone first, the multiplied shade over it.
    p.fill("deep ball", tone(0.8), [ball])
    p.shade(0.6)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7912)
