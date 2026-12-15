"""Alle Cosmetics in einer geöffneten cosmetics.blend zusammenführen. Siehe README.md."""
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import build_knit_scarf
import generator
import refine_accessories
import refine_body
import refine_hands
import refine_head
import setup_cosmetics


def run():
    """Die manuell modellierten Teile behalten, alle Generatoren mit neuer Form übernehmen."""
    refine_accessories.run()
    generator.rebuild(bpy.data.collections["knit-scarf"], build_knit_scarf.build)
    refine_head.run()
    refine_body.run()
    refine_hands.run()
    for key in ("bfg", "nail-sword"):
        generator.enamel(key)
    bpy.context.view_layer.update()
    # Quelltexte auch im Projekt aktuell halten. Die Bedienleiste behält ihren eigenen Namen.
    for path in HERE.glob("*.py"):
        text = bpy.data.texts.get(path.name)
        if not text and path.name.startswith("refine_"):
            text = bpy.data.texts.new(path.name)
        if text:
            text.from_string(path.read_text(encoding="utf-8"))


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    run()
    if "--save" in args:
        bpy.ops.wm.save_mainfile()
    if "--export" in args:
        setup_cosmetics.export([bpy.data.collections[key] for key, _ in setup_cosmetics.COSMETICS])
