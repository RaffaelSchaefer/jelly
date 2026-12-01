"""Paints ogre-ears.webp in TextureCraft, from scratch every run.

    python3 paint_ogre_ears.py [port]      # a TextureCraft window with --control <port>

The rolled lip of each bell darkens toward its rim like the tips of an ogre's ears, and a baked
shade sinks the opening of the bell. Both come from baked maps: the trumpet is a surface of
revolution cut into many small islands of the UVs, and strokes across it (creases on the stalk
were tried) break into dashes at every seam. Both parts take the wearer's colour: greys only.
"""
import sys

from paintkit import Painter, tone


class BakedPainter(Painter):
    """A painter that lays a tone where the baked maps say: on edges, in cavities."""

    def baked(self, name, colour, parts, generator="curvature", strength=1.0, **options):
        """A fill of `colour` on `parts`, shown only where the generator puts its mask (curvature
        and ambient occlusion need the bake that `shade` runs first), at `strength`."""
        layer = self.s.run("layer.add.fill", {"name": name, "color": colour, "roughness": 0.8, "metallic": 0.0})["layer"]
        self.s.run("layer.set", {"layer": layer, "geometryMask": list(parts)})
        self.s.run("mask.add.black", {"layer": layer})
        self.s.run("effect.add.generator", {"layer": layer, "generator": generator, **options})
        self.s.run("layer.blend", {"layer": layer, "channel": "baseColor", "opacity": strength})
        return layer


def paint(port):
    p = BakedPainter("ogre-ears", port)
    skin = p.named("Ogergrün")[0]
    p.shade(0.5)
    # The convex roll of the lip from the baked curvature, middle sizes only: the finest ones
    # catch the facets, the coarsest the whole bell.
    p.baked("lip", tone(0.5), [skin], "curvature", 0.8, mode="edges", level=0.8, softness=0.3, sizes=[0, 0.3, 1, 1, 0.3, 0, 0])
    p.save()
    return p.publish()


if __name__ == "__main__":
    paint(int(sys.argv[1]) if len(sys.argv) > 1 else 7912)
