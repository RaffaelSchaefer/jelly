"""Paints beanie.webp in TextureCraft, from scratch every run.

    python3 paint_beanie.py [port]      # a TextureCraft window with --control <port>

The dome gets a calm stocking stitch, the turned-up cuff a ribbing of darker and lighter columns
round the head's upright axis, the pompom a soft woolly cloud. Dome and
cuff are tinted: greys only. The star stays as it is. The beanie has no generator (modelled by hand):
parts and sizes come from its GLB.
"""
import sys

from paintkit import Painter, tone


class Knitter(Painter):
    def around(self, layer, scale=None):
        """Lays a fill round the head's upright axis (cylindrical), so its columns run up the hat on
        every side instead of breaking where the triplanar sides meet."""
        params = {"layer": layer, "projection": "cylindrical", "axis": 1}
        if scale is not None:
            params["scale"] = scale
        self.s.run("layer.fill.projection", params)
        return layer


def paint(port):
    p = Knitter("beanie", port)
    dome = p.named("Kürbis__")
    cuff = p.named("Kürbis_dunkel__")
    pompom = p.named("Creme__")
    p.shade(0.4)
    p.around(p.pattern("ribbing", "stripes", cuff, low=tone(0.78), high=tone(1.08), scale=12))
    p.tile("knit", dome, scale=3, opacity=0.7)
    p.pattern("wool", "clouds", pompom, low=tone(0.85), high=tone(1.05), scale=10)
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7913)
