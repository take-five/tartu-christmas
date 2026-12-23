# Makes public/horse.bin.gz and public/tex/horse.webp from the model "HORSE [DRAFT HORSE]" by BlueMesh, CC BY 4.0,
# https://sketchfab.com/3d-models/725065392aad4b04b7a172f8cd965497. The file is a copy from the Objaverse dataset.
# Usage: Blender -b --python tools/carriage/build-horse.py -- <model.glb> <output directory>
# It gives the body our own skeleton, fewer triangles and a closed mouth, and adds mane, tail, eyes and harness.
import gzip
import json
import math
import random
import struct
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

source, output = sys.argv[sys.argv.index('--') + 1:]
output = Path(output)
random.seed(4)

# The axes of the model are x to the right, y ahead and z up. In the page they are x to the right, y up and z backwards,
# from the point on the ground between the fore feet. The withers are 1.62 m high.
SCALE, AHEAD, GROUND = 0.883, 0.48, -1.258
# Whole numbers for one metre.
PER_METRE = 2000
TRIANGLES = {'near': 6400, 'far': 1100}

# name: (parent, head, tail). Legs are mirrored to the other side.
BONES = {
    'pelvis': (None, (0, -0.30, 0.38), (0, -1.0, 0.36)),
    'chest': ('pelvis', (0, -0.30, 0.38), (0, 0.42, 0.26)),
    'neck1': ('chest', (0, 0.48, 0.26), (0, 0.76, 0.52)),
    'neck2': ('neck1', (0, 0.76, 0.52), (0, 1.04, 0.92)),
    'head': ('neck2', (0, 1.04, 0.92), (0, 1.44, 0.58)),
    'tail1': ('pelvis', (0, -1.28, 0.36), (0, -1.42, 0.1)),
    'tail2': ('tail1', (0, -1.42, 0.1), (0, -1.45, -0.28)),
    'tail3': ('tail2', (0, -1.45, -0.28), (0, -1.45, -0.66)),
}
SIDES = {
    'ear': ('head', (0.085, 1.07, 1.08), (0.1, 1.15, 1.23)),
    'blade': ('chest', (0.13, 0.44, 0.40), (0.23, 0.66, -0.02)),
    'arm': ('blade', (0.23, 0.66, -0.02), (0.235, 0.43, -0.22)),
    'forearm': ('arm', (0.235, 0.43, -0.22), (0.255, 0.45, -0.68)),
    'cannon': ('forearm', (0.255, 0.45, -0.68), (0.255, 0.42, -1.05)),
    'hoof': ('cannon', (0.255, 0.42, -1.05), (0.255, 0.56, -1.24)),
    'thigh': ('pelvis', (0.17, -0.90, 0.22), (0.24, -0.76, -0.10)),
    'shank': ('thigh', (0.24, -0.76, -0.10), (0.235, -1.27, -0.50)),
    'shin': ('shank', (0.235, -1.27, -0.50), (0.24, -1.33, -1.02)),
    'heel': ('shin', (0.24, -1.33, -1.02), (0.24, -1.20, -1.24)),
}
for name, (parent, head, tail) in SIDES.items():
    for side, k in (('L', -1), ('R', 1)):
        mirrored = [(k * p[0], *p[1:]) for p in (head, tail)]
        BONES[name + side] = (parent + side if parent in SIDES else parent, *mirrored)
# The place where the driver holds the reins. It is behind the horse and moves with the carriage.
HANDS = (0, AHEAD - 2.9 / SCALE, 1.72 / SCALE + GROUND)
NAMES = [*BONES, 'hands']

LEATHER, PAD, BRASS, HAIR, RED = (0.028, 0.02, 0.016), (0.075, 0.036, 0.018), (0.55, 0.36, 0.1), (0.017, 0.013, 0.012), (0.16, 0.012, 0.014)
SKIN, HORN = (1, 1, 1), (0.012, 0.008, 0.006)
# The gloss of a surface: 0 is rough, and 1 is polished metal.
GLOSS = {'skin': 0.32, 'hair': 0.42, 'leather': 0.6, 'brass': 1.0, 'pad': 0.3, 'eye': 0.95}
WHITE_UV = (1012 / 1024, 520 / 1024)


