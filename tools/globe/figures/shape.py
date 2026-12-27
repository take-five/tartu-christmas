"""Shapes as functions of numpy arrays. All places are in metres in the axes of the page: x to the left of the figure, y up and z to the front."""
import numpy as np

TURN = 2 * np.pi


def vec(*p):
    return np.array(p, float)


def unit(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


def mix(a, b, t):
    return a + (b - a) * t


def smooth(a, b, t):
    k = np.clip((np.asarray(t, float) - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def rgb(text):
    """The linear colour of '#rrggbb'."""
    c = np.array([int(text[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# Noise. One seed gives the same result in each run.

def _hash(i, j, k, seed):
    n = (i * 73856093) ^ (j * 19349663) ^ (k * 83492791) ^ (seed * 2654435761 & 0x7FFFFFFF)
    n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535 * 2 - 1


def noise(p, size=1.0, seed=0):
    """Soft noise from -1 to 1. `size` is the size of a bump in the unit of `p`."""
    p = np.asarray(p, float) / size
    if p.shape[-1] == 2:
        p = np.concatenate([p, np.zeros_like(p[..., :1])], -1)
    low = np.floor(p).astype(np.int64)
    f = p - low
    f = f * f * (3 - 2 * f)
    total = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = np.where(a, f[..., 0], 1 - f[..., 0]) * np.where(b, f[..., 1], 1 - f[..., 1]) * np.where(c, f[..., 2], 1 - f[..., 2])
                total = total + w * _hash(low[..., 0] + a, low[..., 1] + b, low[..., 2] + c, seed)
    return total


def layers(p, size, seed=0, count=4):
    return sum(noise(p, size / 2 ** i, seed + i) / 2 ** i for i in range(count)) / 1.6


# Curves.

def spline(rows, t):
    """A smooth way through rows of numbers. `t` goes from 0 to 1."""
    rows = np.asarray(rows, float)
    last = len(rows) - 1
    at = np.clip(np.asarray(t, float), 0, 1) * last
    i = np.minimum(np.floor(at).astype(int), max(0, last - 1))
    a, b, c, d = (rows[np.clip(i + k, 0, last)] for k in (-1, 0, 1, 2))
    s = (at - i)[..., None]
    return b + 0.5 * s * (c - a + s * (2 * a - 5 * b + 4 * c - d + s * (3 * (b - c) + d - a)))


def keyed(rows, t):
    """The same, but the first number of each row is its place on the way. The curve does not go beyond the rows (monotone)."""
    rows = np.asarray(rows, float)
    x, y = rows[:, 0], rows[:, 1:]
    t = np.asarray(t, float)
    h = np.diff(x)[:, None]
    slope = np.diff(y, axis=0) / h
    m = np.zeros_like(y)
    m[0], m[-1] = slope[0], slope[-1]
    same = slope[:-1] * slope[1:] > 0
    w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
    with np.errstate(divide='ignore', invalid='ignore'):
        inner = (w1 + w2) / (w1 / slope[:-1] + w2 / slope[1:])
    m[1:-1] = np.where(same, inner, 0)
    i = np.clip(np.searchsorted(x, t, side='right') - 1, 0, len(x) - 2)
    s = np.clip((t - x[i]) / (x[i + 1] - x[i]), 0, 1)[..., None]
    g = h[i]
    return (1 + 2 * s) * (1 - s) ** 2 * y[i] + s * (1 - s) ** 2 * g * m[i] + s * s * (3 - 2 * s) * y[i + 1] + s * s * (s - 1) * g * m[i + 1]


# Surfaces: functions (u, v) from 0 to 1 that give places.

def lathe(rows, warp=None, squash=2.0, arc=TURN, turn=0.0):
    """A round piece around the y axis from rings [y, half width, half depth, forward, aside]. u = 0.5 is the front, and u grows to the left."""
    rows = np.array([list(r) + [0] * (5 - len(r)) if len(r) > 2 else [r[0], r[1], r[1], 0, 0] for r in rows], float)
    steps = np.linalg.norm(np.diff(rows[:, :3], axis=0), axis=1)
    keys = np.concatenate([[0], np.cumsum(np.maximum(steps, 1e-4))])
    rows = np.column_stack([keys / keys[-1], rows])

    def at(u, v):
        a = (np.asarray(u) - 0.5) * arc + turn
        y, w, d, z, x = np.moveaxis(keyed(rows, v), -1, 0)
        s, c = np.sin(a), np.cos(a)
        k = (np.abs(s) ** squash + np.abs(c) ** squash) ** (-1 / squash) if squash != 2 else 1
        p = np.stack([s * w * k + x, y, c * d * k + z], -1)
        return warp(p, a, v) if warp else p
    return at


def tube(points, radius, flat=1.0, up=(0, 0, 1), closed=False, twist=0.0, round_ends=True, warp=None, count=600):
    """A limb or a thread. `radius` is a number, rows [place, radius] or a function of the way. `flat` is the depth along `up` as a share of the width."""
    t = np.linspace(0, 1, count)
    line = spline(points, t)
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    even = np.interp(np.linspace(0, long[-1], count), long, t)
    line = spline(points, even)
    way = unit(np.gradient(line, axis=0))
    side = np.zeros_like(line)
    s = np.asarray(up, float)
    for i in range(count):
        s = s - way[i] * s.dot(way[i])
        s = s / np.linalg.norm(s)
        side[i] = s
    if callable(radius):
        size = radius(t)
    elif np.ndim(radius):
        size = keyed(radius, t)[..., 0]
    else:
        size = np.full(count, float(radius))
    size = np.broadcast_to(size, (count,)).copy()
    if round_ends:
        for end in (t * long[-1], (1 - t) * long[-1]):
            near = np.clip(end / np.maximum(size, 1e-6), 0, 1)
            size = size * np.sqrt(np.clip(1 - (1 - near) ** 2, 0, 1))
    out = np.cross(way, side)
    flats = flat(t) if callable(flat) else np.full(count, float(flat))

    def at(u, v):
        v = np.asarray(v, float)
        take = lambda rows: np.stack([np.interp(v, t, rows[:, k]) for k in range(3)], -1)
        a = np.asarray(u) * TURN + twist * v
        r = np.interp(v, t, size)
        f = np.interp(v, t, flats)
        p = take(line) + take(side) * (np.cos(a) * r * f)[..., None] - take(out) * (np.sin(a) * r)[..., None]
        return warp(p, a, v, r) if warp else p
    at.long = long[-1]
    return at


def moved(surface, matrix):
    """`matrix` is 4 x 4 in the axes of the page."""
    m = np.asarray(matrix, float)
    return lambda u, v: surface(u, v) @ m[:3, :3].T + m[:3, 3]


def mirrored(surface):
    return lambda u, v: surface(1 - np.asarray(u), v) * [-1, 1, 1]


def ball(at, size, turn=None):
    size = np.broadcast_to(size, 3)

    def f(u, v):
        a, e = (np.asarray(u) - 0.5) * TURN, (np.asarray(v) - 0.5) * np.pi
        p = np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], -1) * size
        return (p if turn is None else p @ np.asarray(turn).T) + np.asarray(at, float)
    return f


def frame(at, z, up=(0, 1, 0)):
    """A 4 x 4 matrix with its z axis along `z`."""
    z = unit(np.asarray(z, float))
    x = unit(np.cross(np.asarray(up, float), z))
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, np.cross(z, x), z, at
    return m


def rotation(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])


def placed(at, turn=None, scale=1):
    m = np.eye(4)
    m[:3, :3] = (np.eye(3) if turn is None else turn) * scale
    m[:3, 3] = at
    return m


# Distances to solid shapes, for heads that are one soft mass.

def egg(at, size, turn=None):
    at, size = np.asarray(at, float), np.broadcast_to(size, 3).astype(float)

    def d(p):
        q = p - at
        if turn is not None:
            q = q @ np.asarray(turn)
        a = np.linalg.norm(q / size, axis=-1)
        b = np.linalg.norm(q / size ** 2, axis=-1)
        return a * (a - 1) / np.maximum(b, 1e-9)
    return d


def bar(a, b, ra, rb=None):
    a, b = np.asarray(a, float), np.asarray(b, float)
    rb = ra if rb is None else rb

    def d(p):
        ab = b - a
        t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
        return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - mix(ra, rb, t)
    return d


def join(first, second, soft):
    def d(p):
        a, b = first(p), second(p)
        h = np.clip(0.5 + 0.5 * (b - a) / soft, 0, 1)
        return mix(b, a, h) - soft * h * (1 - h)
    return d


def cut(first, second, soft):
    def d(p):
        a, b = first(p), -second(p)
        h = np.clip(0.5 - 0.5 * (b - a) / soft, 0, 1)
        return mix(b, a, h) + soft * h * (1 - h)
    return d


def radial(distance, centre, reach=1.0):
    """The surface of a solid, seen from a point inside it. u = 0.5 is the front, and v goes from the lower end to the upper one."""
    centre = np.asarray(centre, float)

    def along(way):
        t = np.full(way.shape[:-1], reach)
        for _ in range(70):
            t = t - distance(centre + way * t[..., None]) * 0.72
        return centre + way * t[..., None]

    def f(u, v):
        a, e = (np.asarray(u) - 0.5) * TURN, (np.asarray(v) - 0.5) * np.pi * 0.9999
        return along(np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], -1))
    f.along = lambda way: along(unit(np.asarray(way, float)))
    f.on = lambda az, el: along(np.stack([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)], -1))
    return f


def normal_of(surface, u, v, e=2e-3):
    u, v = np.asarray(u, float), np.asarray(v, float)
    a = surface(u + e, v) - surface(u - e, v)
    b = surface(u, np.minimum(v + e, 1)) - surface(u, np.maximum(v - e, 0))
    return unit(np.cross(a, b))


class Creases:
    """Folds of cloth as soft ridges in (u, v). Each one is [u0, v0, u1, v1, width, height] with the width as a share of v. `wide` is the length around as a share of the length along."""

    def __init__(self, rows, wide=1.0):
        self.rows, self.wide = rows, wide

    def __call__(self, u, v):
        total = np.zeros(np.broadcast(u, v).shape)
        for u0, v0, u1, v1, w, h in self.rows:
            ax, ay = (u1 - u0) * self.wide, v1 - v0
            # u is a circle.
            x = ((u - u0 + 0.5) % 1 - 0.5) * self.wide
            y = v - v0
            s = np.clip((x * ax + y * ay) / (ax * ax + ay * ay), -0.2, 1.2)
            d = np.hypot(x - s * ax, y - s * ay) / w
            # The ridge is thin and high in its middle, and the cloth beside it is a little lower.
            fade = np.sin(np.clip(s, 0, 1) * np.pi) ** 0.6 if ax or ay else 1
            total = total + h * fade * (np.exp(-d * d) * 1.25 - 0.45 * np.exp(-(d * 0.45) ** 2))
        return total


def scattered(seed, count, box, angle, long, width, height):
    """Rows for Creases with chance: `box` is [u0, u1, v0, v1], and all others are [least, most]."""
    r = np.random.default_rng(seed)
    out = []
    for _ in range(count):
        u, v = r.uniform(*box[:2]), r.uniform(*box[2:])
        a, l = r.uniform(*angle), r.uniform(*long)
        out.append([u - np.cos(a) * l / 2, v - np.sin(a) * l / 2, u + np.cos(a) * l / 2, v + np.sin(a) * l / 2, r.uniform(*width), r.uniform(*height)])
    return out
