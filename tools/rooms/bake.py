"""Computes the light of a room with Cycles. Usage: blender -b --factory-startup -P bake.py -- <work folder> [samples] [side of the texture] [corner samples]
Reads the files of export.mjs and writes texture.bin (rgb of each texel) and corners.bin (rgb of each corner) as 32 bit numbers."""
import json
import math
import pathlib
import sys
import time

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

work, *numbers = sys.argv[sys.argv.index("--") + 1:]
work = pathlib.Path(work)
room = json.loads((work / "room.json").read_text())
samples, side, corner_samples = [int(n) for n in numbers] + [320, room["side"], 256][len(numbers):]

# Watts for each unit of power in the description of the room. They make the room about as bright as its lamps did before.
WATTS = {"cone": 6.6, "spot": 12.0, "paper": 16.0, "disc": 3.2, "cup": 15.0, "drum": 12.0, "cream": 6.0, "chandelier": 9.0, None: 7.0}
# The candles of a chandelier.
FLAMES, TAU = 8, 2 * math.pi
# Things close to a lamp stay below this light. The page would show them as white spots.
MOST = 2.0
# In a room with disc lamps, light above the first number grows slower and stays below the sum of both.
# The lamps are close to pale walls, and those walls lose their colour and structure without this. Chosen by eye.
DISC_SOFT = (0.5, 0.35)
# Darker texels are those where two surfaces lie in one plane.
LEAST = 0.012
# The page lets lamps with a shade throw a part of their light to all sides. A large weak lamp below each of them does the same here.
FILL = 0.2
# A disc is wide and close to a wall, and most of its light in the room comes back from that wall.
DISC_FILL = 0.8
# A deep black cup keeps nearly all its light, and the photos show a bright room.
CUP_FILL = 0.7
# Eyes get used to orange light, and the light of the lamps on the page is not made warmer by the walls.
PALE = 0.04
# The share of white in the light of the lamps. The walls make it warm again.
WHITE = 0.3
# Strips are brighter than they look, because they are the light of the counter.
STRIP = 16.0
# What comes in from the street at night.
STREET = (0.16, 0.13, 0.11, 1)


def load(name, kind, width):
    return np.fromfile(work / f"{name}.bin", kind).reshape(-1, width)


position, normal, colour, uv = [load(n, np.float32, w) for n, w in (("position", 3), ("normal", 3), ("colour", 3), ("uv", 2))]
index, glow = load("index", np.uint32, 3), load("glow", np.uint8, 1)[:, 0]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
cycles = scene.cycles
cycles.device = "CPU"
cycles.max_bounces = cycles.diffuse_bounces = 5
cycles.sample_clamp_indirect = 1.5
world = bpy.data.worlds.new("street")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = STREET