def load_body():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=source)
    old = bpy.data.objects['BASE LOW_0']
    mesh = old.data.copy()
    mesh.transform(old.matrix_world)
    image = next(i for i in bpy.data.images if i.name == 'Image_0')
    pixels = np.array(image.pixels[:], dtype=np.float32).reshape(image.size[1], image.size[0], 4)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    body = bpy.data.objects.new('body', mesh)
    bpy.context.scene.collection.objects.link(body)
    body.vertex_groups.clear()
    mesh.materials.clear()
    while len(mesh.uv_layers) > 1:
        mesh.uv_layers.remove(mesh.uv_layers[-1])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    close_mouth(bm)
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    return body, pixels


def close_mouth(bm):
    """The lower lip hangs open in the model. It turns up around the corner of the mouth."""
    hinge = Vector((0, 1.24, 0.50))
    for v in bm.verts:
        x, y, z = v.co
        # The lower jaw is below the line from the corner of the mouth to the front of the upper lip.
        line = 0.575 + (y - 1.30) * -0.32
        if y < 1.22 or z > line:
            continue
        share = min(1, (y - 1.22) / 0.1) * min(1, (line - z) / 0.012 + 0.3)
        v.co = hinge + Matrix.Rotation(math.radians(14) * share, 3, 'X') @ (v.co - hinge)


def skin(body):
    data = bpy.data.armatures.new('rig')
    rig = bpy.data.objects.new('rig', data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (parent, head, tail) in BONES.items():
        bone = data.edit_bones.new(name)
        bone.head, bone.tail = head, tail
        if parent:
            bone.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    assert len(body.vertex_groups) == len(BONES)


def weights_of(mesh, groups):
    out = np.zeros((len(mesh.vertices), len(NAMES)), dtype=np.float32)
    for v in mesh.vertices:
        for g in v.groups:
            out[v.index, NAMES.index(groups[g.group])] = g.weight
    empty = out.sum(axis=1) < 1e-4
    assert empty.mean() < 0.02, f'{empty.mean():.1%} of the corners follow no bone'
    return out


class Surface:
    """The full body, to put things on it."""

    def __init__(self, body):
        mesh = body.data
        self.points = np.array([v.co for v in mesh.vertices])
        self.normals = np.array([v.normal for v in mesh.vertices])
        self.weights = weights_of(mesh, [g.name for g in body.vertex_groups])
        self.tree = KDTree(len(self.points))
        filled = self.weights.sum(axis=1) > 1e-4
        for i, p in enumerate(self.points):
            if filled[i]:
                self.tree.insert(p, i)
        self.tree.balance()
        bm = bmesh.new()
        bm.from_mesh(mesh)
        self.bm = bm
        self.bvh = BVHTree.FromBMesh(bm)

    def nearest(self, p):
        return self.tree.find(p)[1]

    def follow(self, p):
        found = self.tree.find_n(p, 4)
        shares = np.array([1 / (d + 0.01) for *_, d in found])
        w = sum(self.weights[i] / max(self.weights[i].sum(), 1e-6) * s for (_, i, _), s in zip(found, shares))
        return w / w.sum()

    def top(self, x, y):
        # A ray between two faces can miss both, so it starts a little beside the middle.
        return self.bvh.ray_cast(Vector((x + 0.0013, y, 2)), Vector((0, 0, -1)))[0]

    def slice(self, at, normal, keep=lambda p: True, count=40):
        """Points of a tight closed band around the body in a plane, from its convex outline."""
        copy = self.bm.copy()
        cut = bmesh.ops.bisect_plane(copy, geom=copy.verts[:] + copy.edges[:] + copy.faces[:], plane_co=at, plane_no=normal, dist=1e-6)
        points = [g.co.copy() for g in cut['geom_cut'] if isinstance(g, bmesh.types.BMVert) and keep(g.co)]
        copy.free()
        n = Vector(normal).normalized()
        u = n.cross(Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((0, 1, 0))).normalized()
        w = n.cross(u)
        flat = sorted({(round((p - Vector(at)).dot(u), 5), round((p - Vector(at)).dot(w), 5)) for p in points})
        ring = [Vector(at) + u * a + w * b for a, b in hull(flat)]
        return evenly(ring, count)


def hull(points):
    def half(ps):
        out = []
        for p in ps:
            while len(out) > 1 and (out[-1][0] - out[-2][0]) * (p[1] - out[-2][1]) - (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0]) <= 0:
                out.pop()
            out.append(p)
        return out[:-1]
    return half(points) + half(points[::-1])


