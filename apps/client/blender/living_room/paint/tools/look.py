"""Renders close-ups of the room: blender -b --factory-startup -P look.py -- out_dir name:cx,cy,cz:ax,ay,az[:lens] ..."""
import os, runpy, sys, bpy
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
mod = runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "build_living_room.py"), run_name="room")
scene = mod["build"]()
if "dress_preview" in mod:
    try: mod["dress_preview"]()
    except Exception as error: print("dress", error)
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x, scene.render.resolution_y = 1100, 800
cam = scene.camera
for shot in args[1:]:
    parts = shot.split(":")
    cam.location = [float(v) for v in parts[1].split(",")]
    aim = Vector([float(v) for v in parts[2].split(",")])
    cam.rotation_euler = (aim - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = float(parts[3]) if len(parts) > 3 else 40
    scene.render.filepath = f"{args[0]}/{parts[0]}.png"
    bpy.ops.render.render(write_still=True, scene=scene.name)
