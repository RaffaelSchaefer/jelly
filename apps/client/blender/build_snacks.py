"""Vier Snacks mit gemeinsamem Drehpunkt, +y oben und +z zum Betrachter.

blender --background --factory-startup --python-exit-code 1 --python blender/build_snacks.py
"""
from math import atan2, cos, exp, hypot, pi, sin, tau
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True

from generator import add_mesh, material
from shapes import blob, loop_skin, merge, outward, puff, skin, smooth, sweep
from unwrap import slim

OUT = HERE.parent / "src/scene/snacks.glb"
FRONT = (0, 0, 1)
UP = (0, 1, 0)


def angles(count):
    return [tau * i / count for i in range(count)]


def part(key, name, color, *pieces, glow=0.15, fluff=0):
    obj = add_mesh(bpy.context.scene.collection, name, merge(pieces), material(name, color, glow, fluff))
    obj["part"] = key
    # Die Brösel auf dem Keks werden von vorne projiziert. Alle UVs liegen in [0,1].
    mesh = obj.data
    uv = mesh.uv_layers.new()
    for loop in mesh.loops:
        x, _, y = mesh.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (0.5 + 0.46 * x, 0.5 + 0.46 * y)


def leaf(angle, length, curl):
    """Ein gewelltes Kelchblatt mit angehobener Mittelrippe und einer schmalen Spitze."""
    def point(t, across=0, height=0):
        radius = length * t
        y = 0.705 + 0.09 * sin(pi * t) - 0.235 * t * t + curl * t**4
        return (radius * sin(angle) + across * cos(angle), y + height,
                radius * cos(angle) - across * sin(angle))

    rings = []
    for t, width in [(0.08, 0.068), (0.32, 0.155), (0.55, 0.171), (0.77, 0.12), (0.94, 0.052)]:
        rings.append([point(t, width * cos(b), width * (0.22 * sin(b) - 0.25 * abs(cos(b))))
                      for b in angles(8)])
    return outward(skin(rings, 8, point(0), point(1)))


def berry():
    # Breite Schultern, unten läuft die Beere in eine weiche Spitze aus.
    profile = [(-0.88, 0.22), (-0.68, 0.43), (-0.40, 0.62), (-0.12, 0.76),
               (0.16, 0.81), (0.40, 0.75), (0.58, 0.60), (0.68, 0.38)]
    rings = [[(r * sin(a), y, r * cos(a)) for a in angles(32)] for y, r in profile]
    part("berry", "Erdbeere", "#ea1637", skin(rings, 32, (0, -0.97, 0), (0, 0.70, 0)))
    seeds = []
    for row, count in enumerate([6, 8, 10, 11, 10], 1):
        y, radius = profile[row]
        slope = (profile[row + 1][1] - profile[row - 1][1]) / (profile[row + 1][0] - profile[row - 1][0])
        for angle in angles(count):
            a = angle + row * 0.38
            normal = Vector((sin(a), -slope, cos(a))).normalized()
            at = Vector((radius * sin(a), y, radius * cos(a))) - 0.011 * normal
            seeds.append(blob(at, normal, UP, (0.05, 0.083, 0.033), ring=6, stacks=4))
    part("berry", "Nüsschen", "#ffda77", *seeds, fluff=0.3)
    leaves = [leaf(a, 0.8 + 0.052 * sin(2 * a), 0.09 + 0.13 * cos(3 * a)) for a in angles(7)]
    part("berry", "Blätter", "#58c51f", *leaves, fluff=0.44)
    stalk = smooth([(0, 0.65, 0), (0.02, 0.86, 0), (0.15, 0.96, -0.02)],
                   [(0.1, 0.09), (0.064, 0.065), (0.059, 0.061)], 8)
    part("berry", "Stiel", "#3a8926", sweep(stalk, 8, 3), fluff=0.48)