def evenly(ring, count, closed=True):
    line = [Vector(p) for p in ring] + ([Vector(ring[0])] if closed else [])
    along = [0]
    for a, b in zip(line, line[1:]):
        along.append(along[-1] + (b - a).length)
    out = []
    for k in range(count + (not closed)):
        s = along[-1] * k / count
        i = max(1, next((i for i, d in enumerate(along) if d >= s), len(along) - 1))
        t = (s - along[i - 1]) / ((along[i] - along[i - 1]) or 1)
        out.append(line[i - 1].lerp(line[i], t))
    return out


class Mesh:
    """Triangles with everything that a corner needs."""

    def __init__(self):
        self.position, self.normal, self.uv, self.colour, self.weights, self.index = [], [], [], [], [], []

    def corner(self, p, n, colour, gloss, w, uv=WHITE_UV):
        self.position.append(tuple(p))
        self.normal.append(tuple(Vector(n).normalized()))
        self.uv.append(uv)
        self.colour.append((*colour, gloss))
        self.weights.append(w)
        return len(self.position) - 1

    def quad(self, a, b, c, d):
        self.index += [a, b, c, a, c, d]

    def grid(self, rows, colour, gloss, follow, closed=False):
        """A surface through rows of (point, normal). The rows run from left to right when seen from outside."""
        ids = [[self.corner(p, n, colour(i, k) if callable(colour) else colour, gloss, follow(p)) for k, (p, n) in enumerate(row)] for i, row in enumerate(rows)]
        for i in range(len(ids) if closed else len(ids) - 1):
            a, b = ids[i], ids[(i + 1) % len(ids)]
            for k in range(len(a) - 1):
                self.quad(a[k], b[k], b[k + 1], a[k + 1])

    def tube(self, line, radius, colour, gloss, follow, sides=6, closed=False):
        n = len(line)
        rows = []
        for i, p in enumerate(line):
            before, after = (line[i - 1], line[(i + 1) % n]) if closed else (line[max(0, i - 1)], line[min(n - 1, i + 1)])
            way = (Vector(after) - Vector(before)).normalized()
            side = way.cross(Vector((0, 0, 1)) if abs(way.z) < 0.9 else Vector((0, 1, 0))).normalized()
            up = side.cross(way)
            r = radius(i / max(1, n - 1)) if callable(radius) else radius
            r = r if isinstance(r, tuple) else (r, r)
            row = []
            for k in range(sides + 1):
                a = 2 * math.pi * k / sides
                d = side * math.cos(a) * r[0] + up * math.sin(a) * r[1]
                row.append((Vector(p) + d, side * math.cos(a) / r[0] + up * math.sin(a) / r[1]))
            rows.append(row)
        self.grid(rows, colour, gloss, follow, closed)

    def ball(self, centre, radius, colour, gloss, follow, rings=5, sides=8):
        w = follow(centre) if callable(follow) else follow
        centre = Vector(centre)
        rows = []
        for i in range(sides + 1):
            a = 2 * math.pi * i / sides
            rows.append([(centre + (d := Vector((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b)))) * radius, d) for b in (math.pi * k / rings for k in range(rings + 1))])
        self.grid(rows, colour, gloss, lambda p: w)

    def strap(self, line, width, thick, colour, gloss, follow, out, closed=False):
        """A flat band along a line. `out(p)` is the direction away from the body."""
        n = len(line)
        rows = []
        for i, p in enumerate(line):
            before, after = (line[i - 1], line[(i + 1) % n]) if closed else (line[max(0, i - 1)], line[min(n - 1, i + 1)])
            way = (Vector(after) - Vector(before)).normalized()
            up = Vector(out(Vector(p)))
            up = (up - way * up.dot(way)).normalized()
            side = up.cross(way)
            half = width / 2
            row = [(-half, 0, -side), (-half, thick, up - side * 0.6), (half, thick, up + side * 0.6), (half, 0, side)]
            rows.append([(Vector(p) + side * a + up * b, m) for a, b, m in row])
        self.grid(rows, colour, gloss, follow, closed)

    def orient(self, start):
        """Every triangle from `start` on faces the way of its normals."""
        for t in range(start, len(self.index), 3):
            a, b, c = self.index[t:t + 3]
            p, q, r = (Vector(self.position[i]) for i in (a, b, c))
            n = sum((Vector(self.normal[i]) for i in (a, b, c)), Vector())
            if (q - p).cross(r - p).dot(n) < 0:
                self.index[t + 1], self.index[t + 2] = c, b


