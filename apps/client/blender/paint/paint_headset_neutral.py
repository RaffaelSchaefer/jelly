"""Paints headset-neutral.webp in TextureCraft, from scratch every run.

    python3 paint_headset_neutral.py [port]      # a TextureCraft window with --control <port>

The same as the pink headset (paint_headset.py): a soft middle seam with stitches on either side
along the band, a dotted speaker grille on each cup's outer cap and a row of dimples round its rim,
gathered pleats and a fine cloth grain on the graphite cushions. Band and cups take the wearer's
colour: greys only. Its band is narrower, so the stitches sit closer to the middle;
its grey hides fine lines, so seam and stitches are bolder.
"""
import sys

from paint_headset import paint_headset


def paint(port):
    return paint_headset("headset-neutral", port, "Grau__neutral_band", "Grau__neutral_cup", "Graphit__neutral_pad", stitch=0.04, bold=1.3)


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7915)
