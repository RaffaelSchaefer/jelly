"""Eine lokale Craft-Sitzung pro Material oder Modell, ohne offenes Fenster."""
import json
from pathlib import Path
import subprocess


class Craft:
    def __init__(self, app):
        binary = Path("/Applications") / f"{app}.app" / "Contents/MacOS" / f"{app.lower()}-cli"
        args = ["--no-prefs", "--threads", "4", "--undo-steps", "0"] if app == "TextureCraft" else []
        root = Path(__file__).resolve().parent
        args.extend(["serve", "--read-root", root, "--write-root", root])
        self.process = subprocess.Popen([binary, *args], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        self.counter = 0

    def close(self):
        self.process.stdin.close()
        self.process.wait()
        self.process.stdout.close()

    def call(self, method, params):
        self.counter += 1
        self.process.stdin.write(json.dumps({"id": self.counter, "method": method, "params": params}) + "\n")
        self.process.stdin.flush()
        line = self.process.stdout.readline()
        if not line:
            raise RuntimeError(f"Craft beendet mit Status {self.process.wait()}")
        return json.loads(line)

    def run(self, command, params=None):
        root = Path(__file__).resolve().parent
        params = dict(params or {})
        for key in ("dir", "mesh", "path"):
            if key in params:
                params[key] = str(Path(params[key]).relative_to(root))
        if command == "file.new" and "mesh" in params:
            reply = self.call("mesh.import", {"path": params["mesh"], "resolution": params["resolution"]})
        elif command in ("resource.import", "file.saveAs", "file.exportTextures", "file.export"):
            methods = {"resource.import": "resource.import", "file.saveAs": "project.save",
                       "file.exportTextures": "textures.export", "file.export": "outputs.export"}
            reply = self.call(methods[command], params)
        else:
            reply = self.call("command.run", {"id": command, "params": params or {}})
        if not reply.get("ok"):
            raise RuntimeError(f"{command}: {reply.get('error')}")
        result = reply["result"]
        if isinstance(result, dict) and "files" in result:
            result["files"] = [str(root / name) for name in result["files"]]
        return result