def only(*shares):
    w = np.zeros(len(NAMES))
    for name, share in shares:
        w[NAMES.index(name)] = share
    return w


def under_mane(p, crest):
    """The skin is dark at the roots of the mane, because it shows between the locks."""
    away = min((p - c).length for c in crest)
    k = min(1, max(0, (away - 0.1) / 0.05))
    return tuple(0.07 + (1 - 0.07) * k for _ in range(3))


def add_body(out, body, surface, triangles):
    copy = body.copy()
    copy.data = body.data.copy()
    copy.modifiers.clear()
    bpy.context.scene.collection.objects.link(copy)
    modifier = copy.modifiers.new('fewer', 'DECIMATE')
    modifier.ratio = triangles / sum(len(p.vertices) - 2 for p in copy.data.polygons)
    mesh = copy.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    weights = weights_of(mesh, [g.name for g in body.vertex_groups])
    mesh.calc_loop_triangles()
    uvs = mesh.uv_layers[0].data
    known = {}
    crest = [surface.top(0, 0.36 + 0.03 * k) for k in range(24)]
    for t in mesh.loop_triangles:
        for v, l in zip(t.vertices, t.loops):
            uv = tuple(round(c, 4) for c in uvs[l].uv)
            if (v, uv) not in known:
                p = mesh.vertices[v].co
                w = weights[v] if weights[v].sum() > 1e-4 else surface.follow(p)
                known[v, uv] = out.corner(p, surface.normals[surface.nearest(p)], under_mane(p, crest), GLOSS['skin'], w, uv)
            out.index.append(known[v, uv])


def add_eyes(out):
    for side in (-1, 1):
        out.ball((side * 0.079, 1.217, 0.934), 0.031, HORN, GLOSS['eye'], only(('head', 1)), 6, 10)


def shade(colour, k):
    return tuple(c * k for c in colour)


def lock(out, line, width, facing, follow, tone):
    """A tapered lock of hair along a line, with a rounded cross-section."""
    n = len(line) - 1
    rows = []
    for i, p in enumerate(line):
        t = i / n
        way = (Vector(line[min(n, i + 1)]) - Vector(line[max(0, i - 1)])).normalized()
        up = Vector(facing)
        up = (up - way * up.dot(way)).normalized()
        side = up.cross(way)
        half = width * (0.62 + 0.5 * math.sin(math.pi * min(1, t * 1.25))) * (1 - max(0, t - 0.55) / 0.46) / 2
        rows.append([(Vector(p) - side * half, up - side * 0.9), (Vector(p) + up * half * 0.5, up), (Vector(p) + side * half, up + side * 0.9)])
    out.grid(rows, lambda i, k: shade(HAIR, tone * (0.8 if k != 1 else 1.15)), GLOSS['hair'], follow)


