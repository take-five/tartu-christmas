# Makes public/dog.bin.gz, public/tex/dog.webp and src/dog/skeleton.js from the model "Rora - Dobermann" by Tessa Cowan 3D,
# CC BY 4.0, https://sketchfab.com/3d-models/9c066ff5286e4daea0d40e5a3f1141ec. The file is a copy from the Objaverse dataset.
# Usage: Blender -b --python tools/dog/build_dog.py -- <model.glb> <root of the repository>
# The body becomes an Estonian Hound: shorter and thicker legs, longer ears, a coat of three colours, an own skeleton and fewer triangles.
# The breed was compared with 19 photos on Wikimedia Commons, for example "Estonian Hound 2.JPG" and "Eestinak4.jpg".
import gzip
import json
import math
import struct
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

# The axes of the model are x to the left, y backwards and z up. In the page they are x to the right, y up and z backwards,
# from the point on the ground between the fore feet. The withers are 0.5 m high, as those of a male dog of this breed.
GROUND, FORE, SCALE = 23.3, -90, 0.5 / 108.4
PER_METRE = 8000
TRIANGLES = {'near': 5200, 'far': 700}
# The legs below this height become shorter by this share.
ELBOW, SHORTER = 90, 0.12

# name: (parent, head, tail) in the model before its change. Legs are mirrored to the other side.
BONES = {
    'pelvis': (None, (0, -30, 122), (0, 20, 119)),
    'chest': ('pelvis', (0, -30, 122), (0, -78, 116)),
    'neck1': ('chest', (0, -84, 122), (0, -97, 140)),
    'neck2': ('neck1', (0, -97, 140), (0, -106, 158)),
    'head': ('neck2', (0, -106, 158), (0, -142, 153)),
    'tail1': ('pelvis', (0, 20, 130), (0, 37, 126.5)),
    'tail2': ('tail1', (0, 37, 126.5), (0, 56, 122.5)),
    'tail3': ('tail2', (0, 56, 122.5), (0, 77, 137)),
}
SIDES = {
    'ear': ('head', (8, -110, 169), (13, -111, 150)),
    'blade': ('chest', (9, -70, 130), (14, -98, 105)),
    'arm': ('blade', (14, -98, 105), (16.7, -80, 89)),
    'forearm': ('arm', (16.7, -80, 89), (16.7, -86, 52)),
    'cannon': ('forearm', (16.7, -86, 52), (16.7, -86, 33)),
    'hoof': ('cannon', (16.7, -86, 33), (16.7, -99, 25)),
    'thigh': ('pelvis', (10, 5, 117), (15, -4, 88)),
    'shank': ('thigh', (15, -4, 88), (16.5, 20, 55)),
    'shin': ('shank', (16.5, 20, 55), (16.7, 17, 33)),
    'heel': ('shin', (16.7, 17, 33), (16.7, 5, 25)),
}
# The dog looks along -y, so its left side has the larger x.
for name, (parent, head, tail) in SIDES.items():
    for side, k in (('L', 1), ('R', -1)):
        mirrored = [(k * p[0], *p[1:]) for p in (head, tail)]
        BONES[name + side] = (parent + side if parent in SIDES else parent, *mirrored)
NAMES = list(BONES)
# The middle of a hind leg at a height.
HIND = ((24, 10), (31, 13), (38, 18), (45, 20), (52, 20.5), (59, 17.5), (66, 10), (73, 8), (90, 4))
EYES = ((6.3, -122.7, 164.5), 2.75)
SPOT = 0.995


