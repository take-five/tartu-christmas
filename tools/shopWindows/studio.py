"""Helpers for the pictures of shops: models, simple forms, shop dummies, guests, and the camera.

A picture shows a strip of a shop from the street. x goes to the right, y into the shop and z up, in metres.
"""
import math
import pathlib
import random

import bpy
from mathutils import Matrix, Vector

UP = Vector((0, 0, 1))


class Studio:
    def __init__(self, models, people, seed):
        self.models, self.people = pathlib.Path(models), pathlib.Path(people)
        self.random = random.Random(seed)
        self.templates, self.colours = {}, {}
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = bpy.context.scene
        self.store = bpy.data.collections.new("store")
        self.shown = self.scene.collection

    # Materials

    def paint(self, colour, rough=0.6, metal=0.0, glow=0.0, clear=0.0):
        key = (colour, rough, metal, glow, clear)
        if key in self.colours:
            return self.colours[key]
        m = bpy.data.materials.new(str(key))
        m.use_nodes = True
        node = m.node_tree.nodes["Principled BSDF"]
        value = linear(colour)
        node.inputs["Base Color"].default_value = value
        node.inputs["Roughness"].default_value = rough
        node.inputs["Metallic"].default_value = metal
        node.inputs["Transmission Weight"].default_value = clear
        if glow:
            node.inputs["Emission Color"].default_value = value
            node.inputs["Emission Strength"].default_value = glow
        self.colours[key] = m
        return m

    # Forms

    def add(self, mesh, matrix, material=None, smooth=False):
        o = bpy.data.objects.new("part", mesh)
        self.shown.objects.link(o)
        o.matrix_world = matrix
        if material:
            mesh.materials.clear()
            mesh.materials.append(material)
        if smooth:
            for p in mesh.polygons:
                p.use_smooth = True
        return o

    def box(self, x, y, z, w, d, h, material, turn=0.0, tilt=0.0, soft=0.004):
        """`x`, `y` is the middle and `z` the lower side."""
        mesh = bpy.data.meshes.new("box")
        a, b, c = w / 2, d / 2, h
        p = [(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0), (-a, -b, c), (a, -b, c), (a, b, c), (-a, b, c)]
        mesh.from_pydata(p, [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
        o = self.add(mesh, Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(tilt, 4, "X"), material)
        if soft and min(w, d, h) > soft * 3:
            bevel = o.modifiers.new("soft", "BEVEL")
            bevel.width, bevel.segments = soft, 2
        return o

    def turned(self, x, y, z, outline, material, parts=28, tilt=0.0, turn=0.0):
        """A round form from its outline [(radius, height), ...]."""
        points, faces = [], []
        for r, h in outline:
            points += [(r * math.cos(2 * math.pi * k / parts), r * math.sin(2 * math.pi * k / parts), h) for k in range(parts)]
        for i in range(len(outline) - 1):
            for k in range(parts):
                a, b = i * parts + k, i * parts + (k + 1) % parts
                faces.append((a, b, b + parts, a + parts))
        mesh = bpy.data.meshes.new("turned")
        mesh.from_pydata(points, [], faces)
        return self.add(mesh, Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(tilt, 4, "Y"), material, smooth=True)

    def ball(self, x, y, z, r, material, squash=1.0):
        steps = 12
        return self.turned(x, y, z, [(max(1e-4, r * math.sin(math.pi * k / steps)), -r * squash * math.cos(math.pi * k / steps)) for k in range(steps + 1)], material)

    def stick(self, a, b, r, material):
        a, b = Vector(a), Vector(b)
        o = self.turned(0, 0, 0, [(1e-4, 0), (r, 0), (r, (b - a).length), (1e-4, (b - a).length)], material, parts=10)
        o.matrix_world = Matrix.Translation(a) @ UP.rotation_difference(b - a).to_matrix().to_4x4()
        return o

    def flat(self, x, y, z, points, material, thick=0.01, turn=0.0, lean=0.0):
        """An outline in the plane of the window, `thick` metres deep."""
        curve = bpy.data.curves.new("flat", "CURVE")
        curve.dimensions, curve.fill_mode, curve.extrude, curve.bevel_depth = "2D", "BOTH", thick / 2, min(0.002, thick / 4)
        line = curve.splines.new("POLY")
        line.points.add(len(points) - 1)
        for p, (u, v) in zip(line.points, points):
            p.co = (u, v, 0, 1)
        line.use_cyclic_u = True
        return self.add(curve, Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(math.pi / 2 - lean, 4, "X"), material)

    def text(self, x, y, z, words, size, material, turn=0.0, lean=0.0):
        curve = bpy.data.curves.new("text", "FONT")
        curve.body, curve.size, curve.align_x, curve.extrude = words, size, "CENTER", 0.0015
        curve.materials.append(material)
        return self.add(curve, Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(math.pi / 2 - lean, 4, "X"))

    # Models

    def template(self, name):
        if name not in self.templates:
            before = set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=str(self.models / name / f"{name}.gltf"))
            bpy.context.view_layer.update()
            new = [o for o in bpy.data.objects if o not in before]
            parts = [(o.name, o.data, o.matrix_world.copy()) for o in new if o.type == "MESH"]
            for o in new:
                bpy.data.objects.remove(o)
            self.templates[name] = parts
        return self.templates[name]

    def put(self, name, x, y, z=0.0, height=None, width=None, turn=0.0, only=None, tilt=None, tint=None):
        """A model with the middle of its foot at a place. `only` is a part of the names of the pieces to use."""
        parts = [p for p in self.template(name) if not only or only in p[0]]
        return self.place(parts, x, y, z, height, width, turn, tilt, tint)

    def place(self, parts, x, y, z=0.0, height=None, width=None, turn=0.0, tilt=None, tint=None):
        corners = [m @ v.co for _, mesh, m in parts for v in mesh.vertices]
        low, high = [Vector([f(p[k] for p in corners) for k in range(3)]) for f in (min, max)]
        size = high - low
        scale = height / size.z if height else width / size.x if width else 1
        foot = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
        move = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ (tilt or Matrix()) @ Matrix.Scale(scale, 4) @ Matrix.Translation(-foot)
        out = []
        for _, mesh, m in parts:
            o = bpy.data.objects.new("model", mesh)
            self.shown.objects.link(o)
            o.matrix_world = move @ m
            if tint:
                for slot in o.material_slots:
                    slot.link = "OBJECT"
                    slot.material = tint
            out.append(o)
        return out

    # People

    def figure(self, source, pose, colours=None, hide=()):
        """A person of tools/people as one still mesh, for `place`. `pose` turns bones: [(bone, axis, degrees)]."""
        before = set(bpy.data.objects)
        path = self.people / source
        if path.suffix == ".fbx":
            bpy.ops.import_scene.fbx(filepath=str(path))
        else:
            bpy.ops.import_scene.gltf(filepath=str(path))
        new = [o for o in bpy.data.objects if o not in before]
        rig = next(o for o in new if o.type == "ARMATURE")
        rig.animation_data_clear()
        for bone in rig.pose.bones:
            bone.matrix_basis = Matrix()
        bpy.context.view_layer.update()
        for name, axis, angle in pose:
            bone = next(b for b in rig.pose.bones if b.name[5:] == f" {name}")
            world = rig.matrix_world @ bone.matrix
            head = world.translation
            turn = Matrix.Translation(head) @ Matrix.Rotation(math.radians(angle), 4, axis) @ Matrix.Translation(-head)
            bone.matrix = rig.matrix_world.inverted() @ turn @ world
            bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        parts = []
        for o in new:
            if o.type != "MESH" or not o.data.materials:
                continue
            mesh = bpy.data.meshes.new_from_object(o.evaluated_get(graph), depsgraph=graph)
            self.dress(mesh, colours or {}, hide)
            parts.append((o.name, mesh, o.matrix_world.copy()))
        for o in new:
            bpy.data.objects.remove(o)
        return parts

    def dress(self, mesh, colours, hide):
        """Takes away the faces of the materials in `hide` and gives others a colour, over the grey picture of the cloth."""
        names = [m.name.split(".")[0] for m in mesh.materials]
        gone = {i for i, n in enumerate(names) if n in hide}
        if gone:
            import bmesh
            b = bmesh.new()
            b.from_mesh(mesh)
            bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index in gone], context="FACES")
            b.to_mesh(mesh)
            b.free()
        for i, name in enumerate(names):
            if name not in colours:
                continue
            colour = colours[name]
            if isinstance(colour, bpy.types.Material):
                mesh.materials[i] = colour
                continue
            m = mesh.materials[i].copy()
            tree = m.node_tree
            node = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
            entry = node.inputs["Base Color"]
            if entry.links:
                mix = tree.nodes.new("ShaderNodeMix")
                mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
                mix.inputs[0].default_value = 1
                source = entry.links[0].from_socket
                tree.links.new(source, mix.inputs[6])
                mix.inputs[7].default_value = [min(1, v * 1.5) for v in linear(colour)[:3]] + [1]
                tree.links.new(mix.outputs[2], entry)
            else:
                entry.default_value = linear(colour)
            mesh.materials[i] = m

    # Picture

    def light(self, x, y, z, size, power, colour="#ffffff", aim=(0, 0, 0)):
        lamp = bpy.data.lights.new("lamp", "AREA")
        lamp.size, lamp.energy, lamp.color = size, power, linear(colour)[:3]
        o = bpy.data.objects.new("lamp", lamp)
        self.shown.objects.link(o)
        o.location = (x, y, z)
        o.rotation_euler = (Vector(aim) - Vector((x, y, z))).to_track_quat("-Z", "Y").to_euler()

    def picture(self, path, width, height, low, pixels, tilt=0.0, clear=True, samples=64, sky=0.35, floor=True):
        """`low` is the height of the lower edge at y = 0. With `clear` the background is transparent, and the floor only takes shadows."""
        scene = self.scene
        world = bpy.data.worlds.new("world")
        scene.world = world
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs[0].default_value = (1, 0.97, 0.92, 1)
        world.node_tree.nodes["Background"].inputs[1].default_value = sky
        if clear and floor:
            mesh = bpy.data.meshes.new("floor")
            mesh.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)])
            self.add(mesh, Matrix.Translation((0, 0, -0.001)), self.paint("#808080")).is_shadow_catcher = True
        camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
        self.shown.objects.link(camera)
        camera.data.type, camera.data.ortho_scale, camera.data.clip_end = "ORTHO", max(width, height), 60
        t = math.radians(tilt)
        up, back = Vector((0, math.sin(t), math.cos(t))), Vector((0, -math.cos(t), math.sin(t)))
        camera.location = up * (low + height / 2) + back * 20
        camera.rotation_euler = (math.pi / 2 - t, 0, 0)
        scene.camera = camera
        render = scene.render
        render.engine = "CYCLES"
        cycles = bpy.context.preferences.addons["cycles"].preferences
        cycles.compute_device_type = "METAL"
        cycles.get_devices()
        for device in cycles.devices:
            device.use = device.type == "METAL"
        scene.cycles.device, scene.cycles.samples, scene.cycles.use_denoising = "GPU", samples, True
        scene.cycles.max_bounces, scene.cycles.transparent_max_bounces = 5, 24
        render.film_transparent = clear
        render.resolution_x, render.resolution_y = pixels
        render.image_settings.color_mode = "RGBA" if clear else "RGB"
        scene.view_settings.view_transform = "Standard"
        render.filepath = str(path)
        bpy.ops.render.render(write_still=True)


def linear(colour):
    values = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values] + [1]