def add_mane(out, surface, count):
    """The mane falls to the right side of the neck, and some locks fall to the left near the withers."""
    crest = []
    for k in range(60):
        y = 0.36 + (1.06 - 0.36) * k / 59
        crest.append(surface.top(0, y))
    # A band on the crest closes the gaps between the roots of the locks.
    band = [p for p in crest[::5]] + [crest[-1]]
    rows = []
    for p in band:
        row = []
        for x in (-0.05, -0.025, 0, 0.03, 0.06, 0.09):
            hit = surface.top(x, p.y)
            z = max(hit.z if hit else -9, p.z - abs(x) * 1.6)
            row.append((Vector((x, p.y, z + 0.01)), Vector((x * 14, 0, 1))))
        rows.append(row)
    out.grid(rows, shade(HAIR, 0.9), GLOSS['hair'], surface.follow)
    for i in range(count):
        t = min(1, max(0, (i + random.uniform(-0.4, 0.4)) / (count - 1)))
        root = crest[round(t * 59)] + Vector((random.uniform(-0.012, 0.018), 0, 0.012))
        side = -1 if i % 9 == 4 else 1
        length = (0.24 + 0.25 * math.sin(math.pi * min(1, 0.25 + t * 0.85))) * random.uniform(0.82, 1.12) * (0.7 if side < 0 else 1)
        layer = 0.008 + (i % 3) * 0.009
        lean = random.uniform(-0.12, 0.04)
        line = [root]
        steps = 6
        for s in range(1, steps + 1):
            d = length * s / steps
            aim = root + Vector((side * min(0.09, d * 0.7), lean * d, -d * 0.97))
            hit = surface.bvh.ray_cast(Vector((side * 1, aim.y, aim.z)), Vector((-side, 0, 0)))[0]
            x = (hit.x if hit else 0) + side * (layer + 0.012 * s / steps)
            line.append(Vector((x if s > 1 else (x + root.x) / 2 + side * 0.012, aim.y, aim.z)))
        lock(out, line, random.uniform(0.07, 0.1), (side, -0.1, 0.35), surface.follow, random.uniform(0.7, 1.5))
    # The forelock falls between the ears over the forehead.
    for i in range(9):
        x = (i - 4) * 0.014
        line = []
        for s in range(6):
            y = 1.045 + 0.036 * s
            hit = surface.top(x * (1 + s * 0.08), y)
            line.append(hit + Vector((0, 0, 0.012 + (i % 2) * 0.006)))
        lock(out, line, 0.05, (0, 0.5, 1), lambda p: only(('head', 1)), random.uniform(0.7, 1.4))


def add_tail(out, count):
    dock = [Vector(p) for p in ((0, -1.27, 0.365), (0, -1.355, 0.30), (0, -1.405, 0.13), (0, -1.43, -0.1), (0, -1.45, -0.34), (0, -1.45, -0.58), (0, -1.44, -0.8))]
    spread = [0.028, 0.045, 0.06, 0.08, 0.092, 0.085, 0.05]
    joints = [('pelvis', 0.36), ('tail1', 0.2), ('tail2', -0.09), ('tail3', -0.47)]

    def follow(p):
        for (a, za), (b, zb) in zip(joints, joints[1:]):
            if p.z > zb:
                t = min(1, max(0, (za - p.z) / (za - zb)))
                return only((a, 1 - t), (b, t))
        return only(('tail3', 1))
    # A core below the locks, so that nobody looks through the tail.
    out.tube(dock, lambda t: (0.02 + 0.045 * math.sin(math.pi * min(1, t * 0.8 + 0.12)), 0.018 + 0.03 * math.sin(math.pi * min(1, t * 0.8 + 0.12))), shade(HAIR, 0.7), GLOSS['hair'], follow, 8)
    for i in range(count):
        a = 2 * math.pi * (i * 0.618 % 1)
        k = random.uniform(0.75, 1.1)
        reach = random.uniform(0.86, 1.06)
        line = []
        for s, (p, r) in enumerate(zip(dock, spread)):
            q = p + Vector((math.cos(a) * r * k, math.sin(a) * r * 0.62 * k, 0))
            q.z = dock[0].z + (q.z - dock[0].z) * reach
            line.append(q)
        lock(out, line, random.uniform(0.05, 0.075), (math.cos(a), math.sin(a) * 0.8 - 0.05, 0.1), follow, random.uniform(0.7, 1.5))