def soft(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def shaped(points):
    """Moves points of the model to the form of the hound."""
    p = np.array(points, dtype=float).reshape(-1, 3)
    x, y, z = p.T.copy()
    side = np.abs(x)
    is_leg = side > 8.5
    middle = np.where(y > -40, np.interp(z, *zip(*HIND)), -86)
    thick = 0.24 * soft(92, 66, z) * soft(30, 36, z) + 0.1 * soft(33, 28, z)
    x = np.where(is_leg, np.sign(x) * (16.7 + (side - 16.7) * (1 + thick)), x)
    y = np.where(is_leg & (z < 92), middle + (y - middle) * (1 + thick), y)
    ear = soft(8.6, 10.4, side) * soft(-124, -119, y) * soft(-95, -99, y) * soft(171, 166, z) * soft(140, 146, z)
    z = z - ear * (168 - z) * 0.42
    y = np.where(ear > 0, -110 + (y + 110) * (1 + 0.2 * ear), y)
    # The muzzle of a hound is shorter than that of a Dobermann.
    y = np.where(y < -122, -122 + (y + 122) * 0.93, y)
    z = np.where(z < ELBOW, GROUND + (z - GROUND) * (1 - SHORTER), z - (ELBOW - GROUND) * SHORTER)
    return np.stack([x, y, z], axis=1)


def turned(p):
    p = np.asarray(p, dtype=float).reshape(-1, 3)
    return np.stack([-p[:, 0], p[:, 2], p[:, 1]], axis=1)


def in_page(p):
    return turned(np.asarray(p, dtype=float).reshape(-1, 3) - [0, FORE, GROUND]) * SCALE


def load(source):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=source)
    old = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.startswith('pCylinder4'))
    mesh = old.data.copy()
    mesh.transform(old.matrix_world)
    image = next(i for i in bpy.data.images if i.name == 'Image_0')
    pixels = np.array(image.pixels[:], dtype=np.float32).reshape(image.size[1], image.size[0], 4)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-3)
    bm.to_mesh(mesh)
    bm.free()
    points = np.array([v.co for v in mesh.vertices])
    mesh.vertices.foreach_set('co', shaped(points).ravel())
    mesh.materials.clear()
    mesh.update()
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    body = bpy.data.objects.new('body', mesh)
    bpy.context.scene.collection.objects.link(body)
    body.vertex_groups.clear()
    return body, pixels


def skin(body):
    data = bpy.data.armatures.new('rig')
    rig = bpy.data.objects.new('rig', data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (parent, head, tail) in BONES.items():
        bone = data.edit_bones.new(name)
        bone.head, bone.tail = shaped([head, tail])
        if parent:
            bone.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    assert len(body.vertex_groups) == len(BONES)


def weights_of(mesh, names):
    out = np.zeros((len(mesh.vertices), len(NAMES)))
    for v in mesh.vertices:
        for g in v.groups:
            # The last group of a copy is not a bone.
            if g.group < len(names):
                out[v.index, NAMES.index(names[g.group])] = g.weight
    return out


class Surface:
    """The full body, for the shade and for corners that lost their bones."""

    def __init__(self, body):
        mesh = body.data
        self.points = np.array([v.co for v in mesh.vertices])
        self.normals = np.array([v.normal for v in mesh.vertices])
        self.weights = weights_of(mesh, [g.name for g in body.vertex_groups])
        filled = self.weights.sum(axis=1) > 1e-4
        assert filled.mean() > 0.95, f'{1 - filled.mean():.1%} of the corners follow no bone'
        self.tree = KDTree(len(self.points))
        for i in np.flatnonzero(filled):
            self.tree.insert(self.points[i], i)
        self.tree.balance()
        bm = bmesh.new()
        bm.from_mesh(mesh)
        self.bm, self.bvh = bm, BVHTree.FromBMesh(bm)
        self.shade = self.hollows()

    def nearest(self, p):
        return self.tree.find(p)[1]

    def hollows(self):
        """How open each corner lies, from 0 to 1. The ground below also gives some light."""
        ways = []
        for i in range(40):
            z, a = 1 - (2 * i + 1) / 40, i * 2.39996
            r = math.sqrt(1 - z * z)
            ways.append(Vector((r * math.cos(a), r * math.sin(a), z)))
        out = np.ones(len(self.points))
        for i, (p, n) in enumerate(zip(self.points, self.normals)):
            n = Vector(n)
            at = Vector(p) + n * 0.6
            seen = total = 0
            for w in ways:
                k = w.dot(n)
                if k <= 0.05:
                    continue
                total += k
                if self.bvh.ray_cast(at, w, 45)[0] is None:
                    seen += k * (1 if w.z > 0 else 0.45)
            out[i] = seen / total
        return out


def noise(p, seed=0):
    """Smooth random numbers from 0 to 1 at points of any size."""
    q = np.asarray(p) + seed * 17.31
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)
    total = 0
    for c in np.ndindex(2, 2, 2):
        h = (i[:, 0] + c[0]) * 374761393 + (i[:, 1] + c[1]) * 668265263 + (i[:, 2] + c[2]) * 2147483647
        h = (h ^ (h >> 13)) * 1274126177
        value = ((h ^ (h >> 16)) & 0xffff) / 0xffff
        total = total + value * np.prod([f[:, k] if c[k] else 1 - f[:, k] for k in range(3)], axis=0)
    return total


