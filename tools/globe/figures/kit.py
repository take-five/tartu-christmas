"""A figure as a list of pieces. Each piece is one surface with fine relief. The fine mesh is for pictures and for the bake, and the three coarse ones for the page."""
import time

import bpy
import numpy as np
from shape import TURN, rgb, unit

# Metres between the points of a fine mesh.
FINE = 0.0028
SHARES = [1, 0.5, 0.25]
# The bits of the last byte of `ink`: what the shader does with a part. The numbers are also in src/globe/felt/figures/material.js.
GLOSS, FIBRE, CUP, METAL = 1, 2, 4, 8


class Spot:
    """What the functions of a piece get: arrays with one value for each point."""

    def __init__(self, u, v, p, n, along, around, long):
        self.u, self.v, self.p, self.n = u, v, p, n
        # Metres from the start of the piece, its mean length around and its length.
        self.along, self.around, self.long = along, around, long

    def stitches(self, columns, high=0.8):
        """The stitch columns and rows of knitting with so many stitches around."""
        return self.u * columns, self.along / (self.around / columns * high)


class Piece:
    def __init__(self, name, surface, low, bones, colour='#ffffff', relief=None, dye=0.0, flags=0, part=0, both=False, copies=None, density=1.0, fine=FINE,
                 levels=(0, 1, 2), closed=True, fibres=None, inside=None, open_cage=False, counts=None):
        """`surface(u, v)` gives places. `low` is the number of columns and rows for the near level, and `counts` replaces those of the others.
        `bones(p)` gives { bone: share }. `both` adds a mirrored copy on the right. `copies` are 4 x 4 matrices with a bone each. `fibres` is { count, long, thick, lie, colour }."""
        self.__dict__.update(locals())
        del self.self
        self.extra = []
        self.measure()

    def measure(self):
        n = 129
        u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n))
        p = self.surface(u, v)
        self.around = np.linalg.norm(np.diff(p, axis=1), axis=-1).sum(1).mean()
        widest = np.linalg.norm(np.diff(p, axis=1), axis=-1).sum(1).max()
        steps = np.linalg.norm(np.diff(p, axis=0), axis=-1).mean(1)
        self.table = np.concatenate([[0], np.cumsum(steps)])
        self.long = self.table[-1]
        self.keys = np.linspace(0, 1, n)
        self.size = (max(self.around, widest * 0.75), self.long)
        # Most rows of the coarse mesh go where the outline turns.
        way = unit(np.diff(p, axis=0) + 1e-12)
        turn = np.arccos(np.clip((way[1:] * way[:-1]).sum(-1), -1, 1)).mean(1)
        weight = steps / self.long + 0.0
        weight[1:] += turn / max(turn.sum(), 0.5) * 0.9
        self.rows = np.concatenate([[0], np.cumsum(weight)]) / weight.sum()
        # The surface must look outwards.
        normal = np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0))
        middle = p.mean(1, keepdims=True)
        self.flip = (normal * (p - middle)).sum() < 0
        if self.inside is not None:
            self.flip = self.inside

    def normals(self, p, fold=True):
        du, dv = np.gradient(p, axis=1), np.gradient(p, axis=0)
        if self.closed:
            du[:, 0] = du[:, -1] = (p[:, 1] - p[:, -2]) / 2
        n = np.cross(du, dv)
        # The ends of a round piece are points.
        for row, inner in ((0, 1), (-1, -2)):
            if np.linalg.norm(p[row] - p[row, :1], axis=-1).max() < 1e-4:
                n[row] = n[inner].mean(0)
        n = unit(n)
        return -n if self.flip else n

    def spot(self, u, v):
        p = self.surface(u, v)
        return Spot(u, v, p, self.normals(p), np.interp(v, self.keys, self.table), self.around, self.long)

    def fine_mesh(self):
        nu = int(np.clip(self.size[0] / self.fine, 16, 1500))
        nv = int(np.clip(self.long / self.fine, 8, 1200))
        length = np.linspace(0, self.long, nv + 1)
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.interp(length, self.table, self.keys))
        s = self.spot(u, v)
        high = self.relief(s) if self.relief else np.zeros(u.shape)
        if self.closed:
            high = np.array(high)
            high[:, -1] = high[:, 0]
        self.lift = float(np.mean(high))
        p = s.p + s.n * high[..., None]
        s.high = high
        colour = paint(self.colour, s)
        dye = np.broadcast_to(self.dye(s) if callable(self.dye) else self.dye, u.shape)
        i = np.arange((nu + 1) * nv).reshape(nv, nu + 1)[:, :-1].ravel()
        faces = np.stack([i, i + 1, i + nu + 2, i + nu + 1], -1)
        if self.flip:
            faces = faces[:, ::-1]
        out = [(p.reshape(-1, 3), faces, colour.reshape(-1, 3), dye.reshape(-1))]
        if self.fibres:
            out.append(fibres(p, s, colour, dye, **self.fibres))
        out += self.extra
        return joined(out)

    def coarse(self, level):
        """Arrays of the piece on a level: places, normals, uv from 0 to 1 and triangles."""
        a, b = self.counts[level] if self.counts else [max(least, round(n * SHARES[level])) for n, least in zip(self.low, (5, 1 if self.low[1] < 3 else 2))]
        way = np.interp(np.linspace(0, 1, b + 1), self.rows, self.keys)
        u, v = np.meshgrid(self.surface.columns(a) if hasattr(self.surface, 'columns') else np.linspace(0, 1, a + 1), way)
        s = self.spot(u, v)
        p = s.p + s.n * getattr(self, 'lift', 0)
        n = self.normals(p)
        t = np.stack([u, s.along / self.long], -1).reshape(-1, 2)
        i = np.arange((a + 1) * b).reshape(b, a + 1)[:, :-1].ravel()
        first, second = np.stack([i, i + 1, i + a + 2], -1), np.stack([i, i + a + 2, i + a + 1], -1)
        flat = p.reshape(-1, 3)
        faces = np.stack([first, second], 1).reshape(-1, 3)
        if self.flip:
            faces = faces[:, ::-1]
        area = np.linalg.norm(np.cross(flat[faces[:, 1]] - flat[faces[:, 0]], flat[faces[:, 2]] - flat[faces[:, 0]]), axis=-1)
        return flat, n.reshape(-1, 3), t, faces[area > 1e-9]