def add_harness(out, surface, rich):
    around = lambda centre: (lambda p: Vector((p.x, p.y - centre[1], p.z - centre[2])))
    sides = 34 if rich else 14
    band = 5 if rich else 4

    # The collar lies in front of the shoulders. The hames are metal bars on it, with a ball on each end.
    at, tilt = Vector((0, 0.625, 0.2)), Vector((0, 0.94, 0.36))
    ring = surface.slice(at, tilt, count=sides)
    middle = sum(ring, Vector()) / len(ring)
    # Below, the collar is wider than the neck, because it lies on the breast.
    ring = [middle + (p - middle) * 1.06 for p in ring]
    chest = lambda p: only(('chest', 0.8), ('neck1', 0.2))
    out.tube(ring, (0.052, 0.062), PAD, GLOSS['pad'], chest, 8 if rich else 5, closed=True)
    if rich:
        hames = [middle + (p - middle) * (1 + 0.05 / (p - middle).length) - tilt.normalized() * 0.03 for p in ring]
        out.tube(hames, 0.017, BRASS, GLOSS['brass'], chest, 5, closed=True)
        top = max(ring, key=lambda p: p.z)
        for side in (-1, 1):
            horn = top + Vector((side * 0.05, -0.03, 0.05))
            out.tube([horn - Vector((0, 0, 0.05)), horn + Vector((side * 0.015, 0, 0.06))], 0.012, BRASS, GLOSS['brass'], chest, 5)
            out.ball(horn + Vector((side * 0.017, 0, 0.075)), 0.022, BRASS, GLOSS['brass'], chest)
        # Five round bells hang on the breast.
        low = sorted(ring, key=lambda p: p.z)[0]
        for i in range(-2, 3):
            p = min(ring, key=lambda q: abs(q.x - i * 0.085) + (9 if q.z > middle.z else 0))
            out.ball(Vector((i * 0.085, p.y + 0.062, p.z + 0.0)), 0.03, BRASS, GLOSS['brass'], chest, 6, 9)

    # Saddle, girth, back strap and the band around the haunches.
    girth = surface.slice((0, 0.2, 0), (0, 1, 0.05), lambda p: p.z > -0.32, sides)
    out.strap([p + Vector((0, 0, 0)) for p in girth], 0.06, 0.012, LEATHER, GLOSS['leather'], surface.follow, around((0, 0.2, 0.1)), closed=True)
    # The slice comes back in an order that starts at any place.
    above = sorted((p for p in girth if p.z > 0.38), key=lambda p: p.x)
    out.strap(above, 0.15, 0.03, PAD, GLOSS['leather'], surface.follow, around((0, 0.2, 0.0)))
    out.strap(above, 0.05, 0.042, LEATHER, GLOSS['leather'], surface.follow, around((0, 0.2, 0.0)))

    def ridge(y0, y1, count):
        return [surface.top(0, y0 + (y1 - y0) * k / count) for k in range(count + 1)]
    out.strap(ridge(0.2, -1.22, 16 if rich else 6), 0.035, 0.01, LEATHER, GLOSS['leather'], surface.follow, lambda p: Vector((0, 0, 1)))

    # Only the outline behind the flanks belongs to the band. The hull of the plane also crosses the belly.
    level = surface.slice((0, -0.8, 0.02), (0, 0.10, 1), lambda p: p.y < -0.42, sides * 2)
    behind = [p for p in level if p.y < -0.44]
    start = max(range(len(level)), key=lambda i: level[i].y if level[i].x < 0 else -9)
    ordered = [level[(start + i) % len(level)] for i in range(len(level))]
    if ordered[1].x > 0:
        ordered = [ordered[0]] + ordered[1:][::-1]
    behind = [p for p in ordered if p.y < -0.45]
    out.strap(behind[::1 if rich else 2], 0.055, 0.012, LEATHER, GLOSS['leather'], surface.follow, around((0, -0.8, 0.02)))
    for y in (-0.86,):
        over = surface.slice((0, y, 0.2), (0, 1, 0), lambda p: p.z > -0.02, sides)
        over = sorted((p for p in over if p.z > 0.03), key=lambda p: math.atan2(p.x, p.z - 0.1))
        out.strap(over[::1 if rich else 2], 0.03, 0.011, LEATHER, GLOSS['leather'], surface.follow, around((0, y, 0.0)))
    # The holding straps go from the band to the shafts.
    for side in (-1, 1):
        flank = min(behind, key=lambda p: -p.y if p.x * side > 0 else 9)
        tug = Vector((side * 0.41, -0.05, -0.1))
        out.strap(evenly([flank, tug], 3, False), 0.035, 0.01, LEATHER, GLOSS['leather'], lambda p: only(('pelvis', 0.5), ('chest', 0.5)), lambda p, s=side: Vector((s, 0, 0)))
        trace = min(ring, key=lambda p, s=side: (p - Vector((s * 0.4, 0.6, 0.0))).length)
        out.strap(evenly([trace + Vector((side * 0.05, -0.03, 0)), Vector((side * 0.41, 0.18, -0.09)), tug], 4, False), 0.05, 0.012, LEATHER, GLOSS['leather'], lambda p: only(('chest', 1)), lambda p, s=side: Vector((s, 0, 0)))
        out.strap(evenly([Vector((side * 0.375, 0.2, 0.16)), Vector((side * 0.41, 0.2, -0.13))], 2, False), 0.045, 0.012, LEATHER, GLOSS['leather'], lambda p: only(('chest', 1)), lambda p, s=side: Vector((s, 0, 0)))
    add_bridle(out, surface, rich)