def rgb(text):
    return np.array([int(text[i:i + 2], 16) / 255 for i in (0, 2, 4)])


BLACK, TAN, WHITE, HORN, NOSE = rgb('1d1a1a'), rgb('9c5a2a'), rgb('e6ddcf'), rgb('3a302a'), rgb('141213')


def mix(a, b, t):
    return a + (b - a) * t[:, None]


def coat(p):
    """The colours of an Estonian Hound at points of the page, in metres: a black saddle, tan sides and head, and white below."""
    x, y, z = p.T
    ahead, side = -z, np.abs(x)
    wave = (noise(p * 14, 1) - 0.5) * 0.05 + (noise(p * 45, 2) - 0.5) * 0.02
    w = wave + (noise(p * [600, 600, 160], 3) - 0.5) * 0.012
    colour = np.repeat(TAN[None], len(p), axis=0) * (0.88 + 0.3 * noise(p * 22, 4))[:, None]
    # The saddle goes from the neck to the root of the tail, and ends in a soft line on the sides.
    shoulder = 0.055 * soft(0.45, 0.37, y)
    saddle = soft(0.335, 0.375, y + w * 1.4) * soft(0.02, -0.015, ahead + w + shoulder) * soft(-0.6, -0.5, ahead + w)
    colour = mix(colour, BLACK, saddle)
    tail = soft(-0.505, -0.53, ahead) * soft(-0.8, -0.7, ahead)
    colour = mix(colour, BLACK, tail * soft(0.44, 0.46, y + w + soft(-0.6, -0.7, ahead) * 0.2))
    # White: the belly, the chest, the neck, the lower legs and the tip of the tail.
    belly = soft(0.315, 0.285, y + w) * soft(-0.44, -0.36, ahead)
    neck = soft(0.03, 0.055, ahead + w * 0.8 + 0.05 * soft(0.42, 0.5, y)) * soft(0.655, 0.625, y + w * 0.6 + np.clip(0.1 - ahead, 0, 1) * 0.2)
    legs = np.where(ahead > -0.25, soft(0.265, 0.235, y + w), soft(0.25, 0.2, y + w - soft(-0.42, -0.36, ahead) * 0.05))
    tip = soft(-0.665, -0.69, ahead + w * 0.4)
    breast = soft(0.05, 0.065, ahead + w * 0.6) * soft(0.6, 0.5, y)
    white = np.maximum.reduce([belly, neck, legs, tip, breast])
    is_head = soft(0.075, 0.1, ahead + (y - 0.6) * 0.5) * soft(0.545, 0.565, y + w * 0.4)
    ear = soft(0.043, 0.049, side) * soft(0.0, 0.015, ahead - 0.06 * soft(0.54, 0.5, y)) * soft(0.165, 0.15, ahead) * soft(0.47, 0.49, y)
    colour = mix(colour, WHITE * 0.98, white * (1 - np.maximum(is_head, ear)))
    # The head: a white muzzle and a white line between the eyes.
    muzzle = soft(0.19, 0.205, ahead + w * 0.4 - soft(0.02, 0.035, side) * 0.012)
    line = soft(0.0085, 0.005, side + np.abs(w) * 0.15) * soft(0.1, 0.13, ahead) * soft(0.6, 0.62, y)
    throat = soft(0.578, 0.566, y + w * 0.3) * soft(0.1, 0.13, ahead)
    colour = mix(colour, WHITE, np.maximum.reduce([muzzle, line, throat]) * (1 - ear))
    around_eye = soft(0.02, 0.012, np.hypot(np.hypot(side - 0.031, y - 0.612), ahead - 0.158))
    dark = ear * 0.35 * noise(p * 30, 6) + around_eye * 0.4
    colour = mix(colour, BLACK, np.clip(dark, 0, 1) * (1 - line))
    # The hair lies along the body, and down on the legs.
    along = np.where((y < 0.27)[:, None], p * [900, 130, 900], p * [900, 900, 130])
    strands = noise(along, 7) * 0.6 + noise(along * 0.45, 8) * 0.4
    return np.clip(colour * (0.76 + 0.48 * strands)[:, None], 0, 1)