def paint(colour, s):
    if isinstance(colour, str):
        colour = rgb(colour)
    c = colour(s) if callable(colour) else colour
    return np.broadcast_to(c, (*s.u.shape, 3))


def joined(parts):
    places, faces, colours, dyes, count = [], [], [], [], 0
    for p, f, c, d in parts:
        f = np.asarray(f)
        if f.shape[1] == 3:
            f = np.column_stack([f, np.full(len(f), -1 - count)])
        faces.append(np.where(f < 0, -1, f + count))
        places.append(p)
        colours.append(np.broadcast_to(c, (len(p), 3)))
        dyes.append(np.broadcast_to(d, (len(p),)))
        count += len(p)
    return np.concatenate(places), np.concatenate(faces), np.concatenate(colours), np.concatenate(dyes)


def threads(lines, thick, colour, dye=0.0, sides=5, twist=0):
    """Tubes along many lines at once, an array of (lines, points, 3). They are only in the fine mesh. `twist` is the number of turns of the ply."""
    lines = np.asarray(lines, float)
    m, k = lines.shape[:2]
    way = unit(np.gradient(lines, axis=1) + 1e-12)
    side = np.cross(way, unit(np.array([0.31, 0.77, 0.55])))
    side = unit(side)
    out = np.cross(way, side)
    a = np.arange(sides) / sides * TURN
    thick = np.broadcast_to(thick, (m, k))[..., None, None] if np.ndim(thick) != 1 else np.broadcast_to(np.asarray(thick)[:, None], (m, k))[..., None, None]
    p = lines[:, :, None] + (side[:, :, None] * np.cos(a)[:, None] + out[:, :, None] * np.sin(a)[:, None]) * thick
    i = np.arange(m * k * sides).reshape(m, k, sides)
    a, b = i[:, :-1], i[:, 1:]
    faces = np.stack([a, np.roll(a, -1, 2), np.roll(b, -1, 2), b], -1).reshape(-1, 4)
    colour = np.asarray(rgb(colour) if isinstance(colour, str) else colour, float)
    if colour.ndim == 2 and len(colour) == m:
        colour = np.repeat(colour, k * sides, 0)
    return p.reshape(-1, 3), faces, np.broadcast_to(colour, (m * k * sides, 3)), dye


