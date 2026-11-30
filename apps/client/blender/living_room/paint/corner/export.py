"""Builds the room, writes the paint GLBs to S/paint and corner_guides.json (frames and guide lines of
the corner, unscaled world frame).  blender -b --factory-startup -P export.py"""
import json, os, runpy, sys
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))
mod = runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "build_living_room.py"), run_name="room")
scene = mod["build"]()
scene.view_layers[0].update()
corner = sys.modules["living_room.corner"]
state, scale = mod["STATE"], mod["SCALE"]
out = {"frames": {}, "guides": {}}
for name, obj in corner.FRAMES.items():
    m = obj.matrix_world.copy()
    out["frames"][name] = [[m[r][c] / scale for c in range(4)] for r in range(3)]
for name, mesh, frame, points in corner.GUIDES:
    m = frame.matrix_world
    out["guides"][name] = {"part": f"{state['colours'][mesh.name]}__{mesh.name}", "points": [list((m @ Vector(p)) / scale) for p in points]}
mod["export_paint"](scene, os.path.join(HERE, "paint"))
json.dump(out, open(os.path.join(HERE, "paint", "corner_guides.json"), "w"), indent=0)
print("guides", len(out["guides"]), "frames", len(out["frames"]))