def places(mesh, size):
    """The place on the body of each texel, in the coordinates of the page."""
    mesh.calc_loop_triangles()
    uv = np.array([l.uv for l in mesh.uv_layers[0].data])
    points = in_page([v.co for v in mesh.vertices])
    where = np.full((size, size, 3), np.nan)
    for t in mesh.loop_triangles:
        a, b, c = uv[list(t.loops)] * size - 0.5
        p = points[list(t.vertices)]
        x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1, 0)
        x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1, size - 1)
        area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(area) < 1e-9 or x1 < x0 or y1 < y0:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        s = ((gx - a[0]) * (c[1] - a[1]) - (gy - a[1]) * (c[0] - a[0])) / area
        r = ((b[0] - a[0]) * (gy - a[1]) - (b[1] - a[1]) * (gx - a[0])) / area
        # Texels beside the edge of a part also get a colour, because the picture is filtered.
        near = 1.5 / math.sqrt(abs(area))
        hit = (s > -near) & (r > -near) & (s + r < 1 + near)
        inside = (s >= 0) & (r >= 0) & (s + r <= 1)
        spot = where[gy, gx]
        hit &= inside | np.isnan(spot[..., 0])
        spot[hit] = (p[0] + s[..., None] * (p[1] - p[0]) + r[..., None] * (p[2] - p[0]))[hit]
        where[gy, gx] = spot
    return where


def paint(body, pixels):
    size = pixels.shape[0]
    where = places(body.data, size)
    out = np.zeros((size, size, 4), dtype=np.float32)
    out[..., 3] = 1
    out[..., :3] = TAN
    filled = ~np.isnan(where[..., 0])
    p = where[filled]
    ahead, y = -p[:, 2], p[:, 1]
    colour = coat(p)
    old = pixels[filled][:, :3]
    # Claws and pads are blue in the model, and the mouth is pink.
    colour = mix(colour, HORN, soft(0.0, 0.05, old[:, 2] - old[:, 0]) * (y < 0.09))
    colour = mix(colour, NOSE, soft(0.236, 0.241, ahead) * soft(0.566, 0.572, y))
    mouth = soft(0.12, 0.2, old[:, 0] - old[:, 1]) * soft(0.32, 0.4, old[:, 2]) * (ahead > 0.1)
    out[filled, :3] = mix(colour, rgb('200e0e'), mouth)
    return out


class Mesh:
    """Triangles with everything that a corner needs."""

    def __init__(self):
        self.position, self.normal, self.uv, self.colour, self.weights, self.index = [], [], [], [], [], []

    def corner(self, p, n, colour, gloss, w, uv=(SPOT, SPOT)):
        self.position.append(tuple(p))
        self.normal.append(tuple(Vector(n).normalized()))
        self.uv.append(uv)
        self.colour.append((*colour, gloss))
        self.weights.append(w)
        return len(self.position) - 1

    def grid(self, rows, colour, gloss, w):
        ids = [[self.corner(p, n, colour, gloss, w) for p, n in row] for row in rows]
        for a, b in zip(ids, ids[1:]):
            for k in range(len(a) - 1):
                self.index += [a[k], b[k], b[k + 1], a[k], b[k + 1], a[k + 1]]


def only(*shares):
    w = np.zeros(len(NAMES))
    for name, share in shares:
        w[NAMES.index(name)] = share
    return w


