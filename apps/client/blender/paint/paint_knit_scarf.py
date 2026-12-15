"""Paints knit-scarf.webp in TextureCraft, from scratch every run.

    python3 paint_knit_scarf.py [port]      # a TextureCraft window with --control <port>

The ribs are in the shape already: the picture lays a calm stocking stitch over red and cream, so
the scarf reads as knitted wool, and a soft shade where the second wrap tucks under the roll. The red
is tinted: greys only. Numbers mirror build_knit_scarf.py.
"""
import sys

from paintkit import Painter


def paint(port):
    p = Painter("knit-scarf", port)
    red = p.named("Schalrot")
    cream = p.named("Schalcreme")
    p.shade(0.62)
    p.tile("wool", red + cream, scale=2.55, opacity=0.62)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7913)