def add_bridle(out, surface, rich):
    head = lambda p: only(('head', 1))
    count = 20 if rich else 8
    way = (Vector((0, 1.44, 0.62)) - Vector((0, 1.10, 0.98))).normalized()
    centre = lambda t: Vector((0, 1.10, 0.95)).lerp(Vector((0, 1.42, 0.62)), t)
    away = lambda c: (lambda p: (p - c) - way * (p - c).dot(way))
    nose = surface.slice(centre(0.66), way, lambda p: p.z > 0.5, count)
    out.strap(nose, 0.026, 0.008, LEATHER, GLOSS['leather'], head, away(centre(0.66)), closed=True)
    brow = [p for p in surface.slice(centre(0.12), way, lambda p: p.y > 1.0 and p.z > 0.7, count * 2) if (p - centre(0.12)).z > 0.0]
    brow.sort(key=lambda p: p.x)
    out.strap(brow, 0.024, 0.009, RED, GLOSS['leather'], head, away(centre(0.12)))
    for side in (-1, 1):
        # The cheek piece goes from behind the ear to the bit.
        line = []
        for y, z in ((1.06, 1.05), (1.075, 0.93), (1.13, 0.85), (1.22, 0.76), (1.30, 0.665), (1.345, 0.59)):
            hit = surface.bvh.ray_cast(Vector((side, y, z)), Vector((-side, 0, 0)))[0]
            line.append(hit if hit and abs(hit.x) < 0.2 else Vector((side * 0.07, y, z)))
        out.strap(line, 0.024, 0.008, LEATHER, GLOSS['leather'], head, lambda p, s=side: Vector((s, 0, 0)))
        bit = line[-1] + Vector((side * 0.012, 0, 0))
        if rich:
            circle = [bit + Vector((0, math.cos(a) * 0.036, math.sin(a) * 0.036)) for a in (2 * math.pi * k / 10 for k in range(10))]
            out.tube(circle, 0.005, BRASS, GLOSS['brass'], head, 4, closed=True)
            out.ball(line[1] + Vector((side * 0.012, 0, 0)), 0.018, BRASS, GLOSS['brass'], head, 4, 7)
            # The blinker is a stiff plate beside the eye.
            c = Vector((side * 0.118, 1.165, 0.925))
            plate = [c + Vector((side * (0.035 * u), u * 0.055, v * 0.055 - u * 0.012)) for u, v in ((-1, -0.8), (1, -1), (1, 1), (-1, 0.9))]
            for flip in (1, -1):
                ids = [out.corner(p + Vector((side * flip * 0.003, 0, 0)), Vector((side * flip, -0.5 * flip, 0)), LEATHER, GLOSS['leather'], head(p)) for p in plate]
                out.quad(*ids)
        # The reins go through a ring on the saddle to the hands of the driver.
        ringed = Vector((side * 0.13, 0.2, 0.62))
        first = evenly([bit, Vector((side * 0.24, 0.85, 0.52)), Vector((side * 0.27, 0.62, 0.45)), ringed], 7 if rich else 3, False)
        last = first[-1]
        reach = (last - bit).length
        out.strap(first, 0.02, 0.005, LEATHER, GLOSS['leather'], lambda p, a=bit, r=reach: only(('head', max(0, 1 - (p - a).length / r)), ('chest', min(1, (p - a).length / r))), lambda p, s=side: Vector((s, 0, 0.6)))
        end = Vector((side * 0.05, *HANDS[1:]))
        far = [ringed.lerp(end, t) - Vector((0, 0, 0.13 * math.sin(math.pi * t))) for t in (k / (14 if rich else 5) for k in range((14 if rich else 5) + 1))]
        for p in far:
            # The reins lie on the back where they would go through it.
            hit = surface.top(p.x, p.y)
            if hit and p.y > -1.25:
                p.z = max(p.z, hit.z + 0.03)
        long = ringed.y - end.y
        out.strap(far, 0.02, 0.005, LEATHER, GLOSS['leather'], lambda p, a=ringed, r=long: only(('chest', max(0, 1 - (a.y - p.y) / r)), ('hands', min(1, (a.y - p.y) / r))), lambda p, s=side: Vector((s * 0.3, 0, 1)))