def add_body(out, body, surface, triangles):
    names = [g.name for g in body.vertex_groups]
    copy = body.copy()
    copy.data = body.data.copy()
    copy.modifiers.clear()
    bpy.context.scene.collection.objects.link(copy)
    # The face keeps more corners than the trunk.
    detail = copy.vertex_groups.new(name='detail')
    for i, p in enumerate(in_page(surface.points)):
        detail.add([i], 0.25 if p[1] > 0.5 and -p[2] > 0.08 else 1.0, 'REPLACE')
    modifier = copy.modifiers.new('fewer', 'DECIMATE')
    modifier.vertex_group, modifier.vertex_group_factor = 'detail', 0.6
    modifier.ratio = triangles / sum(len(p.vertices) - 2 for p in copy.data.polygons)
    mesh = copy.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    weights = weights_of(mesh, names)
    mesh.calc_loop_triangles()
    uvs = mesh.uv_layers[0].data
    known = {}
    for t in mesh.loop_triangles:
        for v, l in zip(t.vertices, t.loops):
            uv = tuple(round(c, 4) for c in uvs[l].uv)
            if (v, uv) not in known:
                p = mesh.vertices[v].co
                near = surface.nearest(p)
                w = weights[v] if weights[v].sum() > 1e-4 else surface.weights[near]
                known[v, uv] = out.corner(p, surface.normals[near], [0.35 + 0.65 * surface.shade[near] ** 0.8] * 3, 0.3, w, uv)
            out.index.append(known[v, uv])
    bpy.data.objects.remove(copy)


def ball(centre, radius, axes, reach, rings, sides):
    """Rows of (point, normal) of a ball. `axes` are two directions across and the pole, and `reach` is the last angle from the pole."""
    u, v, pole = axes
    rows = []
    for i in range(sides + 1):
        a = 2 * math.pi * i / sides
        ways = [(u * math.cos(a) + v * math.sin(a)) * math.sin(b) + pole * math.cos(b) for b in (reach * j / rings for j in range(rings + 1))]
        rows.append([(centre + d * radius, d) for d in ways])
    return rows


def add_eyes(out, rings, sides):
    (x, y, z), radius = EYES
    axes = Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, -1, 0))
    for k in (-1, 1):
        centre = Vector(shaped([(k * x, y, z)])[0])
        out.grid(ball(centre, radius, axes, math.pi * 0.6, rings, sides), (0.055, 0.03, 0.018), 0.97, only(('head', 1)))


def add_collar(out, surface, sides):
    """A red collar with a small lamp, as many dogs wear in the dark months."""
    at, way = Vector((0, -97, 131.5)), Vector((0, -0.55, 0.83)).normalized()
    right = Vector((1, 0, 0))
    up = way.cross(right)
    ring = []
    for i in range(sides + 1):
        a = 2 * math.pi * i / sides
        d = right * math.cos(a) + up * math.sin(a)
        hit = surface.bvh.ray_cast(at + d * 40, -d, 60)[0]
        ring.append((hit if hit else at + d * 12, d))
    follow = only(('neck1', 0.8), ('chest', 0.2))
    high, thick = 2.4, 0.9
    band = ((-high, -0.6, -1, 0), (-high, thick, -0.5, 1), (high, thick, 0.5, 1), (high, -0.6, 1, 0))
    out.grid([[(p + way * a + d * b, way * m + d * n) for a, b, m, n in band] for p, d in ring], (0.36, 0.02, 0.02), 0.45, follow)
    low, d = max(ring, key=lambda e: -e[0].y - e[0].z * 0.3)
    axes = right, Vector((0, 1, 0)), Vector((0, 0, 1))
    out.grid(ball(low + d * 2.2 - way, 1.7, axes, math.pi, 5, 8), (1, 1, 1), 0, follow)


def orient(mesh, start):
    """Every triangle from `start` on faces the way of its normals."""
    for t in range(start, len(mesh.index), 3):
        a, b, c = mesh.index[t:t + 3]
        p, q, r = (Vector(mesh.position[i]) for i in (a, b, c))
        n = sum((Vector(mesh.normal[i]) for i in (a, b, c)), Vector())
        if (q - p).cross(r - p).dot(n) < 0:
            mesh.index[t + 1], mesh.index[t + 2] = c, b


