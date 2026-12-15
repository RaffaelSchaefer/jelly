"""Formen der von Hand modellierten Mütze und des Bären-Headsets."""
import bpy
import numpy as np
from generator import material
from refine_head import fade, sculpt, soft


def beanie():
    """Die Krempe trägt breite Rippen, die Krone fällt in Richtung Bommel."""
    def fold(x, y, z):
        angle = np.arctan2(x, z - 0.19)
        front = fade(0.13, 0.35, z)
        rib = 0.009 * np.cos(36 * angle)
        lift = 0.017 + rib - 0.012 * soft(x - 0.37, 0.078) * soft(y - 0.97, 0.08)
        return np.column_stack((x, y + 0.008 * np.cos(angle * 2) * front, z + lift * front))

    def dome(x, y, z):
        angle = np.arctan2(x, z - 0.19)
        crown = fade(1.025, 1.36, y)
        crease = soft(np.sin(angle * 3), 0.23) * 0.022 * crown
        return np.column_stack((x - crown * 0.058, y - 0.032 * crown * soft(x + 0.34, 0.17),
                                z + (0.014 - crease) * fade(0.2, 0.44, z)))

    def pom(x, y, z):
        point = np.column_stack((x + 0.39, y - 1.385, z - 0.2))
        direction = point / np.linalg.norm(point, axis=1, keepdims=True)
        # Die einzelnen Haarbüschel laufen weich ineinander. Am Ansatz sitzen sie enger.
        k = np.arange(37)
        h = (k + 0.5) * 2 / len(k) - 1
        radius = np.sqrt(1 - h * h)
        tufts = np.stack((radius * np.cos(k * 2.4), h, radius * np.sin(k * 2.4)))
        lobes = np.exp(22 * (direction @ tufts - 1)).max(axis=1)
        shape = point * (1.01 + 0.16 * lobes)[:, None]
        shape[:, 1] *= 0.94
        return shape + [-0.413, 1.372, 0.212]

    sculpt("beanie_dome", dome)
    sculpt("beanie_cuff", fold)
    sculpt("beanie_pompom", pom)
    sculpt("beanie_star", lambda x, y, z: np.column_stack(
        (0.37 + (x - 0.37) * 1.13, 0.971 + (y - 0.971) * 1.13, z + 0.022)))
    material("Kürbis", "#ff8433", 0.28, 0.83, 1)
    material("Kürbis dunkel", "#e75414", 0.22, 0.78, 0.83)
    bpy.data.objects["beanie_pompom"].active_material = material("Bommelwolle", "#ffebce", 0.35, 1)
    material("Petrol", "#00aba5", 0.4)


def headset():
    """Abgesetzte Polster, in die Schale eingelassene Fuge und weich gefasste Innenohren."""
    def cushion(x, y, z):
        a = np.arctan2(y - 0.6, z - 0.13)
        puff = 1.13 + soft(x - 0.59, 0.066) * (0.07 + 0.024 * np.cos(14 * a))
        return np.column_stack((x - 0.018 * soft(x - 0.55, 0.09),
                                0.6 + (y - 0.6) * puff, 0.13 + (z - 0.13) * puff))

    def shell(x, y, z):
        scale = 1.01 - 0.085 * soft(x - 0.752, 0.021)
        return np.column_stack((x + 0.017, 0.6 + (y - 0.6) * scale, 0.2 + (z - 0.2) * scale))

    def band(x, y, z):
        lower = fade(1.04, 0.74, y)
        return np.column_stack((x * (1 + 0.04 * lower), y, z + 0.022 * soft(z - 0.3, 0.045)))

    sculpt("pad", cushion)
    sculpt("cup", shell)
    sculpt("band", band)
    sculpt("ear", lambda x, y, z: np.column_stack((x, y + 0.023, z)))
    sculpt("ear_inner", lambda x, y, z: np.column_stack(
        (0.484 + (x - 0.484) * 1.17, 1.35 + (y - 1.327) * 1.16, z - 0.008)))
    sculpt("mic", lambda x, y, z: np.column_stack(
        (0.32 + (x - 0.32) * 1.075, y + 0.014 * fade(0.36, 0.4, y), z + 0.015)))
    # Creme und Erdbeere gehören auch zur Brille. Der Farbton bleibt auf den drei Teilen gleich.
    bpy.data.objects["pad"].active_material = material("Ohrpolster", "#fff0d6", 0.2, 0.91)
    bpy.data.objects["band"].active_material = material("Bügelstoff", "#ff4f93", 0.22, 0.62, 1)
    bpy.data.objects["ear_inner"].active_material = material("Rose", "#ffc9da", 0.3, 0.92, 1.52)


def run():
    beanie()
    headset()
    bpy.context.view_layer.update()
