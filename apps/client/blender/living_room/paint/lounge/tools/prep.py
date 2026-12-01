"""Exports the paint GLBs into S/paint and the frames of the lounge groups (unscaled room space) into S/paint/frames.json."""
import json, os, runpy, sys
S = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
mod = runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "..", "build_living_room.py"), run_name="room")
mod["main"](["--paint", os.path.join(S, "paint")])
import bpy
scene = bpy.data.scenes[mod["NAME"]]
room = scene.objects["room"]
inv = room.matrix_world.inverted()
names = ("couch", "window", "lounge_plush", "controller_white", "controller_ink", "pillow_coral_frame", "pillow_rose_frame", "pillow_lilac_frame")
frames = {n: [list(r) for r in (inv @ scene.objects[n].matrix_world)] for n in names}
frames["throw_grid"] = mod["lounge"].GUIDES["throw"]
json.dump(frames, open(os.path.join(S, "paint", "frames.json"), "w"), indent=1)
print("frames:", list(frames))
