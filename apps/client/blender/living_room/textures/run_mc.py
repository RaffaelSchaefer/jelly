"""Builds MaterialCraft tiling textures: run_mc.py floor wall ... (cooks at 1024, writes 512)."""
import importlib, os, subprocess, sys, time
from craftctl import Session

HERE = os.path.dirname(os.path.abspath(__file__))
MAGICK = "/opt/homebrew/bin/magick"


def main(names):
    s = Session("mc")
    for name in names:
        mod = importlib.import_module(f"tex_{name}")
        t0 = time.time()
        g = mod.build(s)
        ms = g.cook()
        files = g.export(os.path.join(HERE, "out", "mc"))
        src = files[0]
        os.makedirs(os.path.join(HERE, "final"), exist_ok=True)
        dst = os.path.join(HERE, "final", f"{name}.png")
        # -scale keeps the tile seamless (box filter, no clamped borders).
        subprocess.run([MAGICK, src, "-alpha", "off", "-scale", "50%", dst], check=True)
        subprocess.run([MAGICK, dst, dst, "+append", "(", dst, dst, "+append", ")", "-append",
                        os.path.join(HERE, "final", f"{name}_2x2.png")], check=True)
        print(name, "cook", round(ms), "ms, total", round(time.time() - t0, 1), "s ->", dst)


if __name__ == "__main__":
    main(sys.argv[1:])
