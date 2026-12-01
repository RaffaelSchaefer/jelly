"""Builds the tiling textures in MaterialCraft: MC_PORT=<port> python3 run_mc.py knit fabric wood
(writes <name>.png beside this script, half the cooked size). Start a window of your own first:
/Applications/MaterialCraft.app/Contents/MacOS/MaterialCraft --control <port> --empty"""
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
        dst = os.path.join(HERE, f"{name}.png")
        # -scale keeps the tile seamless (box filter, no clamped borders). Every tile ends up grey
        # between 55 % and white, so one opacity means the same strength for all of them.
        subprocess.run([MAGICK, src, "-alpha", "off", "-scale", "50%", "-colorspace", "gray", "-auto-level", "+level", "55%,100%", dst], check=True)
        print(name, "cook", round(ms), "ms, total", round(time.time() - t0, 1), "s ->", dst)


if __name__ == "__main__":
    main(sys.argv[1:])