def packed(mesh):
    """The arrays of one level, with whole numbers in place of fractions. src/fourLegs/model.js reads them."""
    p, n, uv = in_page(mesh.position), turned(mesh.normal), np.array(mesh.uv)
    uv[:, 1] = 1 - uv[:, 1]
    w = np.array(mesh.weights)
    joints = np.argsort(-w, axis=1)[:, :4]
    share = np.take_along_axis(w, joints, axis=1)
    share = np.round(share / share.sum(axis=1, keepdims=True) * 255)
    share[:, 0] += 255 - share.sum(axis=1)
    joints[share == 0] = 0
    columns = [*np.round(p * PER_METRE).T, *np.round(uv.clip(0, 1) * 2047).T, np.array(mesh.index)]
    small = [*(np.round(n * 31) * 4).T, *np.round(np.array(mesh.colour).clip(0, 1) * 255).T, *joints.T, *(np.round(share[:, 1:] / 8) * 8).T]
    data = b''
    for c in columns:
        steps = np.diff(c.astype(np.int64), prepend=0).astype('<i2').astype('<u2')
        data += (steps & 255).astype('u1').tobytes() + (steps >> 8).astype('u1').tobytes()
    for c in small:
        data += (np.diff(c.astype(np.int64), prepend=0) & 255).astype('u1').tobytes()
    return {'corners': len(p), 'indices': len(mesh.index)}, data


def save_texture(pixels, path):
    size = 512
    step = pixels.shape[0] // size
    small = pixels.reshape(size, step, size, step, 4).mean(axis=(1, 3))
    # Eyes and collar bring their own colours, and read a white place of the texture.
    spot = round(SPOT * size)
    small[spot - 5:, spot - 5:] = 1
    image = bpy.data.images.new('coat', size, size)
    image.pixels = small.ravel()
    settings = bpy.context.scene.render.image_settings
    settings.file_format, settings.quality = 'WEBP', 80
    bpy.context.scene.view_settings.view_transform = 'Standard'
    image.save_render(str(path))


def write_skeleton(path):
    def place(p):
        return '[' + ', '.join(f'{round(float(v), 4) + 0.0:g}' for v in in_page(shaped([p]))[0]) + ']'
    lines = []
    for n, (parent, head, tail) in BONES.items():
        above = f"'{parent}'" if parent else 'null'
        lines.append(f"  {{ name: '{n}', parent: {above}, at: {place(head)}, end: {place(tail)} }},\n")
    path.parent.mkdir(exist_ok=True)
    path.write_text('// tools/dog/build_dog.py writes this file.\n\n'
                    '/** The bones of the dog in metres: x to the right, y up and z backwards, from the ground between the fore feet. */\n'
                    'export const BONES = [\n' + ''.join(lines) + ']\n')


def build(source):
    body, pixels = load(source)
    skin(body)
    surface = Surface(body)
    levels = {}
    for name, triangles in TRIANGLES.items():
        rich = name == 'near'
        out = Mesh()
        add_body(out, body, surface, triangles)
        own = len(out.index)
        add_eyes(out, *((4, 10) if rich else (2, 5)))
        add_collar(out, surface, 24 if rich else 8)
        orient(out, own)
        levels[name] = out
        print(f'{name}: {len(out.index) // 3} triangles, {len(out.position)} corners')
    return body, levels, paint(body, pixels)


def main():
    source, root = sys.argv[sys.argv.index('--') + 1:]
    root = Path(root)
    _, levels, texture = build(source)
    files = {name: packed(mesh) for name, mesh in levels.items()}
    head = json.dumps({'perMetre': PER_METRE, 'levels': [{'name': n, **info} for n, (info, _) in files.items()]}, separators=(',', ':')).encode()
    data = gzip.compress(struct.pack('<I', len(head)) + head + b''.join(d for _, d in files.values()), 9, mtime=0)
    (root / 'public' / 'dog.bin.gz').write_bytes(data)
    save_texture(texture, root / 'public' / 'tex' / 'dog.webp')
    write_skeleton(root / 'src' / 'dog' / 'skeleton.js')
    print(f'{len(data)} bytes')


if __name__ == '__main__':
    main()
