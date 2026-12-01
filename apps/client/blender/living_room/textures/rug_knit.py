"""Second pass on the rug: opens the painted rug project, lays the MaterialCraft knit
(projects/knit.mcmat) over everything as a multiplied fill layer, exports and saves."""
import json, os, sys
from tclib import Canvas, HERE, PRESET, MAGICK
from craftctl import Session
import subprocess

REPEAT = 5       # knit tiles across the rug (8 stitches each, about 0.2 jelly units per stitch)
OPACITY = 0.6


def main():
    s = Session("tc")
    s.run("file.open", {"path": os.path.join(HERE, "projects", "rug.tcraft")})
    layers = s.run("layer.list")
    top = layers[0]["id"]
    # material.load of the .mcmat fails here ("unsupported: MaterialCraft material version 2
    # (this version reads up to 1)"), so the knit comes in as MaterialCraft's exported map.
    res = s.run("resource.import", {"path": os.path.join(HERE, "out", "mc", "knit_basecolor.png")})
    print("resource.import", res)
    name = res.get("name") if isinstance(res, dict) else res
    s.run("layer.select", {"layer": top})
    r = s.run("layer.add.image", {"name": name, "channel": "baseColor", "projection": "uv", "scale": REPEAT})
    print("layer.add.image", json.dumps(r)[:300])
    layer = r.get("layer") if isinstance(r, dict) else s.run("layer.list")[0]["id"]
    # Only the colour, multiplied: the knit darkens the paint a little in its grooves.
    s.run("layer.blend", {"layer": layer, "channel": "baseColor", "mode": "multiply", "opacity": OPACITY})
    for l in s.run("layer.list"):
        print(l["id"], l["name"], l["kind"], json.dumps(l.get("channels", {}))[:200])
    outdir = os.path.join(HERE, "out", "tc", "rug_knit")
    os.makedirs(outdir, exist_ok=True)
    f = s.run("file.exportTextures", {"dir": outdir, "preset": PRESET, "format": "png"})["files"][0]
    subprocess.run([MAGICK, f, "-alpha", "off", "-resize", "1024x1024!", os.path.join(HERE, "final", "rug.png")], check=True)
    s.run("file.saveAs", {"path": os.path.join(HERE, "projects", "rug.tcraft")})
    print("ok")


if __name__ == "__main__":
    main()
