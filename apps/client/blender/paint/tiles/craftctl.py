"""Control channel client for TextureCraft and MaterialCraft; the port of MaterialCraft comes from
the environment variable MC_PORT (default 7879).

CLI: craftctl.py tc|mc <method> ['<json params>'] ...
     craftctl.py tc|mc run <command id> ['<json params>']
"""
import base64, json, os, socket, sys, tempfile

APPS = {"tc": (7878, "texturecraft"), "mc": (int(os.environ.get("MC_PORT", 7879)), "materialcraft")}


class Session:
    def __init__(self, app):
        port, name = APPS[app]
        token = open(os.path.join(tempfile.gettempdir(), f"{name}-control-{port}.token")).read().strip()
        self.sock = socket.create_connection(("127.0.0.1", port), timeout=1800)
        self.stream = self.sock.makefile("rw")
        self.counter = 0
        r = self.call("auth", {"token": token})
        if not r.get("ok"):
            raise RuntimeError(r)

    def call(self, method, params=None):
        self.counter += 1
        self.stream.write(json.dumps({"id": self.counter, "method": method, "params": params or {}}) + "\n")
        self.stream.flush()
        return json.loads(self.stream.readline())

    def run(self, cmd, params=None, check=True):
        r = self.call("command.run", {"id": cmd, "params": params or {}})
        if check and not r.get("ok"):
            raise RuntimeError(f"{cmd} {json.dumps(params)[:300]} -> {r.get('error')}")
        return r.get("result")

    def shot(self, method, path, params=None):
        r = self.call(method, params or {})
        if not r.get("ok"):
            raise RuntimeError(r)
        open(path, "wb").write(base64.b64decode(r["result"]["png"]))
        return path


if __name__ == "__main__":
    s = Session(sys.argv[1])
    args = sys.argv[2:]
    while args:
        method = args.pop(0)
        if method == "run":
            cmd = args.pop(0)
            params = json.loads(args.pop(0)) if args and args[0].startswith("{") else {}
            r = s.call("command.run", {"id": cmd, "params": params})
        else:
            params = json.loads(args.pop(0)) if args and args[0].startswith("{") else {}
            r = s.call(method, params)
        print(method, "=>", json.dumps(r, ensure_ascii=False)[:8000])