def melon():
    # Die drei Streifen folgen demselben Kreisbogen. Jede Schale hat abgerundete Kanten.
    def wedge(inner, outer, depth, tip=False):
        rings = []
        for i in range(25):
            # Auch seitlich staffeln sich die drei Oberflächen. Auf derselben Ebene
            # würden die überlappenden Abschlussflächen der Streifen flimmern.
            a = (i / 24 - 0.5) * (1.54 + 2 * (depth - 0.225))
            ring = []
            for r, z in [(inner, -depth + 0.04), (inner, depth - 0.04), (inner + 0.035, depth),
                         (outer - 0.035, depth), (outer, depth - 0.04), (outer, -depth + 0.04),
                         (outer - 0.035, -depth), (inner + 0.035, -depth)]:
                # Der obere Abschluss ist ein konvexer Kreisbogen tangential zu den Schnittflächen.
                if tip and r < 0.2:
                    theta = (pi / 2 - 0.78) * a / 0.78
                    ring.append(((0.2 - r) * sin(theta), 0.58 + (0.2 - r) * cos(theta), z))
                else:
                    ring.append((r * sin(a), 0.78 - r * cos(a), z))
            rings.append(ring)
        vertices, faces = skin(rings, 8)
        faces.extend([tuple(reversed(range(8))), tuple(range(192, 200))])
        return outward((vertices, faces))

    part("melon", "Schale", "#0a954d", wedge(1.30, 1.49, 0.225), fluff=0.59)
    part("melon", "Weißer Rand", "#d9ff93", wedge(1.18, 1.335, 0.23), fluff=0.38)
    part("melon", "Wassermelone", "#ff344f", wedge(0.061, 1.22, 0.235, tip=True))
    seeds = []
    for r, angles_ in [(0.55, [-0.29, 0.29]), (0.93, [-0.50, 0, 0.50])]:
        for a in angles_:
            at = Vector((r * sin(a), 0.78 - r * cos(a), 0.231))
            axis = Vector((-sin(a), cos(a), 0))
            across = axis.cross(Vector(FRONT))
            seed, faces = blob(at, FRONT, axis, (0.061, 0.111, 0.04), ring=10, stacks=5)
            for v in seed:
                v -= across * (v - at).dot(across) * (v - at).dot(axis) * 3.8
            seeds.append((seed, faces))
    part("melon", "Kerne", "#381630", *seeds, glow=0, fluff=0.29)


def donut():
    def point(a, b, tube):
        r = 0.66 + tube * cos(b)
        return Vector((r * cos(a), r * sin(a), tube * sin(b)))

    dough = [[point(a, b, 0.32) for b in angles(16)] for a in angles(40)]
    part("donut", "Hefeteig", "#db7629", outward(loop_skin(dough)), fluff=0.7)
    glaze = []
    for a in angles(96):
        # Tropfen am Außenrand, innen läuft die Glasur in das Loch.
        drip = (0.5 + 0.5 * sin(7 * a + 0.48 * sin(3 * a))) ** 3
        start = 0.54 - (0.95 + 0.29 * cos(3 * a)) * drip
        end = pi - 0.35 + 0.25 * cos(5 * a)
        # Eine kleine Wulst rundet beide Ränder ab. Die Innenseite verschwindet im Teig.
        ring = [point(a, start - 0.06, 0.327), point(a, start, 0.355 + 0.012 * drip)]
        # Auf der Stirnseite bleiben die Ringe konzentrisch. Andernfalls verziehen
        # die Tropfen das Glanzlicht quer über die glatte Fläche.
        ring.extend(point(a, start + (1.02 - start) * i / 5, 0.357) for i in range(1, 6))
        ring.extend(point(a, b, 0.357) for b in (1.29, 1.57, 1.85, 2.12, 2.36))
        ring.extend([point(a, (end + 2.36) / 2, 0.357), point(a, end, 0.354), point(a, end + 0.05, 0.331)])
        ring.extend(point(a, start + (end - start) * i / 4, 0.29) for i in reversed(range(5)))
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
            rods.append(blob(point(a, b, 0.36), normal, axis, (0.041, 0.094, 0.041), 3, 7, 5))
        part("donut", f"Streusel {i}", color, *rods)


def cookie():
    dough, faces = puff((0, 0, 0), FRONT, 0.96, 0.205, 3.6, 60, 10)
    for vertex in dough:
        angle = atan2(vertex.y, vertex.x)
        edge = hypot(vertex.x, vertex.y) ** 3
        dents = sum(exp(-((angle - a) / 0.09) ** 2) for a in (-2.51, -0.86, 0.79, 1.99))
        vertex *= 1 + edge * (0.028 * cos(9 * angle) + 0.021 * sin(15 * angle) - 0.078 * dents)
    part("cookie", "Butterkeks", "#f5a952", (dough, faces), fluff=0.68)
    chips = []
    for i, (x, y, r) in enumerate([(-0.48, 0.48, 0.14), (0.1, 0.68, 0.115), (0.57, 0.32, 0.16),
                                   (-0.68, -0.07, 0.11), (-0.12, 0.14, 0.16), (0.26, -0.2, 0.13),
                                   (-0.39, -0.42, 0.145), (0.01, -0.69, 0.09), (0.59, -0.42, 0.1)]):
        z = 0.17 - 0.03 * hypot(x, y) ** 2
        chips.append(blob((x, y, z), (x * 0.26, y * 0.26, 1), (cos(i), sin(i), 0),
                          (r, r * 0.88, 0.085), 3.4, 9, 6))
    part("cookie", "Schokostücke", "#552331", *chips, glow=0, fluff=0.25)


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
