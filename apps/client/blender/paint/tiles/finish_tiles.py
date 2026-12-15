"""Feiner Zwirn für Strick und geprägte Polsterrippen. Aufruf mit python3 -B tiles/finish_tiles.py."""
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from craft_cli import Craft
from fn import clamp01, frac, get2, ifelse, smooth, sqrt, sw1, vnoise
from mcbuild import Graph


def wool(session):
    """Zwei leicht gebogene, verdrillte Schlingen pro Masche und ein ungleichmäßiger Faden."""
    graph = Graph(session, "wool", 512)
    pos = get2("$pos")
    x, y = sw1(pos, 0), sw1(pos, 1)
    u, v = frac(8 * x), 2 * frac(8 * y) - 1
    side = ifelse(u < 0.5, -1, 1)
    thread = 2 * frac(2 * u) - 1 - side * (0.44 * v + 0.14 * v * v)
    tip = sqrt(thread * thread + 0.44 * v * v)
    fibre = vnoise(x, y, 128, 9.0)
    curve = 1 - smooth(0.16, 1.1, tip)
    strand = clamp01(curve + (fibre - 0.5) * 0.19 - thread * 0.07)
    source = graph.pp(strand, label="Wollfäden")
    color = graph.gradient(source, [(0, "#949494"), (0.48, "#dadada"), (1, "#ffffff")])
    graph.output(color)
    graph.cook()
    with tempfile.TemporaryDirectory(dir=HERE) as folder:
        source = graph.export(folder)[0]
        subprocess.run(["magick", source, "-alpha", "off", "-strip", HERE / "wool.png"], check=True)


if __name__ == "__main__":
    session = Craft("MaterialCraft")
    try:
        wool(session)
    finally:
        session.close()
    subprocess.run(["/Applications/VectorCraft.app/Contents/MacOS/vectorcraft-cli", "--safe-mode",
                    "convert", HERE / "padding.svg", HERE / "padding.png", "--width", "512"], check=True)
