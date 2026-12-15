"""Gesicht und Körperschmuck für den gemeinsamen Blender-Export.

In der geöffneten cosmetics.blend run() aufrufen. Das Modul arbeitet nur an den unten
genannten Sammlungen. Speichern und Export bleiben beim Aufrufer.
"""
import importlib

import bpy

import generator


GENERATED = (
    "schnoerbi-mask", "piercings", "kamina-glasses", "cat-whiskers",
    "bandana", "bell-collar", "mini-backpack", "snail-shell",
    "fairy-wings", "bat-wings", "cat-tail",
)


def pixel_glasses():
    """Die kantigen Herzgläser behalten ihr Raster. Die Reflexe liegen knapp über den Scheiben."""
    objects = bpy.data.collections["pixel-glasses"].objects
    # In Blender zeigt die Vorderseite nach -Y. Alle Würfel haben denselben hinteren Rand
    # bei 0,77. Nur ihre Vorderseite rückt zurück. Das lässt die drei Bügelstücke unberührt.
    for name, front, bevel in (("frame", 0.842, 0.011), ("lens", 0.81, 0.006), ("glint", 0.818, 0.007)):
        obj = objects[f"glasses_{name}"]
        for vertex in obj.data.vertices:
            if -vertex.co.y > 0.78:
                vertex.co.y = -front
        obj.modifiers["Rundung"].width = bevel
        obj.data.update()
    # Creme und Erdbeere teilen sich Brille, Headset und Mütze. Nur die Scheibe tönen.
    objects["glasses_lens"].active_material["glow"] = 0.18


def run():
    """Baut die elf generierten Sammlungen neu und poliert die von Hand modellierte Brille."""
    for key in GENERATED:
        module = importlib.import_module("build_" + key.replace("-", "_"))
        generator.rebuild(bpy.data.collections[key], module.build)
    pixel_glasses()
    bpy.context.view_layer.update()
