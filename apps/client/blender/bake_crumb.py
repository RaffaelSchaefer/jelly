"""Keksbrösel als Farbmodulation für den Toon-Shader. Aufruf mit python3 blender/bake_crumb.py."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "living_room/textures"))
from fn import clamp01, compile_fn, fbm, get2, smooth, sw1, vnoise
from mcbuild import lin

CLI = "/Applications/MaterialCraft.app/Contents/MacOS/materialcraft-cli"


def bake(folder):
    project = folder / "crumb.sbs"
    subprocess.run([CLI, "new", "empty", project, "--size", "256", "--name", "crumb"], check=True)
    pos = get2("$pos")
    x, y = sw1(pos, 0), sw1(pos, 1)
    # Große Röstflecken und feine Poren, neutral bei einem linearen Grauwert von 0,5.
    # Auf dem UV-Kreis mit Radius 0,46 × 0,96 röstet der dünne Rand stärker.
    radius2 = (x - 0.5) * (x - 0.5) + (y - 0.5) * (y - 0.5)
    crust = smooth(0.127, 0.204, radius2)
    pores = smooth(0.64, 0.86, vnoise(x, y, 83, 7))
    value = clamp01(fbm(x, y, 7, 3, 5) * 0.6 + vnoise(x, y, 38, 9) * 0.4 - 0.13 * crust - 0.07 * pores)
    keys = [{"color": lin(color), "midpoint": 0.5, "pos": stop} for stop, color in
            [(0.23, "#804125"), (0.44, "#b99070"), (0.55, "#c8bfaa"), (0.75, "#f9edd8")]]
    steps = [
        {"id": "graph.node.add", "params": {"def": kind, "at": [i * 200, 0], "params": params}}
        for i, (kind, params) in enumerate([
            ("pixel_processor", {"color_mode": False, "function": compile_fn(value)}),
            ("gradient_map", {"gradient": {"t": "gradient", "v": {"keys": keys}}}),
            ("output", {"identifier": "basecolor", "usage": 0}),
        ])
    ]
    for i in [1, 2]:
        steps.append({"id": "graph.connect", "params": {"from": i, "to": i + 1, "toPort": "input"}})
    script = folder / "bake.json"
    script.write_text(json.dumps({"open": str(project), "steps": steps, "save": str(project)}))
    subprocess.run([CLI, "batch", script], check=True)
    subprocess.run([CLI, "export", project, folder, "--format", "png"], check=True)
    subprocess.run(["magick", next(folder.glob("*.png")), "-quality", "93",
                    HERE.parent / "src/scene/crumb.webp"], check=True)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        bake(Path(tmp))