def paint(name, strength=0.0):
    """A matt surface with the colours of the corners."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    tint = nodes.new("ShaderNodeVertexColor")
    tint.layer_name = "colour"
    surface = nodes.new("ShaderNodeEmission" if strength else "ShaderNodeBsdfDiffuse")
    if strength:
        surface.inputs["Strength"].default_value = strength
    links.new(tint.outputs[0], surface.inputs["Color"])
    links.new(surface.outputs[0], out.inputs["Surface"])
    return material


def build(name, chosen, materials, of_face=None):
    faces = index[chosen]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(position, [], faces.tolist())
    # The texture coordinates and the corners below follow the order of the faces.
    corners = np.empty(len(mesh.loops), np.int32)
    mesh.loops.foreach_get("vertex_index", corners)
    layer = mesh.uv_layers.new(name="light")
    layer.data.foreach_set("uv", uv[corners].ravel())
    tint = mesh.color_attributes.new("colour", "FLOAT_COLOR", "POINT")
    limit = colour if name == "strips" else np.minimum(colour, 1)
    tint.data.foreach_set("color", np.column_stack([limit, np.ones(len(limit))]).astype(np.float32).ravel())
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.normals_split_custom_set_from_vertices(normal)
    for m in materials:
        mesh.materials.append(m)
    thing = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(thing)
    return thing


kind = glow[index[:, 0]]
things = build("things", kind == 0, [paint("things")])
if (kind == 1).any():
    build("strips", kind == 1, [paint("strips", STRIP)])

for k, lamp in enumerate(room["lamps"]):
    shade, (x, y, z) = lamp.get("shade"), lamp["at"]
    data = bpy.data.lights.new(f"lamp{k}", {"spot": "SPOT", "disc": "AREA"}.get(shade, "POINT"))
    data.energy = lamp["power"] * WATTS[shade]
    data.color = [v * (1 - WHITE) + WHITE for v in lamp["colour"]]
    # The light of the paper shade comes from all of it. The cone of a lamp keeps its light in, because it is part of the mesh.
    if shade == "disc":
        data.shape, data.size = "DISK", 0.39
    else:
        data.shadow_soft_size = {"paper": 0.2, "spot": 0.04}.get(shade, 0.035)
    if shade == "spot":
        data.spot_size, data.spot_blend = math.radians(130), 0.7
    places = [(x, y, z + {"spot": -0.01, "disc": -0.01, "drum": 0, "cream": 0}.get(shade, 0.05))]
    if shade == "chandelier":
        # A lamp in the middle would be inside the metal, so each flame of src/rooms/lamps.js gives its share.
        places = [(x + 0.27 * math.cos(k * TAU / FLAMES), y + 0.27 * math.sin(k * TAU / FLAMES), z + 0.14) for k in range(FLAMES)]
        data.energy /= FLAMES
    for place in places:
        o = bpy.data.objects.new(data.name, data)
        o.location = place
        scene.collection.objects.link(o)

    if shade in ("spot", "cone", "disc", "cup"):
        wide = bpy.data.lights.new(f"fill{k}", "POINT")
        wide.energy, wide.color, wide.shadow_soft_size = data.energy * {"disc": DISC_FILL, "cup": CUP_FILL}.get(shade, FILL), data.color, 0.3
        below = bpy.data.objects.new(wide.name, wide)
        below.location = (x, y, z - (0.12 if shade == "spot" else 0.4))
        scene.collection.objects.link(below)

bpy.context.view_layer.objects.active = things
things.select_set(True)
bake = scene.render.bake
bake.use_pass_direct = bake.use_pass_indirect = True
bake.use_pass_color = False
# Clearing would give all texels an alpha of 1.
bake.use_clear = False


def run(count, kind="DIFFUSE", **options):
    start = time.time()
    cycles.samples = count
    if kind == "DIFFUSE":
        options["pass_filter"] = {"DIRECT", "INDIRECT"}
    bpy.ops.object.bake(type=kind, **options)
    print(f"{kind} {options['target']}: {time.time() - start:.0f} s", flush=True)


nodes = things.data.materials[0].node_tree.nodes
target = nodes.new("ShaderNodeTexImage")
nodes.active = target


def picture(count, kind="DIFFUSE", **options):
    image = bpy.data.images.new(kind, side, side, float_buffer=True, alpha=True)
    # Texels that no surface uses keep an alpha of 0.
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(np.zeros(side * side * 4, np.float32))
    target.image = image
    run(count, kind, target="IMAGE_TEXTURES", margin=0, uv_layer="light", **options)
    texels = np.empty(side * side * 4, np.float32)
    image.pixels.foreach_get(texels)
    return texels.reshape(side, side, 4)


def shifted(a, dx, dy):
    return np.roll(a, (dy, dx), (0, 1))


def hidden(places, normals, used):
    """Texels inside another thing, for example where two bars cross, and those of the walls above the vault.
    The first thing that a texel sees shows its back, or nothing is above it although it is in the room."""
    tree = BVHTree.FromPolygons(position.tolist(), index[kind == 0].tolist())
    out = np.zeros(used.shape, bool)
    low, high = np.array(room["plan"]) + [[-0.01], [0.01]]
    for y, x in np.argwhere(used):
        way = Vector(normals[y, x])
        _, n, _, _ = tree.ray_cast(Vector(places[y, x]) + way * 2e-4, way, 3)
        out[y, x] = n is not None and n.dot(way) > 1e-3
        if (low < places[y, x, :2]).all() and (places[y, x, :2] < high).all():
            out[y, x] |= tree.ray_cast(Vector(places[y, x]) + way * 0.002 + Vector((0, 0, 2e-4)), Vector((0, 0, 1)))[0] is None
    return out


def soft(light):
    top = light.max(-1, keepdims=True)
    if any(lamp.get("shade") == "disc" for lamp in room["lamps"]):
        start, space = DISC_SOFT
        over = np.maximum(top - start, 0)
        light = light * np.where(over > 0, start + over * space / (over + space), top) / np.maximum(top, 1e-6)
    else:
        light = light / np.sqrt(1 + (top / MOST) ** 2)
    return light * (1 - PALE) + PALE * (light @ [0.3, 0.6, 0.1])[..., None]


def alike(places, normals, dx, dy):
    """The texels whose neighbour lies close by on the same surface."""
    return (((shifted(places, dx, dy) - places) ** 2).sum(2) < 0.2**2) & ((shifted(normals, dx, dy) * normals).sum(2) > 0.9)


def around(bad, places, normals, steps=2):
    """Also the texels beside bad ones on the same surface, because a part of each of them can be inside another thing."""
    for _ in range(steps):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            bad = bad | (shifted(bad, dx, dy) & alike(places, normals, dx, dy))
    return bad


def filled(light, steps=12):
    """Corners inside another thing are black, and the triangles beside them would be dark. They get the light of the next corners."""
    edges = np.concatenate([index[:, [0, 1]], index[:, [1, 2]], index[:, [2, 0]]])
    edges = np.concatenate([edges, edges[:, ::-1]])
    lit = light.max(1) > LEAST
    for _ in range(steps):
        a, b = edges[~lit[edges[:, 0]] & lit[edges[:, 1]]].T
        total, count = np.zeros_like(light), np.zeros(len(light))
        np.add.at(total, a, light[b])
        np.add.at(count, a, 1)
        new = count > 0
        light = np.where(new[:, None], total / np.maximum(count, 1)[:, None], light)
        lit |= new
    return light


def smooth(light, places, normals, used, step, reach):
    """Takes the noise away between places that are close to each other on one surface, and keeps the edges of shadows."""
    level = np.sqrt(np.maximum(light, 0).mean(2))
    total, weight = np.zeros_like(light), np.zeros(used.shape, np.float32)
    for dy in range(-2 * step, 3 * step, step):
        for dx in range(-2 * step, 3 * step, step):
            near = ((shifted(places, dx, dy) - places) ** 2).sum(2)
            same = (shifted(normals, dx, dy) * normals).sum(2) > 0.9
            w = np.exp(-near / (2 * (reach / 2) ** 2)) * np.exp(-(((shifted(level, dx, dy) - level) / (0.12 * level + 0.02)) ** 2)) * same * (near < reach**2) * shifted(used, dx, dy)
            total += shifted(light, dx, dy) * w[..., None]
            weight += w
    return np.where(used[..., None], total / np.maximum(weight, 1e-6)[..., None], 0)


def nearest(light, wanted, known, places, normals):
    """Gives the wanted texels the light of the known one that is nearest in the room and faces the same way."""
    at = np.argwhere(known)
    tree = KDTree(len(at))
    for i, (y, x) in enumerate(at):
        tree.insert(places[y, x], i)
    tree.balance()
    for y, x in np.argwhere(wanted):
        for _, i, _ in tree.find_n(places[y, x], 60):
            if normals[tuple(at[i])] @ normals[y, x] > 0.9:
                light[y, x] = light[tuple(at[i])]
                break
        else:
            wanted[y, x] = False
    return light, wanted


def spread(light, used, steps=10, near=lambda dx, dy: True):
    """Gives light to the texels beside the used ones, because the page mixes neighbours. Returns the light and the texels that have it."""
    for _ in range(steps):
        total, count = np.zeros_like(light), np.zeros(used.shape, np.float32)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            u = shifted(used, dx, dy) & near(dx, dy)
            total += shifted(light, dx, dy) * u[..., None]
            count += u
        new = ~used & (count > 0)
        light = np.where(new[..., None], total / np.maximum(count, 1)[..., None], light)
        used = used | new
    return light, used


places, facing = picture(1, "POSITION"), picture(1, "NORMAL", normal_space="OBJECT")
used = places[..., 3] > 0.5
places, facing = places[..., :3], facing[..., :3] * 2 - 1
start = time.time()
bad = hidden(places, facing, used)
print(f"hidden texels: {time.time() - start:.0f} s, {used.mean():.0%} of the texture is used", flush=True)
light = picture(samples)[..., :3]
bad = used & (bad | (light.max(2) < LEAST))
good = used & ~around(bad, places, facing)
# The texels beside bad ones get the light of good ones on their surface. Those of a narrow surface have no good ones, and keep their own light.
light, repaired = spread(light, good, 4, lambda dx, dy: alike(places, facing, dx, dy) & used)
known = used & (repaired | ~bad)
light, found = nearest(light, used & ~known, known, places, facing)
used = known | found
for step, reach in ((1, 0.09), (2, 0.18)):
    light = smooth(light, places, facing, used, step, reach)
light = soft(light)
spread(light, used)[0].astype(np.float32).tofile(work / "texture.bin")

result = things.data.color_attributes.new("result", "FLOAT_COLOR", "POINT")
things.data.color_attributes.active_color = result
run(corner_samples, target="VERTEX_COLORS")
corners = np.empty(len(position) * 4, np.float32)
things.data.color_attributes["result"].data.foreach_get("color", corners)
corners = soft(filled(corners.reshape(-1, 4)[:, :3])).astype(np.float32)
corners.tofile(work / "corners.bin")
print("DONE mean", light[used].mean(0), corners.mean(0))
