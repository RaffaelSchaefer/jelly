"""Form und Stoff der Kopfteile nach der Grundform, vor dem UV-Export.

In Blender run() auf der geladenen cosmetics.blend ausführen. Die Maße folgen den
build_*.py in Jelly-Koordinaten. Ein neuer Lauf wirkt nur auf neu gebaute Meshes.
"""

import bpy
import numpy as np
from mathutils import Matrix

from shapes import HEAD_DEPTH, HEAD_Y, HEAD_Z, unit_rows

# Ein Feld in Jelly-Koordinaten mit eigener Achse je Zeile.
AXES = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], dtype=float)
MARK = "jelly_head_finish"


def soft(distance, width):
    """Weicher Querschnitt einer Naht oder Falte."""
    return np.exp(-np.square(distance / width))


def fade(start, end, value):
    u = np.clip((value - start) / (end - start), 0, 1)
    return u * u * (3 - 2 * u)


def sculpt(name, warp):
    """Behält die geglätteten Normalen aus dem Distanzfeld der Grundform bei."""
    mesh = bpy.data.objects[name].data
    if mesh.get(MARK):
        return
    points = np.array([v.co[:] for v in mesh.vertices]) @ AXES.T
    result = warp(*points.T)
    if mesh.has_custom_normals:
        # Die Normalen der ausgedünnten Flächen stammen aus dem Distanzfeld.
        # Die inverse Transponierte der lokalen Verformung nimmt sie mit.
        step = 0.0001
        jac = np.stack([(warp(*(points + d).T) - warp(*(points - d).T)) / (2 * step)
                        for d in np.eye(3) * step], axis=2)
        normals = np.array([n.vector[:] for n in mesh.corner_normals]) @ AXES.T
        indices = [loop.vertex_index for loop in mesh.loops]
        transformed = np.einsum("ni,nij->nj", normals, np.linalg.inv(jac)[indices])
        normals = unit_rows(transformed) @ AXES
    mesh.vertices.foreach_set("co", (result @ AXES).astype(np.float32).ravel())
    mesh.update()
    if mesh.has_custom_normals:
        mesh.normals_split_custom_set(normals.tolist())
    mesh[MARK] = True


def fabric(name, softness, glow):
    """Die Eigenschaften gehen als extras an den Toon-Shader."""
    mat = bpy.data.materials[name]
    mat["fluff"], mat["glow"] = softness, glow


def headset():
    """Am Bügel eine Mittelfuge, am Ohr breite Polster mit einer gepressten Naht."""
    def band(x, y, z):
        angle = np.arctan2(x, y - 0.66)
        radius = np.hypot(x, y - 0.66)
        stitch = soft(z - HEAD_Z, 0.022) * fade(0.65, 0.715, radius)
        d = 0.021 * fade(1.035, 0.69, y) - 0.011 * stitch
        return np.column_stack((x + d * np.sin(angle), y + d * np.cos(angle), z))

    def pillow(x, y, z):
        # Die Raffung sitzt an der Schale, die Fläche am Kopf bleibt glatt.
        dy, dz = y - 0.6, z - 0.145
        folds = np.cos(12 * np.arctan2(dy, dz)) * soft(x - 0.65, 0.08)
        size = 1.07 + 0.04 * folds - 0.08 * soft(x - 0.676, 0.019)
        return np.column_stack((x + 0.014 * fade(0.62, 0.515, x), 0.6 + dy * size, 0.145 + dz * size))

    def cup(x, y, z):
        inset = 1 - 0.055 * soft(x - 0.71, 0.026)
        return np.column_stack((x, 0.6 + (y - 0.6) * inset, 0.2 + (z - 0.2) * inset))

    sculpt("neutral_band", band)
    sculpt("neutral_cup", cup)
    sculpt("neutral_pad", pillow)
    sculpt("neutral_mic", lambda x, y, z: np.column_stack((0.35 + (x - 0.35) * 1.18, y, z)))
    fabric("Graphit", 0.50, 0.13)
    fabric("Grau", 0.14, 0.48)


