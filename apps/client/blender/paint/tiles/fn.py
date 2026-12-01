"""Tiny expression DSL that compiles to MaterialCraft function graphs (pixel processor)."""


class E:
    def __init__(self, op, inputs=(), value=None):
        self.op, self.inputs, self.value = op, list(inputs), value

    # arithmetic
    def __add__(a, b): return E("add", [a, lift(b)])
    def __radd__(a, b): return E("add", [lift(b), a])
    def __sub__(a, b): return E("sub", [a, lift(b)])
    def __rsub__(a, b): return E("sub", [lift(b), a])
    def __mul__(a, b): return E("mul", [a, lift(b)])
    def __rmul__(a, b): return E("mul", [lift(b), a])
    def __truediv__(a, b): return E("div", [a, lift(b)])
    def __rtruediv__(a, b): return E("div", [lift(b), a])
    def __neg__(a): return E("neg", [a])
    def __gt__(a, b): return E("gt", [a, lift(b)])
    def __lt__(a, b): return E("lr", [a, lift(b)])
    def __mod__(a, b): return E("mod", [a, lift(b)])


def lift(x):
    if isinstance(x, E):
        return x
    return E("const_float1", value={"t": "float", "v": float(x)})


def f2(x, y): return E("const_float2", value={"t": "float2", "v": [float(x), float(y)]})
def get1(name): return E("get_float1", value={"t": "text", "v": name})
def get2(name): return E("get_float2", value={"t": "text", "v": name})
def sw1(v, i): return E("swizzle1", [v], {"t": "int", "v": i})
def vec2(a, b): return E("vector2", [lift(a), lift(b)])
def vec3(a, b, c): return E("vector3", [E("vector2", [lift(a), lift(b)]), lift(c)])
def vec4(a, b, c, d): return E("vector4", [vec3(a, b, c), lift(d)])
def floor(a): return E("floor", [lift(a)])
def ceil(a): return E("ceil", [lift(a)])
def sin(a): return E("sin", [lift(a)])
def cos(a): return E("cos", [lift(a)])
def fabs(a): return E("abs", [lift(a)])
def sqrt(a): return E("sqrt", [lift(a)])
def pw(a, b): return E("pow", [lift(a), lift(b)])
def mn(a, b): return E("min", [lift(a), lift(b)])
def mx(a, b): return E("max", [lift(a), lift(b)])
def lerp(a, b, t): return E("lerp", [lift(a), lift(b), lift(t)])
def atan2v(v): return E("atan2", [v])
def ifelse(c, a, b): return E("ifelse", [c, lift(a), lift(b)])
def samplelum(pos, index=0): return E("samplelum", [pos], {"t": "int", "v": index})
def samplecol(pos, index=0): return E("samplecol", [pos], {"t": "int", "v": index})


def frac(a):
    a = lift(a)
    return a - floor(a)


def clamp01(a): return mn(mx(a, 0.0), 1.0)


def smooth(e0, e1, x):
    t = clamp01((lift(x) - e0) / (e1 - e0))
    return t * t * (3.0 - 2.0 * t)


def hash1(x):
    """Pseudo-random 0..1 from a float."""
    return frac(sin(lift(x) * 127.1 + 311.7) * 43758.5453)


def hash2(x, y):
    return frac(sin(lift(x) * 127.1 + lift(y) * 311.7 + 74.7) * 43758.5453)


def compile_fn(out):
    nodes, ids = [], {}

    def visit(e):
        if id(e) in ids:
            return ids[id(e)]
        ins = [visit(i) for i in e.inputs]
        nid = len(nodes) + 1
        node = {"id": nid, "op": e.op, "inputs": ins, "pos": [140.0 * (nid % 20), 120.0 * (nid // 20)], "type_code": 0}
        if e.value is not None:
            node["value"] = e.value
        nodes.append(node)
        ids[id(e)] = nid
        return nid

    root = visit(out)
    return {"t": "function", "v": {"nodes": nodes, "output": root}}


def vnoise(x, y, n, seed=0.0):
    """Tileable value noise with n cells over 0..1 (period 1 in x and y)."""
    X, Y = lift(x) * float(n), lift(y) * float(n)
    ix, iy = floor(X), floor(Y)
    fx, fy = X - ix, Y - iy
    ix1, iy1 = (ix + 1.0) % float(n), (iy + 1.0) % float(n)
    ix0, iy0 = ix % float(n), iy % float(n)
    s = float(seed) * 17.0
    h00, h10 = hash2(ix0 + s, iy0), hash2(ix1 + s, iy0)
    h01, h11 = hash2(ix0 + s, iy1), hash2(ix1 + s, iy1)
    u = fx * fx * (3.0 - 2.0 * fx)
    v = fy * fy * (3.0 - 2.0 * fy)
    return lerp(lerp(h00, h10, u), lerp(h01, h11, u), v)


def fbm(x, y, n, octaves=3, seed=0.0):
    total, amp, norm = None, 1.0, 0.0
    for o in range(octaves):
        term = vnoise(x, y, n * (2 ** o), seed + o * 3.0) * amp
        total = term if total is None else total + term
        norm += amp
        amp *= 0.5
    return total / norm


def vnoise2(x, y, nx, ny, seed=0.0):
    """Tileable value noise with nx by ny cells (stretched cells for streaks)."""
    X, Y = lift(x) * float(nx), lift(y) * float(ny)
    ix, iy = floor(X), floor(Y)
    fx, fy = X - ix, Y - iy
    ix0, iy0 = ix % float(nx), iy % float(ny)
    ix1, iy1 = (ix + 1.0) % float(nx), (iy + 1.0) % float(ny)
    s = float(seed) * 17.0
    h00, h10 = hash2(ix0 + s, iy0), hash2(ix1 + s, iy0)
    h01, h11 = hash2(ix0 + s, iy1), hash2(ix1 + s, iy1)
    u = fx * fx * (3.0 - 2.0 * fx)
    v = fy * fy * (3.0 - 2.0 * fy)
    return lerp(lerp(h00, h10, u), lerp(h01, h11, u), v)
