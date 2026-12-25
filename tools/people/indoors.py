"""One person without a coat and a hat: the body of Rocketbox in its own clothes, with its own hair. A coat has several layers of
cloth, and they come through each other when it has to serve as a shirt. Usage: indoors.py -- <work folder> <id>"""
import json, os, sys
import bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from avatar import *
import hairline

HERE = os.path.dirname(os.path.abspath(__file__))
work, pid = sys.argv[sys.argv.index('--') + 1:][:2]
person = json.load(open(f'{HERE}/people.json'))[pid]
arm, mesh = load_avatar(work, person['avatar'])
to_world = mesh.matrix_world.copy()
joint = lambda name: arm.matrix_world @ arm.data.bones['Bip01 ' + name].head_local

# ---------- one picture for the head, the body and the strands of hair
def kind_of(material):
    name = material.name.split('.')[0].lower()
    return 'glasses' if 'glass' in name or 'stet' in name else 'hair' if 'opac' in name else 'head' if 'head' in name else 'body'

kinds = [kind_of(slot.material) for slot in mesh.material_slots]
FILES = {'head': 'head', 'body': 'body', 'hair': 'opacity'}
SIZES = {'head': (1024, 1024), 'body': (1024, 1024), 'hair': (1024, 256)}
uvs = mesh.data.uv_layers[0].data

def picture(suffix, size):
    found = [f for f in sorted(glob.glob(f"{work}/rb-{person['avatar']}/*.tga")) if f.endswith(suffix + '.tga') and 'glasses' not in f]
    if not found: return None
    image = bpy.data.images.load(found[0]); image.scale(*size)
    pixels = np.empty(size[0] * size[1] * 4, np.float32); image.pixels.foreach_get(pixels)
    return pixels.reshape(size[1], size[0], 4)

rows, at = [], 0
for kind in ('head', 'body', 'hair'):
    corners = [l for p in mesh.data.polygons if kinds[p.material_index] == kind for l in p.loop_indices]
    if not corners: continue
    w, h = SIZES[kind]
    colour, normal = picture(FILES[kind] + '_color', (w, h)), picture(FILES[kind] + '_normal', (w, h))
    vs = [uvs[l].uv[1] for l in corners]
    low, high = max(0, math.floor(min(vs) * h / 16) * 16 - 16), min(h, math.ceil(max(vs) * h / 16) * 16 + 16)
    if normal is None: normal = np.tile(np.array([.5, .5, 1, 1], np.float32), (h, w, 1))
    if kind == 'hair':  # the colour of the strands goes on where they are transparent, or they get a dark edge
        solid = colour[..., 3] > .1
        colour[~solid, :3] = colour[solid][:, :3].mean(0)
    else: colour[..., 3] = 1
    # A lower number marks painted hair, see src/people/material.js. Here the hair keeps its own colour, and the mark gives it its shine.
    if kind == 'head': colour[..., 3] -= .5 * hairline.recolour(colour, person)[1]
    rows.append((kind, corners, at, low, colour[low:high], normal[low:high])); at += high - low
for kind, corners, start, low, colour, _ in rows:
    for l in corners:
        u, v = uvs[l].uv
        uvs[l].uv = (min(max(u, 0), 1), (start + v * SIZES[kind][1] - low) / at)

def image(name, pixels, space):
    made = bpy.data.images.new(name, pixels.shape[1], pixels.shape[0], alpha=True); made.colorspace_settings.name = space
    made.pixels.foreach_set(pixels.astype(np.float32).ravel()); made.file_format = 'PNG'; made.pack()
    return made

colours, normals = [image(name, np.concatenate([row[k] for row in rows]), space) for name, k, space in (('colour', 4, 'sRGB'), ('normal', 5, 'Non-Color'))]

def material(name, textured=True):
    made = bpy.data.materials.new(name); made.use_nodes = True
    if not textured: return made
    tree = made.node_tree; shader = tree.nodes['Principled BSDF']
    a, b, c = [tree.nodes.new(kind) for kind in ('ShaderNodeTexImage', 'ShaderNodeTexImage', 'ShaderNodeNormalMap')]
    a.image, b.image = colours, normals
    for source, target in ((a.outputs[0], shader.inputs['Base Color']), (a.outputs[1], shader.inputs['Alpha']), (b.outputs[0], c.inputs['Color']), (c.outputs[0], shader.inputs['Normal'])): tree.links.new(source, target)
    return made

