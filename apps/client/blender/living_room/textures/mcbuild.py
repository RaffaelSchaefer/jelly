"""Helpers to build MaterialCraft graphs over the control channel."""
import json, os
from craftctl import Session
from fn import compile_fn

HERE = os.path.dirname(os.path.abspath(__file__))


def lin(hex_):
    """sRGB hex to linear [r, g, b, 1] (gradient keys and function values are linear)."""
    h = hex_.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out + [1.0]


class Graph:
    def __init__(self, s, name, size=1024):
        self.s = s
        self.name = name
        r = s.run("file.new", {"name": name, "template": "empty", "size": size})
        self.index = r["graph"]
        self.name = r["name"]
        self.col = 0

    def node(self, def_, params=None, at=None, inputs=None, label=None):
        args = {"def": def_, "params": params or {}}
        if at:
            args["at"] = at
        if label:
            args["label"] = label
        nid = self.s.run("graph.node.add", args)["id"]
        for port, src in (inputs or {}).items():
            self.s.run("graph.connect", {"from": src, "to": nid, "toPort": port})
        return nid

    def pp(self, expr, color=False, at=None, input0=None, label=None):
        ins = {"input0": input0} if input0 else None
        return self.node("pixel_processor", {"color_mode": color, "function": compile_fn(expr)}, at, ins, label)

    def gradient(self, src, stops, at=None, label=None):
        keys = [{"color": lin(c), "midpoint": 0.5, "pos": float(p)} for p, c in stops]
        return self.node("gradient_map", {"gradient": {"t": "gradient", "v": {"keys": keys}}}, at, {"input": src}, label)

    def uniform(self, hex_, at=None, label=None):
        return self.node("uniform", {"color": hex_}, at, label=label)

    def blend(self, fg, bg, mask=None, mode=0, opacity=1.0, at=None, label=None):
        ins = {"foreground": fg, "background": bg}
        if mask:
            ins["mask"] = mask
        return self.node("blend", {"mode": mode, "opacity": opacity}, at, ins, label)

    def blur(self, src, intensity, at=None, label=None):
        return self.node("blur", {"intensity": intensity}, at, {"input": src}, label)

    def output(self, src, ident="basecolor", usage=0, at=None):
        return self.node("output", {"identifier": ident, "usage": usage}, at, {"input": src})

    def cook(self):
        # A long cook can time out on the control channel while it keeps running: ask again.
        for _ in range(20):
            r = self.s.call("command.run", {"id": "graph.cook", "params": {"full": True}})
            if r.get("ok"):
                break
            if "timeout" not in str(r.get("error")):
                raise RuntimeError(r)
        c = r["result"]
        errs = [(n["id"], n["def"], n["error"]) for n in c["nodes"] if n.get("error")]
        if errs:
            raise RuntimeError(f"cook errors in {self.name}: {errs}")
        return c["ms"]

    def export(self, outdir):
        # file.export refuses to overwrite ("duplicate export filename"): one folder per run.
        import time
        outdir = os.path.join(outdir, time.strftime("%H%M%S"))
        os.makedirs(outdir, exist_ok=True)
        return self.s.run("file.export", {"dir": outdir, "format": "png", "graph": self.index})["files"]
