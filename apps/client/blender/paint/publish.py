"""Aus dem TextureCraft-Export die spielbare Auflösung mit ruhigen Kanten erzeugen."""
import json
from pathlib import Path
import subprocess
import tempfile

PHOTO = "/Applications/PhotoCraft.app/Contents/MacOS/photocraft-cli"
LIMITS = json.loads((Path(__file__).resolve().parents[4] / "packages/jelly-scene/art/cosmeticSizes.json").read_text())
LARGE = LIMITS["large"]


def publish(source, target, size=None, budget=None):
    """Erst verkleinern, dann den lokalen Kontrast der Maschen und Ziernähte zurückholen."""
    target = Path(target)
    size = size or (1024 if target.stem in LARGE else 512)
    budget = budget or (LIMITS["largeBytes"] if target.stem in LARGE else LIMITS["defaultBytes"])
    with tempfile.TemporaryDirectory() as tmp:
        small = Path(tmp) / "small.png"
        detail = Path(tmp) / "detail.png"
        subprocess.run(["magick", source, "-alpha", "off", "-resize", f"{size}x{size}", small], check=True)
        subprocess.run([PHOTO, "run", small, "--cmd", "filter.sharpen.unsharpMask",
                        "--params", '{"radius":0.85,"amount":42,"threshold":3}', "--out", detail],
                       check=True, stdout=subprocess.DEVNULL)
        for quality in (90, 85, 80, 75, 70, 60, 50, 40):
            file = Path(tmp) / target.name
            subprocess.run(["magick", detail, "-alpha", "off", "-strip", "-quality", str(quality),
                            "-define", "webp:use-sharp-yuv=true", file], check=True)
            if file.stat().st_size <= budget:
                target.write_bytes(file.read_bytes())
                print(f"{target.name}: {size} px, {file.stat().st_size} Bytes, Qualität {quality}")
                return str(target)
        raise ValueError(f"{target.name} braucht mehr als {budget} Bytes.")