points = np.array([to_world @ v.co for v in mesh.data.vertices])
groups = [{mesh.vertex_groups[g.group].name: g.weight for g in v.groups} for v in mesh.data.vertices]
share = lambda words: np.array([sum(w for name, w in g.items() if re.search(words, name)) for g in groups])
polygons = [tuple(p.vertices) for p in mesh.data.polygons]
own = [kinds[p.material_index] for p in mesh.data.polygons]
mesh.data.materials.clear()
for name in ('skin', 'hair'): mesh.data.materials.append(material(name))
for p, kind in zip(mesh.data.polygons, own): p.material_index = int(kind == 'hair')

# ---------- an apron, which the page shows on the staff
def apron():
    arms = share('UpperArm|Forearm|Hand|Finger')
    trunk = [p for p, kind in zip(polygons, own) if kind == 'body' and max(arms[list(p)]) < .3]
    pelvis, knee, shoulder = joint('Pelvis'), joint('L Calf'), joint('L UpperArm')
    middle = (points[arms < .1][:, 1].min() + points[arms < .1][:, 1].max()) / 2
    waist, top, end = pelvis.z + .09, shoulder.z - .1, knee.z + .1
    tree = KDTree(len(points))
    for i, q in enumerate(points): tree.insert(q, i)
    tree.balance()
    verts, faces, weights = [], [], []

    def outline(z):
        'the convex outline of the trunk or of both legs at a height, because cloth does not go into a hollow'
        cut = []
        for p in trunk:
            for a, b in zip(p, p[1:] + p[:1]):
                a, b = points[a], points[b]
                if (a[2] - z) * (b[2] - z) < 0: cut.append(tuple((a + (b - a) * (z - a[2]) / (b[2] - a[2]))[:2]))
        cut = sorted(set(cut)); hull = []
        for line in (cut, cut[::-1]):
            side = []
            for q in line:
                while len(side) > 1 and (side[-1][0] - side[-2][0]) * (q[1] - side[-2][1]) - (side[-1][1] - side[-2][1]) * (q[0] - side[-2][0]) <= 0: side.pop()
                side.append(q)
            hull += side[:-1]
        return hull

    def reach(hull, angle):
        'the distance from the middle of the body to the outline, 0 is the front'
        way = (math.sin(angle), -math.cos(angle)); best = 0
        for (x0, y0), (x1, y1) in zip(hull, hull[1:] + hull[:1]):
            y0, y1 = y0 - middle, y1 - middle; dx, dy = x1 - x0, y1 - y0; d = way[0] * dy - way[1] * dx
            if abs(d) < 1e-9: continue
            far, along = (x0 * dy - y0 * dx) / d, (x0 * way[1] - y0 * way[0]) / d
            if -1e-6 <= along <= 1 + 1e-6: best = max(best, far)
        return best

    def weigh(q):
        low = max(0, min(1, (pelvis.z + .03 - q[2]) / .2)); side = max(0, min(1, .5 + q[0] / .16))
        if low: return {'Bip01 Pelvis': 1 - low * .93, 'Bip01 L Thigh': low * .93 * side, 'Bip01 R Thigh': low * .93 * (1 - side)}
        total = {}
        for _, i, far in tree.find_n(q, 6):
            for name, w in groups[i].items():
                if not re.search('Head|Forearm|Hand|Finger|Thigh|Calf', name): total[name] = total.get(name, 0) + w / (far + .01)
        best = sorted(total.items(), key=lambda x: -x[1])[:4]; s = sum(w for _, w in best)
        return {name: w / s for name, w in best}

    def sheet(rows):
        start, wide = len(verts), len(rows[0])
        for row in rows:
            for q in row: verts.append(tuple(q)); weights.append(weigh(q))
        for a in range(len(rows) - 1):
            for b in range(wide - 1): k = start + a * wide + b; faces.append((k, k + wide, k + wide + 1, k + 1))

    def cloth(heights, half, gap, loose=0):
        'rows of cloth around the front. `half` gives the half angle at a height. Below the waist the cloth is `loose` metres wider at its end, because the legs move.'
        steps = 14; far = np.array([[reach(hull, half(z) * (2 * i / steps - 1)) for i in range(steps + 1)] for z in heights for hull in [outline(z)]])
        for _ in range(3): far[1:-1] = np.maximum(far[1:-1], (far[:-2] + far[2:]) / 2)
        gaps = gap + loose * np.linspace(0, 1, len(heights)) ** .7
        return [[((r + g) * math.sin(a), middle - (r + g) * math.cos(a), z) for i, r in enumerate(row) for a in [half(z) * (2 * i / steps - 1)]] for z, g, row in zip(heights, gaps, far)]

    wide = lambda z: .10 + .05 * (top - z) / (top - waist)  # half the width of the bib in metres
    bib = lambda z: math.asin(min(.95, wide(z) / max(.1, reach(outline(z), .7))))
    front = cloth(np.linspace(top, waist, 12), bib, .010)
    sheet(front)
    skirt = cloth(np.linspace(waist, end, 12), lambda z: 1.45, .013, .035)
    sheet(skirt)
    sheet(cloth(np.linspace(waist + .018, waist - .018, 3), lambda z: math.pi, .017))
    # two straps over the shoulders, down to the belt at the back
    skin = BVHTree.FromPolygons([Vector(q) for q in points], [p for p, kind in zip(polygons, own) if kind == 'body'])
    for side in (-1, 1):
        x0 = abs(front[0][-1][0]) - .02; turn = Vector((0, middle, shoulder.z - .1)); line = []
        def add(x, origin, way):
            hit = skin.ray_cast(Vector(origin), Vector(way))
            if hit[0]: line.append(hit[0] - Vector(way) * .010)
        for k in range(22):
            a = math.pi * k / 21; x = side * (x0 + (.075 - x0) * min(1, k / 10)); way = (0, math.cos(a), -math.sin(a))
            add(x, (x, turn.y - way[1], turn.z - way[2]), way)
        for z in np.linspace(turn.z - .02, waist, 10): add(0, (side * .075, middle + 1, z), (0, -1, 0))
        line = [line[0]] + [(line[i - 1] + line[i] * 2 + line[i + 1]) / 4 for i in range(1, len(line) - 1)] + [line[-1]]
        sheet([[q + Vector((-.017, 0, 0)), q + Vector((.017, 0, 0))] for q in line])
    made = bpy.data.meshes.new('apron'); made.from_pydata(verts, [], faces); made.uv_layers.new(name='UVMap')
    thing = bpy.data.objects.new('apron', made); bpy.context.scene.collection.objects.link(thing)
    for p in made.polygons: p.use_smooth = True
    made.materials.append(material('apron', False))
    for i, w in enumerate(weights):
        for name, x in w.items(): (thing.vertex_groups.get(name) or thing.vertex_groups.new(name=name)).add([i], x, 'REPLACE')
    print('APRON', len(faces) * 2)
    thing.data.transform(to_world.inverted()); thing.matrix_world = to_world
    return thing

for layer in list(mesh.data.color_attributes): mesh.data.color_attributes.remove(layer)
while len(mesh.data.uv_layers) > 1: mesh.data.uv_layers.remove(mesh.data.uv_layers[-1])
mesh.data.uv_layers[0].name = 'UVMap'
without = bmesh.new(); without.from_mesh(mesh.data); without.faces.ensure_lookup_table()
bmesh.ops.delete(without, geom=[f for f, kind in zip(without.faces, own) if kind == 'glasses'], context='FACES'); without.to_mesh(mesh.data); without.free()
bpy.ops.object.select_all(action='DESELECT')
if person['indoors'] == 'apron': apron().select_set(True)
mesh.select_set(True); bpy.context.view_layer.objects.active = mesh; bpy.ops.object.join(); mesh.name = mesh.data.name = 'LOD0'
heights = [(to_world @ v.co).z for v in mesh.data.vertices]
json.dump({'eye': EYE[0].z, 'height': max(heights) - min(heights)}, open(f'{work}/work/{pid}-in.json', 'w'))
for thing in bpy.data.objects: thing.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{work}/work/{pid}-in.glb', export_format='GLB', export_animations=False, export_image_format='AUTO', export_yup=True, export_vertex_color='NONE', export_influence_nb=4)