def fibres(p, s, colour, dye, count=20000, long=0.03, thick=0.0011, lie=0.9, flow=None, seed=1, tint=0.16, lift=0.0, where=None, curl=0.5):
    """Fine strands that lie on a piece, as in felt made with a needle. `flow(spot points)` gives the direction of fur."""
    r = np.random.default_rng(seed)
    rows, cols = p.shape[0] - 1, p.shape[1] - 1
    cell = np.linalg.norm(np.cross(p[1:, :-1] - p[:-1, :-1], p[:-1, 1:] - p[:-1, :-1]), axis=-1)
    if where is not None:
        cell = cell * where(s)[:-1, :-1]
    chosen = r.choice(cell.size, count, p=(cell / cell.sum()).ravel())
    i, j = np.unravel_index(chosen, cell.shape)
    at, n = p[i, j], s.n[i, j]
    way = r.normal(size=(count, 3)) * curl
    if flow is not None:
        way = way + flow(at)
    way = unit(way - n * (way * n).sum(-1, keepdims=True))
    bend = np.cross(n, way) * r.normal(size=(count, 1)) * 0.9
    size = long * r.uniform(0.5, 1.4, (count, 1))
    k = 6
    t = np.linspace(0, 1, k)[None, :, None]
    arch = np.sin(t * np.pi) * r.uniform(0.15, 1.0, (count, 1, 1))
    line = at[:, None] + (way[:, None] * (t - 0.3) + bend[:, None] * (t - 0.3) ** 2) * size[:, None] + n[:, None] * (arch * (1 - lie) * size[:, None] - thick * 0.5 + lift + t * t * lift)
    # A strand follows the ground below it, or it would leave a round head.
    line = line - n[:, None] * ((t - 0.3) ** 2) * (size[:, None] ** 2) * 1.6
    tone = colour[i, j] * (1 + r.normal(size=(count, 1)) * tint)
    taper = thick * (np.sin(np.clip(t[..., 0], 0.03, 0.97) * np.pi) ** 0.5) * r.uniform(0.6, 1.3, (count, 1))
    q, f, c, _ = threads(line, taper, np.clip(tone, 0, 1), sides=3)
    return q, f, c, np.repeat(dye[i, j], k * 3)