def turned(v):
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], axis=1)


def packed(mesh):
    """The arrays of one level, with whole numbers in place of fractions."""
    p = np.array(mesh.position)
    p = turned((p - [0, AHEAD, GROUND]) * SCALE)
    n = turned(np.array(mesh.normal))
    uv = np.array(mesh.uv)
    uv[:, 1] = 1 - uv[:, 1]
    colour = np.array(mesh.colour) ** [1 / 2.2, 1 / 2.2, 1 / 2.2, 1]
    w = np.array(mesh.weights)
    joints = np.argsort(-w, axis=1)[:, :4]
    share = np.take_along_axis(w, joints, axis=1)
    share = np.round(share / share.sum(axis=1, keepdims=True) * 255)
    share[:, 0] += 255 - share.sum(axis=1)
    joints[share == 0] = 0
    # Fewer levels and differences between neighbours make the file smaller. The page adds them up again.
    index = np.array(mesh.index)
    columns = [*np.round(p * PER_METRE).T, *np.round(uv.clip(0, 1) * 2047).T, index]
    small = [*(np.round(n * 31) * 4).T, *np.round(colour.clip(0, 1) * 255).T, *joints.T, *(np.round(share[:, 1:] / 8) * 8).T]
    data = b''
    for c in columns:
        steps = np.diff(c.astype(np.int64), prepend=0).astype('<i2').astype('<u2')
        data += (steps & 255).astype('u1').tobytes() + (steps >> 8).astype('u1').tobytes()
    for c in small:
        data += (np.diff(c.astype(np.int64), prepend=0) & 255).astype('u1').tobytes()
    return {'corners': len(p), 'indices': len(mesh.index)}, data


def save_texture(pixels):
    size = 512
    small = pixels.reshape(size, pixels.shape[0] // size, size, pixels.shape[1] // size, 4).mean(axis=(1, 3))
    # Harness and hair bring their own colours, and read a white place of the texture.
    x, y = round(WHITE_UV[0] * size), round(WHITE_UV[1] * size)
    small[y - 7:y + 7, x - 7:x + 6] = 1
    small[..., 3] = 1
    image = bpy.data.images.new('coat', size, size)
    image.pixels = small.ravel()
    bpy.context.scene.render.image_settings.file_format = 'WEBP'
    bpy.context.scene.render.image_settings.quality = 72
    bpy.context.scene.view_settings.view_transform = 'Standard'
    (output / 'tex').mkdir(exist_ok=True, parents=True)
    image.save_render(str(output / 'tex' / 'horse.webp'))


def main():
    body, pixels = load_body()
    skin(body)
    surface = Surface(body)
    levels = {}
    for name, triangles in TRIANGLES.items():
        rich = name == 'near'
        out = Mesh()
        add_body(out, body, surface, triangles)
        own = len(out.index)
        add_mane(out, surface, 46 if rich else 14)
        add_tail(out, 34 if rich else 8)
        if rich:
            add_eyes(out)
        add_harness(out, surface, rich)
        out.orient(own)
        levels[name] = packed(out)
        print(f'{name}: {len(out.index) // 3} triangles, {len(out.position)} corners')
    place = lambda p: [round(float(v), 4) for v in turned((np.array([p]) - [0, AHEAD, GROUND]) * SCALE)[0]]
    bones = [{'name': n, 'parent': p, 'at': place(h), 'end': place(t)} for n, (p, h, t) in BONES.items()] + [{'name': 'hands', 'parent': None, 'at': place(HANDS), 'end': place(HANDS)}]
    head = json.dumps({'perMetre': PER_METRE, 'bones': bones, 'levels': [{'name': n, **info} for n, (info, _) in levels.items()]}, separators=(',', ':')).encode()
    data = gzip.compress(struct.pack('<I', len(head)) + head + b''.join(d for _, d in levels.values()), 9, mtime=0)
    (output / 'horse.bin.gz').write_bytes(data)
    save_texture(pixels)
    print(f'{len(data)} bytes')


main()