def sprout():
    """Die Blätter entlang ihrer Hauptader falten, die linke Spitze leicht senken."""
    leaf = bpy.data.objects["sprout_leaf"]
    if leaf.modifiers:
        # Erst nach der Spiegelung wachsen beide Spitzen unterschiedlich.
        previous = leaf.data
        leaf.data = bpy.data.meshes.new_from_object(leaf.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        leaf.modifiers.clear()
        if not previous.users:
            bpy.data.meshes.remove(previous)
    # Längsachse und Neigung der Blattfläche aus build_sprout.leaf_frame.
    rise, toward, tilt = np.radians([21, 14, 30])
    along = np.array([np.cos(rise) * np.cos(toward), np.sin(rise), np.cos(rise) * np.sin(toward)])
    side = np.cross([0, np.sin(tilt), np.cos(tilt)], along)
    side /= np.linalg.norm(side)
    face = np.cross(along, side)

    def fold(x, y, z):
        local = np.column_stack((abs(x), y - 1.407, z - 0.339))
        u = np.clip((local @ along + 0.012) / 0.29, 0, 1)
        bend = np.sin(np.pi * u) * (0.008 - 0.023 * soft(local @ side, 0.04))
        droop = u**3 * np.where(x < 0, -0.035, 0.008)
        return np.column_stack((x + np.sign(x) * face[0] * bend, y + droop + face[1] * bend, z + face[2] * bend))

    sculpt("sprout_leaf", fold)
    fabric("Blattgrün", 0.23, 0.25)


def party():
    """Zwölf Stoffwellen um die schräge Kegelachse, mit Schatten in den Tälern."""
    tip = np.array([0.271, 1.397, 0.55])
    tilt, lean = np.radians([27, 12])
    axis = np.array([np.sin(tilt), np.cos(tilt) * np.cos(lean), np.cos(tilt) * np.sin(lean)])
    side = np.cross(axis, [0, 0, 1])
    side /= np.linalg.norm(side)

    def pleat(x, y, z):
        p = np.column_stack((x, y, z))
        v = p - tip
        across, front = v @ side, v @ np.cross(side, axis)
        a = np.arctan2(front, across)
        wave = 0.012 * np.cos(12 * a) * fade(0.19, 0.29, np.hypot(across, front))
        return p + wave[:, None] * axis

    sculpt("party_hat_ruffle", pleat)
    fabric("Partygelb", 0.46, 0.21)
    fabric("Rüschencreme", 0.58, 0.4)
    fabric("Bommelrosa", 0.94, 0.15)


def santa():
    def felt(x, y, z):
        d = y - 1.335 + 0.46 * (x + 0.27)
        pinch = 0.048 * soft(d, 0.074) * soft(x + 0.25, 0.22)
        return np.column_stack((x, y, 0.23 + (z - 0.23) * (1 - pinch)))

    def fleece(x, y, z):
        a = np.arctan2(x, z - HEAD_Z)
        tuft = 0.008 * np.sin(19 * a) + 0.005 * np.sin(27 * a + 0.4)
        return np.column_stack((x + tuft * np.sin(a), y + 0.008 * np.cos(19 * a), z + tuft * np.cos(a)))

    sculpt("santa_hat_felt", felt)
    sculpt("santa_hat_roll", fleece)
    fabric("Mützenrot", 0.94, 0.09)


def hood():
    """Schräg verlaufende Falten über den Schultern, Zugpunkte an den Kordeln."""
    def gather(x, y, z):
        seam = abs(x) - 0.19 - (y - 0.13) * 0.65
        pinch = 0.036 * soft(seam, 0.052) - 0.014 * soft(seam - 0.086, 0.055)
        return np.column_stack((x, y, z - pinch * soft(y - 0.13, 0.18) * fade(0.4, 0.64, z)))

    def folds(x, y, z):
        fold = soft(y - 0.12 - 0.26 * abs(x), 0.075) - 0.5 * soft(y - 0.03 - 0.26 * abs(x), 0.06)
        pinch = 0.027 * fold * fade(0.3, 0.64, abs(x))
        return np.column_stack((x - np.sign(x) * pinch, y, z - pinch * 0.6))

    sculpt("hood_rim", gather)
    sculpt("hood_shell", folds)
    fabric("Kapuzengrün", 0.76, 0.17)
    fabric("Kapuzensaum", 0.39, 0.19)
    fabric("Kordel", 0.87, 0.25)


def crown():
    """Im ungedrehten Kronenrahmen folgen die Formen den gemalten Falten und Gravuren."""
    turn = Matrix.Rotation(np.radians(13), 3, "X") @ Matrix.Rotation(np.radians(-8), 3, "Z")
    frame = np.diag([1, 1, HEAD_DEPTH]) @ np.array(turn)
    origin = np.array([0, HEAD_Y, HEAD_Z])

    def ring(x, y, z, part):
        p = (np.column_stack((x, y, z)) - origin) @ np.linalg.inv(frame).T
        u, h, v = p.T
        r = np.hypot(u, v)
        if part == "cap":
            crease = np.cos(10 * np.arctan2(u, v))
            p[:, 1] += 0.015 * (crease - 0.4) * fade(0.04, 0.25, r) * fade(0.52, 0.64, h)
        elif part == "band":
            depth = 0.011 * soft(abs(h - 0.573) - 0.058, 0.016)
            p[:, [0, 2]] *= 1 - (depth * fade(0.38, 0.42, r) / r)[:, None]
        else:
            p[:, [0, 2]] *= 1 + 0.024 * fade(0.41, 0.46, r)[:, None]
        return origin + p @ frame.T

    for part in ["cap", "band", "heart", "gem_0", "gem_1"]:
        sculpt("crown_" + part, lambda x, y, z: ring(x, y, z, part))
    fabric("Kronensamt", 0.90, 0.09)


def ogre():
    """Ein Feld für beide Hälften erhält den gemeinsamen Mund des Trichters."""
    def trumpet(x, y, z):
        bell = fade(0.69, 0.81, x)
        low = soft(y - 0.715, 0.104)
        return np.column_stack((x, y - 0.026 * bell * low, z + 0.018 * low * bell))

    sculpt("ogre_ears", trumpet)
    sculpt("ogre_ears_inside", trumpet)
    fabric("Ogerinnen", 0.55, 0.075)
    fabric("Ogergrün", 0.27, 0.22)


def cats():
    """Den Plüsch aufplustern und die Strähnen aus dem Futter lösen."""
    def fur(x, y, z):
        edge = fade(0.55, 0.69, abs(x)) * soft(y - 1.26, 0.20)
        return np.column_stack((x + 0.032 * np.sign(x) * edge, y, 0.1 + (z - 0.1) * (1 + 0.25 * edge)))

    def lock(x, y, z):
        lift = fade(1.23, 1.40, y)
        return np.column_stack((x, y + lift * (0.014 + 0.017 * np.cos(61 * x)), z + lift * 0.012))

    sculpt("cat_ears", fur)
    sculpt("cat_ears_tuft", lock)
    fabric("Katzenfell", 0.91, 0.27)
    fabric("Katzenrosa", 0.69, 0.21)


def cyber():
    """Gemeinsame Wölbung bis zum Lichtstreifen, Leuchtfeld mittig etwas tiefer."""
    def arch(x, y, z):
        # Maße aus build_cyber_cat_ears, Winkel über der Senkrechten.
        across = (abs(x) - 0.3644) * 0.8988 - (y - 1.1616) * 0.4384
        depth = 0.025 * (1 - 1.4 * (across / 0.22)**2) * fade(1.08, 1.25, y)
        inset = np.maximum(0, z - 0.144) * 0.28
        return np.column_stack((x, y, z + depth - inset))

    for part in ("plate", "inner", "panel", "halo", "strip", "lights"):
        sculpt("cyber_cat_ears_" + part, arch)
    fabric("Cyberstahl", 0.26, 0.12)
    fabric("Cybergrau", 0.17, 0.2)


def steel():
    """Die stark gewölbten Platten schließen an den gemalten Fugen ab."""
    def dome(x, y, z):
        a = abs(np.arctan2(x, (z - HEAD_Z) / HEAD_DEPTH))
        joins = soft(a - np.radians(36), 0.088) + soft(a - np.radians(140), 0.088)
        amount = fade(0.98, 1.22, y) * fade(1.53, 1.38, y) * (0.022 - 0.032 * joins)
        return np.column_stack((x * (1 + amount), y, z + (z - HEAD_Z) * amount))

    sculpt("nasal_helmet_skull", dome)
    fabric("Helmband", 0.31, 0.12)
    fabric("Helmstahl", 0.12, 0.20)


def octopus():
    """Die letzten Windungen auffächern. Sitz, Mimik und der Kopf bleiben fest."""
    c, s = np.cos(np.radians(35)), np.sin(np.radians(35))

    def curl(x, y, z):
        side = c * x - s * (y - HEAD_Y)
        down = 1.27 - HEAD_Y - s * x - c * (y - HEAD_Y)
        radius = np.hypot(side, down)
        angle = np.arctan2(side, down)
        # Der obere linke Arm ist der Sprechblase am nächsten.
        weight = fade(0.16, 0.24, radius) * fade(-0.15, 0.0, down) * fade(1.34, 1.17, y)
        roll = 0.014 * weight * np.sin(angle * 5 + 0.3)
        flare = 0.010 * weight * np.sin(angle * 4)
        return np.column_stack((x + c * flare - s * roll, y - s * flare - c * roll, z + 0.013 * weight))

    sculpt("octopus", curl)
    fabric("Krakenwange", 0.48, 0.17)


def porcelain():
    """Die Wachstumsringe der Hörner leicht einsenken, zur Spitze immer schwächer."""
    def horn(x, y, z):
        # Den Bogen wie in build_hollow_helmet um 25 Grad nach hinten legen.
        root = 1.26 + 0.25 * np.sin(np.radians(-62))
        up = root + (y - root) / np.cos(np.radians(25)) - 1.26
        a = np.arctan2(up, abs(x) - 0.4)
        t = (np.degrees(a) + 62) / 132
        grooves = sum(soft(t - k, 0.036) * (1 - k) for k in (0.24, 0.44, 0.60, 0.73))
        depth = (0.036 - 0.17 * grooves) * fade(0.44, 0.56, abs(x)) * fade(0.31, 0.17, z)
        dx = abs(x) - 0.4 - 0.25 * np.cos(a)
        return np.column_stack((x + dx * np.sign(x) * depth, y, z + (z - HEAD_Z) * depth))

    sculpt("hollow_helmet", horn)
    fabric("Hohlschale", 0.18, 0.20)


def wizard():
    """Krempe und Saum gemeinsam biegen. Funkelbarts eigene Materialien bleiben unberührt."""
    def brim(x, y, z):
        rise = 0.046 * soft(abs(x) - 0.90, 0.3) * fade(0.45, 0.92, abs(x))
        return np.column_stack((x, y + rise, z))

    def felt(x, y, z):
        press = 0.052 * soft(y - 1.012, 0.052) - 0.017 * soft(y - 1.09, 0.05)
        return np.column_stack((x * (1 - press), y, z - (z - HEAD_Z) * press))

    def patch(x, y, z):
        lift = 0.018 * soft(x - 0.246, 0.085) * soft(y - 1.29, 0.08)
        return np.column_stack((x + 0.48 * lift, y, z + lift))

    sculpt("wizard_hat_brim", brim)
    sculpt("wizard_hat_hem", brim)
    sculpt("wizard_hat_cone", felt)
    sculpt("wizard_hat_patch", patch)


FINISHES = {
    "headset-neutral": headset,
    "sprout": sprout,
    "party-hat": party,
    "santa-hat": santa,
    "hood": hood,
    "crown": crown,
    "ogre-ears": ogre,
    "cat-ears": cats,
    "cyber-cat-ears": cyber,
    "nasal-helmet": steel,
    "octopus": octopus,
    "hollow-helmet": porcelain,
    "wizard-hat": wizard,
}


def finish(key):
    """Einzelnes Kopfteil nach generator.rebuild veredeln, andere Sammlungen auslassen."""
    if key in FINISHES:
        FINISHES[key]()


def run():
    """Veredelt die 13 Kopfteile im Speicher. Export und Speichern übernimmt der Aufrufer."""
    for key in FINISHES:
        finish(key)
    bpy.context.view_layer.update()
