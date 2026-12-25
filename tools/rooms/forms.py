"""Forms for models.py. A form is a list of places (s to the right, y up, d to the front, in metres), faces, colours, kinds of surface and
places on the surface in metres. The front of a piece looks to larger d, as in src/rooms/shapes.js."""
import math

import bpy
import numpy as np

PLAIN, WOOD, CRUST, PAPER = 0, 5, 6, 7
TAU = 2 * math.pi


def linear(code):
    """A colour like #aabbcc as the numbers that the light uses."""
    v = np.array([int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def mix(a, b, share):
    share = np.clip(np.asarray(share, float), 0, 1)[..., None]
    return np.asarray(a) * (1 - share) + np.asarray(b) * share


class Form:
    def __init__(self, places, faces, colour, cover=PLAIN, uv=None):
        self.places = np.asarray(places, float).reshape(-1, 3)
        self.faces = [tuple(int(i) for i in f) for f in faces]
        n = len(self.places)
        self.colour = np.broadcast_to(linear(colour) if isinstance(colour, str) else colour, (n, 3)).copy()
        self.cover = np.full(n, cover)
        self.uv = np.asarray(uv, float).reshape(-1, 2) if uv is not None else np.column_stack([self.places[:, 0] + self.places[:, 1] * 0.7, self.places[:, 2] + self.places[:, 1] * 0.7])

    def __add__(self, other):
        n = len(self.places)
        out = Form.__new__(Form)
        out.places = np.vstack([self.places, other.places])
        out.faces = self.faces + [tuple(i + n for i in f) for f in other.faces]
        out.colour = np.vstack([self.colour, other.colour])
        out.cover = np.concatenate([self.cover, other.cover])
        out.uv = np.vstack([self.uv, other.uv])
        return out

    def move(self, s=0, y=0, d=0):
        self.places = self.places + (s, y, d)
        return self

    def scale(self, s=1, y=1, d=1):
        self.places = self.places * (s, y, d)
        return self

    def turn(self, degrees, axis="y"):
        a = math.radians(degrees)
        i, k = {"y": (2, 0), "s": (1, 2), "d": (0, 1)}[axis]
        p = self.places.copy()
        self.places[:, i] = p[:, i] * math.cos(a) - p[:, k] * math.sin(a)
        self.places[:, k] = p[:, i] * math.sin(a) + p[:, k] * math.cos(a)
        return self

    def bend(self, change):
        """`change(s, y, d)` gives the new places."""
        self.places = np.column_stack(change(*self.places.T))
        return self

    def object(self, name):
        mesh = bpy.data.meshes.new(name)
        # Blender has z up, and its exporter turns y to the back.
        mesh.from_pydata(np.column_stack([self.places[:, 0], -self.places[:, 2], self.places[:, 1]]).tolist(), [], self.faces)
        corners = np.empty(len(mesh.loops), int)
        mesh.loops.foreach_get("vertex_index", corners)
        mesh.uv_layers.new(name="metres").data.foreach_set("uv", (self.uv[corners] * (1, -1) + (0, 1)).ravel())
        mesh.color_attributes.new("Color", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.column_stack([self.colour, np.ones(len(self.colour))]).astype(np.float32).ravel())
        mesh.attributes.new("_COVER", "FLOAT", "POINT").data.foreach_set("value", self.cover.astype(np.float32))
        for polygon in mesh.polygons:
            polygon.use_smooth = True
        mesh.validate()
        thing = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(thing)
        return thing


def grid(rows, columns, closed=False):
    """The faces of a net of corners. With `closed` the last column meets the first one."""
    faces = []
    for j in range(rows - 1):
        for i in range(columns if closed else columns - 1):
            k = (i + 1) % columns
            faces.append((j * columns + i, (j + 1) * columns + i, (j + 1) * columns + k, j * columns + k))
    return faces


def rounded(w, d, corner, count):
    """Points of a rectangle with round corners, seen from above."""
    points = []
    corner = min(corner, w / 2, d / 2)
    for q, (x, z) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for k in range(count):
            a = (q + k / (count - 1)) * TAU / 4
            points.append((x * (w / 2 - corner) + corner * math.cos(a), z * (d / 2 - corner) + corner * math.sin(a)))
    return np.array(points)


def slab(outline, layers, colour, cover=PLAIN, inner=(0.66, 0.33)):
    """A body with a flat outline. `layers` go from the lower to the upper side as (metres that the edge lies inside, height).
    Both ends have rings of corners inside, so that shadows and bends show on them."""
    size = np.abs(outline).max(0)
    rings = []
    low, high = layers[0], layers[-1]
    steps = [(low, k) for k in inner[::-1]] + [(layer, 1) for layer in layers] + [(high, k) for k in inner]
    for (inset, y), k in steps:
        ring = outline * (1 - inset / size) * k
        rings.append(np.column_stack([ring[:, 0], np.full(len(ring), y), ring[:, 1]]))
    n = len(outline)
    places = np.vstack(rings + [[(0, low[1], 0), (0, high[1], 0)]])
    faces = grid(len(rings), n, closed=True)
    last = (len(rings) - 1) * n
    faces += [(len(places) - 2, i, (i + 1) % n) for i in range(n)] + [(len(places) - 1, last + (i + 1) % n, last + i) for i in range(n)]
    return Form(places, faces, colour, cover, places[:, [0, 2]] + places[:, [1]] * 0.8)


def board(w, d, corner, layers, colour, cover=PLAIN, across=(4, 4), bends=2):
    """A slab with round corners and an even net on both sides, so that it can be bent. `layers` are those of `slab`."""
    axes = []
    for size, count in ((w, across[0]), (d, across[1])):
        c, half = corner, size / 2
        side = np.linspace(0, c, bends + 1)
        axes.append(np.concatenate([-half + side[:-1], np.linspace(-half + c, half - c, count + 1), half - c + side[1:]]))
    x, z = [a.ravel() for a in np.meshgrid(*axes, indexing="ij")]
    # The squares in the corners become quarters of a circle.
    a, b = [np.clip((np.abs(v) - size / 2) / corner + 1, 0, 1) for v, size in ((x, w), (z, d))]
    move = (a > 0) & (b > 0)
    flat = [np.where(move, np.sign(v) * (size / 2 - corner + corner * p * np.sqrt(1 - q**2 / 2)), v) for v, size, p, q in ((x, w, a, b), (z, d, b, a))]
    nx, nz = len(axes[0]), len(axes[1])
    rim = [i * nz for i in range(nx)] + [(nx - 1) * nz + j for j in range(1, nz)] + [i * nz + nz - 1 for i in range(nx - 2, -1, -1)] + [j for j in range(nz - 2, 0, -1)]
    level = lambda inset, y: np.column_stack([flat[0] * (1 - 2 * inset / w), np.full(len(x), y), flat[1] * (1 - 2 * inset / d)])
    low, high = level(*layers[0]), level(*layers[-1])
    places = [low, high]
    net = grid(nx, nz)
    faces = net + [tuple(i + len(low) for i in f[::-1]) for f in net]
    start, before = 2 * len(low), np.array(rim)
    for k, layer in enumerate(layers[1:], 1):
        if k == len(layers) - 1:
            ring = np.array(rim) + len(low)
        else:
            places.append(level(*layer)[rim])
            ring = np.arange(len(rim)) + start
            start += len(rim)
        for i in range(len(rim)):
            j = (i + 1) % len(rim)
            faces.append((ring[i], ring[j], before[j], before[i]))
        before = ring
    places = np.vstack(places)
    return Form(places, faces, colour, cover, places[:, [0, 2]] + places[:, [1]] * 0.8)


def lathe(outline, colour, sides=32, cover=PLAIN):
    """A round body from (radius, height), from the foot up."""
    outline = np.asarray(outline, float)
    a = np.arange(sides) * TAU / sides
    places = np.array([(r * math.cos(t), y, r * math.sin(t)) for r, y in outline for t in a])
    return Form(places, grid(len(outline), sides, closed=True), colour, cover)


def sweep(line, radii, colour, sides=10, cover=PLAIN, flat=1.0, ends=True):
    """A stick along `line` with a radius for each point. Its section is `flat` times as high as wide."""
    line, radii = np.asarray(line, float), np.broadcast_to(radii, len(line)).astype(float)
    way = np.gradient(line, axis=0)
    way /= np.linalg.norm(way, axis=1)[:, None]
    side = np.cross(way, (0, 1, 0) if abs(way[:, 1]).max() < 0.8 else (0, 0, 1))
    side /= np.linalg.norm(side, axis=1)[:, None]
    up = np.cross(side, way)
    a = np.arange(sides) * TAU / sides
    rings = line[:, None] + radii[:, None, None] * (np.cos(a)[None, :, None] * side[:, None] + flat * np.sin(a)[None, :, None] * up[:, None])
    places, faces = rings.reshape(-1, 3), grid(len(line), sides, closed=True)
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    uv = np.array([(np.mean(radii) * t, s) for s in long for t in a])
    if ends:
        n = len(places)
        places = np.vstack([places, line[[0, -1]]])
        uv = np.vstack([uv, [(0, 0), (0, long[-1])]])
        last = n - sides
        faces += [(n, i, (i + 1) % sides) for i in range(sides)] + [(n + 1, last + (i + 1) % sides, last + i) for i in range(sides)]
    return Form(places, faces, colour, cover, uv)


def dome(w, h, d, height, colour, rings=8, sides=20, cover=PLAIN, square=2.0):
    """The upper side of a thing on a flat ground. `height(r, a)` from 0 to 1 is its form from the middle, r = 0, to the edge, r = 1."""
    r = np.linspace(0, 1, rings + 1)[1:]
    a = np.arange(sides) * TAU / sides
    rr, aa = np.meshgrid(r, a, indexing="ij")
    c, s = np.cos(aa), np.sin(aa)
    # A higher `square` gives an outline between an ellipse and a rectangle.
    out = (np.abs(c) ** square + np.abs(s) ** square) ** (-1 / square)
    places = np.column_stack([(rr * c * out * w / 2).ravel(), (h * height(rr, aa)).ravel(), (rr * s * out * d / 2).ravel()])
    places = np.vstack([places, [(0, h * float(np.mean(height(np.zeros(sides), a))), 0)]])
    n = len(places) - 1
    faces = [f[::-1] for f in grid(rings, sides, closed=True)] + [(n, (i + 1) % sides, i) for i in range(sides)]
    return Form(places, faces, colour, cover), np.append(rr, 0), np.append(aa, 0)
