"""Vier Snacks mit gemeinsamem Drehpunkt, +y oben und +z zum Betrachter.

blender --background --factory-startup --python-exit-code 1 --python blender/build_snacks.py
"""
from math import cos, sin, tau, pi, atan2
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True

from generator import add_mesh, material
from shapes import blob, loop_skin, merge, outward, puff, skin
from unwrap import slim

OUT = HERE.parent / "src/scene/snacks.glb"
FRONT = (0, 0, 1)
UP = (0, 1, 0)


def angles(count):
    return [tau * i / count for i in range(count)]


def part(key, name, color, *pieces, glow=0.15):
    obj = add_mesh(bpy.context.scene.collection, name, merge(pieces), material(name, color, glow=glow))
    obj["part"] = key
    # Die Brösel auf dem Keks werden von vorne projiziert. Alle UVs liegen in [0,1].
    mesh = obj.data
    uv = mesh.uv_layers.new()
    for loop in mesh.loops:
        x, _, y = mesh.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (0.5 + 0.46 * x, 0.5 + 0.46 * y)


def berry():
    # Breite Schultern, unten läuft die Beere in eine weiche Spitze aus.
    profile = [(-0.88, 0.22), (-0.68, 0.43), (-0.40, 0.62), (-0.12, 0.76),
               (0.16, 0.81), (0.40, 0.75), (0.58, 0.60), (0.68, 0.38)]
    rings = [[(r * sin(a), y, r * cos(a)) for a in angles(24)] for y, r in profile]
    part("berry", "Erdbeere", "#f42146", skin(rings, 24, (0, -0.97, 0), (0, 0.70, 0)))
    seeds = []
    for row, count in enumerate([6, 8, 10, 11, 10], 1):
        y, radius = profile[row]
        slope = (profile[row + 1][1] - profile[row - 1][1]) / (profile[row + 1][0] - profile[row - 1][0])
        for angle in angles(count):
            a = angle + row * 0.38
            seeds.append(blob((radius * sin(a), y, radius * cos(a)), (sin(a), -slope, cos(a)),
                              UP, (0.042, 0.077, 0.027), ring=6, stacks=4))
    part("berry", "Nüsschen", "#ffe989", *seeds)
    leaves = [blob((0.37 * sin(a), 0.66, 0.37 * cos(a)), (sin(a), -0.36, cos(a)),
                   UP, (0.19, 0.072, 0.43), ring=10, stacks=6) for a in angles(7)]
    part("berry", "Blätter", "#67d326", *leaves)
    part("berry", "Stiel", "#419f38", puff((0.04, 0.84, 0), (0.42, 1, 0), 0.085, 0.21, 3, 10, 6))


def melon():
    # Die drei Streifen folgen demselben Kreisbogen. Jede Schale hat abgerundete Kanten.
    def wedge(inner, outer, depth):
        rings = []
        for i in range(25):
            a = (i / 24 - 0.5) * 1.54
            ring = []
            for r, z in [(inner, -depth + 0.04), (inner, depth - 0.04), (inner + 0.035, depth),
                         (outer - 0.035, depth), (outer, depth - 0.04), (outer, -depth + 0.04),
                         (outer - 0.035, -depth), (inner + 0.035, -depth)]:
                ring.append((r * sin(a), 0.78 - r * cos(a), z))
            rings.append(ring)
        vertices, faces = skin(rings, 8)
        faces.extend([tuple(reversed(range(8))), tuple(range(192, 200))])
        return outward((vertices, faces))

    part("melon", "Schale", "#13b760", wedge(1.30, 1.49, 0.225))
    part("melon", "Weißer Rand", "#e7ff97", wedge(1.18, 1.335, 0.23))
    part("melon", "Wassermelone", "#ff475c", wedge(0.055, 1.22, 0.235))
    seeds = []
    for r, angles_ in [(0.55, [-0.29, 0.29]), (0.93, [-0.50, 0, 0.50])]:
        for a in angles_:
            seeds.append(blob((r * sin(a), 0.78 - r * cos(a), 0.232), FRONT,
                              (-sin(a), cos(a), 0), (0.055, 0.103, 0.035), ring=8, stacks=5))
    part("melon", "Kerne", "#381630", *seeds, glow=0)


def donut():
    def point(a, b, tube):
        r = 0.66 + tube * cos(b)
        return Vector((r * cos(a), r * sin(a), tube * sin(b)))

    dough = [[point(a, b, 0.32) for b in angles(16)] for a in angles(40)]
    part("donut", "Hefeteig", "#ef933e", outward(loop_skin(dough)))
    glaze = []
    for a in angles(64):
        # Tropfen am Außenrand, innen läuft die Glasur in das Loch.
        start = 0.32 - 0.76 * (0.5 + 0.5 * sin(9 * a + sin(4 * a))) ** 3
        end = pi - 0.24 + 0.22 * cos(7 * a)
        ring = [point(a, start + (end - start) * i / 10, 0.357) for i in range(11)]
        ring.extend(point(a, start + (end - start) * i / 6, 0.29) for i in reversed(range(7)))
        glaze.append(ring)
    part("donut", "Zuckerguss", "#ff559a", outward(loop_skin(glaze)))
    colors = ["#fff292", "#40edfa", "#fff4f7", "#9725cd"]
    for i, color in enumerate(colors):
        rods = []
        for j in range(5):
            n = 4 * j + i
            a = n * tau / 20
            b = pi / 2 + sin(n * 2.4) * 0.48
            normal = point(a, b, 1) - point(a, b, 0)
            axis = Vector((cos(n * 1.8), sin(n * 1.8), 0))
            rods.append(blob(point(a, b, 0.37), normal, axis, (0.038, 0.097, 0.038), 3, 7, 5))
        part("donut", f"Streusel {i}", color, *rods)


def cookie():
    dough, faces = puff((0, 0, 0), FRONT, 0.96, 0.205, 3.6, 36, 12)
    for vertex in dough:
        angle = atan2(vertex.y, vertex.x)
        vertex *= 1 + 0.023 * cos(9 * angle) + 0.016 * sin(5 * angle)
    part("cookie", "Butterkeks", "#f5a952", (dough, faces))
    chips = []
    for i, (x, y, r) in enumerate([(-0.48, 0.48, 0.14), (0.1, 0.68, 0.115), (0.57, 0.32, 0.16),
                                   (-0.68, -0.07, 0.11), (-0.12, 0.14, 0.16), (0.26, -0.2, 0.13),
                                   (-0.39, -0.42, 0.145), (0.01, -0.69, 0.09), (0.59, -0.42, 0.1)]):
        chips.append(blob((x, y, 0.18), FRONT, (cos(i), sin(i), 0), (r, r * 0.88, 0.085), 3.8, 8, 6))
    part("cookie", "Schokostücke", "#552331", *chips, glow=0)


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    berry()
    melon()
    donut()
    cookie()
    bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", export_extras=True,
                              export_vertex_color="NONE", export_animations=False)
    slim(OUT)
    print(OUT, OUT.stat().st_size)