def mesh_of(name, p, faces, colour=None, dye=None, uv=None, normals=None):
    """A mesh in the axes of Blender."""
    mesh = bpy.data.meshes.new(name)
    faces = np.asarray(faces)
    size = np.full(len(faces), faces.shape[1])
    if faces.shape[1] == 4:
        size = np.where(faces[:, 3] < 0, 3, 4)
    corners = faces.ravel()
    corners = corners[corners >= 0]
    mesh.vertices.add(len(p))
    mesh.vertices.foreach_set('co', np.stack([p[:, 0], -p[:, 2], p[:, 1]], -1).astype(np.float32).ravel())
    mesh.loops.add(len(corners))
    mesh.loops.foreach_set('vertex_index', corners.astype(np.int32))
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(size)[:-1]]).astype(np.int32))
    mesh.update(calc_edges=True)
    mesh.polygons.foreach_set('use_smooth', np.ones(len(faces), bool))
    for key, values in (('Col', colour), ('Dye', None if dye is None else np.repeat(dye[:, None], 3, 1))):
        if values is not None:
            layer = mesh.color_attributes.new(key, 'FLOAT_COLOR', 'POINT')
            layer.data.foreach_set('color', np.column_stack([values, np.ones(len(p))]).astype(np.float32).ravel())
    if uv is not None:
        layer = mesh.uv_layers.new(name='UV')
        layer.data.foreach_set('uv', uv[corners].astype(np.float32).ravel())
    if normals is not None:
        mesh.normals_split_custom_set_from_vertices(np.stack([normals[:, 0], -normals[:, 2], normals[:, 1]], -1))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def wool_material(kind='wool'):
    m = bpy.data.materials.get(kind)
    if m:
        return m
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    b = nodes['Principled BSDF']
    c = nodes.new('ShaderNodeVertexColor')
    c.layer_name = 'Col'
    links.new(c.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = {'wool': 0.92, 'gloss': 0.08, 'metal': 0.3}[kind]
    if kind == 'metal':
        b.inputs['Metallic'].default_value = 0.9
    if kind == 'wool':
        b.inputs['Sheen Weight'].default_value = 0.35
        b.inputs['Sheen Roughness'].default_value = 0.4
        b.inputs['Specular IOR Level'].default_value = 0.15
    return m


def use_gpu(scene, samples):
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 4


class Figure:
    def __init__(self, name, joints):
        self.name, self.pieces = name, []
        self.names, self.cup = joints['names'], joints['cup']
        self.joints = {k: np.array(v) for k, v in joints['joints'].items()}

    def add(self, *args, **options):
        piece = Piece(*args, **options)
        self.pieces.append(piece)
        return piece

    # Pictures of the fine mesh.

    def build_fine(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.fine = {}
        total = 0
        for piece in self.pieces:
            p, f, c, d = piece.fine_mesh()
            total += len(f)
            kind = 'gloss' if piece.flags & GLOSS else 'metal' if piece.flags & METAL else 'wool'
            obj = mesh_of(piece.name, p, f, c, d)
            obj.data.materials.append(wool_material(kind))
            self.fine[piece.name] = [obj]
            if piece.copies:
                obj.matrix_world = blender_matrix(piece.copies[0][0])
                for m, _ in piece.copies[1:]:
                    self.fine[piece.name].append(again(obj, blender_matrix(m)))
            elif piece.both:
                other = again(obj, None)
                other.scale = (-1, 1, 1)
        print(f'{self.name}: {total} fine faces in {len(self.pieces)} pieces')

    def pictures(self, path, views, size=(520, 760), samples=48, hide=('Cup',)):
        scene = bpy.context.scene
        use_gpu(scene, samples)
        light_scene(scene)
        for name, objects in self.fine.items():
            for o in objects:
                o.hide_render = name.startswith(hide)
        shots = [shot(scene, *view, size) for view in views]
        save_picture(path, np.concatenate(shots, 1))

    # The bake.

    def pack(self, size, gap=6):
        """Gives each piece a rectangle of the picture, some of them turned, as large as all of them can be."""
        sizes = [(p.name, *(np.array(p.size) * p.density)) for p in self.pieces]
        sizes.sort(key=lambda b: -max(b[1:]))
        low, high, best = 50, 4000, None
        for _ in range(22):
            scale = (low + high) / 2
            places = arranged([('tufts', 192 + gap, 64 + gap), *((n, max(8, int(w * scale)) + gap, max(8, int(h * scale)) + gap) for n, w, h in sizes)], size)
            if places:
                low, best = scale, places
            else:
                high = scale
        self.boxes = {name: ((x + gap / 2) / size, (y + gap / 2) / size, (w - gap) / size, (h - gap) / size, turned) for name, (x, y, w, h, turned) in best.items()}
        # A corner for the tufts of fibres, see export.py.
        self.card = self.boxes.pop('tufts')[:4]
        self.texels = low
        print(f'{self.name}: {sum(w * h for _, _, w, h, _ in best.values()) / size ** 2:.0%} of the picture is used')

    def uv(self, piece, t):
        x, y, w, h, turned = self.boxes[piece.name]
        # A turned piece goes left and not right, or its relief would be mirrored.
        return (np.stack([1 - t[:, 1], t[:, 0]], -1) if turned else t) * [w, h] + [x, y]

    def bake(self, size=2048, samples=24, reach=0.02):
        scene = bpy.context.scene
        use_gpu(scene, samples)
        scene.cycles.use_denoising = False
        self.pack(size)
        print(f'{self.name}: {self.texels:.0f} texels for a metre at {size}')
        images = {}
        for key in ('colour', 'dye', 'normal', 'ao'):
            image = bpy.data.images.new(key, size, size, alpha=False, float_buffer=True)
            image.colorspace_settings.name = 'Non-Color'
            image.generated_color = {'normal': (0.5, 0.5, 1, 1), 'ao': (1, 1, 1, 1)}.get(key, (0, 0, 0, 1))
            images[key] = image
        material = bpy.data.materials.new('bake')
        material.use_nodes = True
        target = material.node_tree.nodes.new('ShaderNodeTexImage')
        material.node_tree.nodes.active = target
        plain = bpy.data.materials.new('plain')
        plain.use_nodes = True
        nodes = plain.node_tree.nodes
        glow, attribute = nodes.new('ShaderNodeEmission'), nodes.new('ShaderNodeVertexColor')
        plain.node_tree.links.new(attribute.outputs['Color'], glow.inputs['Color'])
        plain.node_tree.links.new(glow.outputs['Emission'], nodes['Material Output'].inputs['Surface'])
        everything = [o for o in scene.objects if o.type == 'MESH']
        bake = scene.render.bake
        bake.use_selected_to_active, bake.use_clear, bake.margin = True, False, 3
        if hasattr(scene.cycles, 'bake_type'):
            scene.world = scene.world or bpy.data.worlds.new('world')
        scene.world.light_settings.distance = 0.35
        start = time.time()
        for piece in self.pieces:
            p, n, t, f = piece.coarse(0)
            low = mesh_of('low', p, f, uv=self.uv(piece, t), normals=n)
            low.data.materials.append(material)
            own = self.fine[piece.name][0]
            if piece.copies:
                low.matrix_world = own.matrix_world
            mine = own.data.materials[0]
            for o in everything:
                o.hide_render = o is not own
            bpy.ops.object.select_all(action='DESELECT')
            own.select_set(True)
            low.select_set(True)
            bpy.context.view_layer.objects.active = low
            own.data.materials[0] = plain
            for key, layer in (('colour', 'Col'), ('dye', 'Dye')):
                if key == 'dye' and not callable(piece.dye) and piece.dye == 0:
                    continue
                attribute.layer_name = layer
                target.image = images[key]
                scene.cycles.samples = 4
                bpy.ops.object.bake(type='EMIT', cage_extrusion=reach * (piece.open_cage or 1), max_ray_distance=reach * 3)
            target.image = images['normal']
            scene.cycles.samples = 1
            bpy.ops.object.bake(type='NORMAL', cage_extrusion=reach * (piece.open_cage or 1), max_ray_distance=reach * 3)
            own.data.materials[0] = mine
            for o in everything:
                # All copies have one picture, so the shadow of the place of the first one must not be in it.
                o.hide_render = o is not own if piece.copies else o.name.startswith('Cup') and not own.name.startswith('Cup')
            target.image = images['ao']
            scene.cycles.samples = samples
            bpy.ops.object.bake(type='AO', cage_extrusion=reach * (piece.open_cage or 1), max_ray_distance=reach * 3)
            bpy.data.objects.remove(low)
        print(f'{self.name}: baked in {time.time() - start:.0f} s')
        self.maps = {k: np.array(i.pixels[:], dtype=np.float32).reshape(size, size, 4)[..., :3] for k, i in images.items()}


def arranged(boxes, size):
    """Places for boxes in a square, or None. Each box goes to the free rectangle that it fits best."""
    free, out = [(0, 0, size, size)], {}
    for name, w, h in boxes:
        best = None
        for fx, fy, fw, fh in free:
            for a, b, turned in ((w, h, False), (h, w, True)):
                if a <= fw and b <= fh and not (turned and name == 'tufts'):
                    score = (min(fw - a, fh - b), max(fw - a, fh - b))
                    if best is None or score < best[0]:
                        best = (score, fx, fy, a, b, turned)
        if best is None:
            return None
        _, x, y, w, h, turned = best
        out[name] = (x, y, w, h, turned)
        rest = []
        for fx, fy, fw, fh in free:
            if x >= fx + fw or x + w <= fx or y >= fy + fh or y + h <= fy:
                rest.append((fx, fy, fw, fh))
                continue
            if x > fx:
                rest.append((fx, fy, x - fx, fh))
            if x + w < fx + fw:
                rest.append((x + w, fy, fx + fw - x - w, fh))
            if y > fy:
                rest.append((fx, fy, fw, y - fy))
            if y + h < fy + fh:
                rest.append((fx, y + h, fw, fy + fh - y - h))
        rest = list(set(rest))
        free = [a for a in rest if not any(a is not b and a[0] >= b[0] and a[1] >= b[1] and a[0] + a[2] <= b[0] + b[2] and a[1] + a[3] <= b[1] + b[3] for b in rest)]
    return out


def again(obj, matrix):
    other = bpy.data.objects.new(obj.name, obj.data)
    bpy.context.scene.collection.objects.link(other)
    if matrix is not None:
        other.matrix_world = matrix
    return other


def blender_matrix(m):
    from mathutils import Matrix
    turn = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)
    return Matrix((turn @ np.asarray(m, float) @ turn.T).tolist())


def light_scene(scene):
    if scene.objects.get('ground'):
        return
    bpy.ops.mesh.primitive_plane_add(size=30)
    ground = bpy.context.object
    ground.name = 'ground'
    m = bpy.data.materials.new('snow')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.42, 0.42, 0.5, 1)
    ground.data.materials.append(m)
    scene.world = bpy.data.worlds.new('world')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.42, 0.45, 0.62, 1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0.45
    for at, energy, size, colour in (((2.6, -3.2, 3.4), 190, 1.6, (1, 0.86, 0.7)), ((-3.2, -1.6, 2.2), 60, 2.5, (0.7, 0.8, 1)), ((-1.2, 3.2, 3), 150, 1.2, (1, 0.8, 0.85))):
        light = bpy.data.lights.new('light', 'AREA')
        light.energy, light.size, light.color = energy, size, colour
        o = bpy.data.objects.new('light', light)
        scene.collection.objects.link(o)
        o.location = at
        aim(o, (0, 0, 0.8))
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'


