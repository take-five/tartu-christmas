import bpy,re,glob,math,os
import numpy as np
from mathutils import Vector,Matrix,Quaternion
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
EYE=[None]
KILL=re.compile(r'Bip0\d (REye|LEye|M[A-Z]|L[MEC][a-z]+[A-Z]|R[MEC][a-z]+[A-Z]|.*(Mouth|Brow|Eyelid|Cheek|Lip|Nose|Tongue|Jaw|Eye|Caninus|Masseter|Blink))')
def load_avatar(B,av):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.scene.render.fps=30
    d=f'{B}/rb-{av}';bpy.ops.import_scene.fbx(filepath=f'{d}/{av}.fbx',use_anim=False)
    arm=next(o for o in bpy.data.objects if o.type=='ARMATURE');mesh=next(o for o in bpy.data.objects if o.type=='MESH')
    for o in list(bpy.data.objects):
        if o not in(arm,mesh):bpy.data.objects.remove(o)
    headn=next(b.name for b in arm.data.bones if b.name.endswith(' Head'))
    face=[b.name for b in arm.data.bones if KILL.match(b.name) and any(p.name==headn for p in b.parent_recursive)]
    EYE[0]=next(arm.matrix_world@b.head_local for b in arm.data.bones if b.name.endswith(' LEye'))
    hg=mesh.vertex_groups[headn].index;fi={mesh.vertex_groups[n].index for n in face if n in mesh.vertex_groups}
    # the two lip bones stay in the skeleton, but nothing is bound to them
    fi|={g.index for g in mesh.vertex_groups if g.name.endswith('pperlip')}
    for v in mesh.data.vertices:
        w=sum(g.weight for g in v.groups if g.group in fi or g.group==hg)
        if w:mesh.vertex_groups[headn].add([v.index],w,'REPLACE')
    for i in sorted(fi,reverse=True):mesh.vertex_groups.remove(mesh.vertex_groups[i])
    bpy.context.view_layer.objects.active=arm;bpy.ops.object.mode_set(mode='EDIT')
    for n in face:arm.data.edit_bones.remove(arm.data.edit_bones[n])
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in arm.data.bones:b.name='Bip01'+b.name[5:]
    for g in mesh.vertex_groups:g.name='Bip01'+g.name[5:]
    arm.name='Bip01'
    return arm,mesh