def aim(o, at):
    from mathutils import Vector
    o.rotation_euler = (Vector(at) - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler()


def shot(scene, turn, high, away, look, lens, size):
    """`turn` is the angle of the camera around the figure, with 0 at the front, and `look` is the height it looks at, or a place."""
    data = bpy.data.cameras.new('camera')
    camera = bpy.data.objects.new('camera', data)
    scene.collection.objects.link(camera)
    data.lens = lens
    data.sensor_fit = 'VERTICAL'
    data.sensor_height = 24
    centre = np.array(look if np.ndim(look) else (0, look, 0), float)
    p = centre + [np.sin(turn) * away, high, np.cos(turn) * away]
    camera.location = (p[0], -p[2], p[1])
    aim(camera, (centre[0], -centre[2], centre[1]))
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.image_settings.file_format = 'PNG'
    path = bpy.app.tempdir + 'shot.png'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(path, check_existing=False)
    pixels = np.array(image.pixels[:], dtype=np.float32).reshape(size[1], size[0], 4)
    bpy.data.images.remove(image)
    return pixels


def save_picture(path, pixels, quality=92):
    h, w = pixels.shape[:2]
    if pixels.shape[2] == 3:
        pixels = np.concatenate([pixels, np.ones((h, w, 1), np.float32)], -1)
    image = bpy.data.images.new('sheet', w, h, alpha=True)
    image.pixels.foreach_set(pixels.astype(np.float32).ravel())
    image.filepath_raw = str(path)
    image.file_format = 'JPEG' if str(path).endswith('jpg') else 'PNG'
    image.save()
