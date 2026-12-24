# Finds the hand that holds the drink, and a place for a cup in it, in the space of the hand bone.
import sys,json;import bpy
from mathutils import Vector
B,group=sys.argv[sys.argv.index('--')+1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f'{B}/work/anim-{group}.glb')
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
print('H tracks',[(t.name) for t in arm.animation_data.nla_tracks],arm.animation_data.action);arm.animation_data.action=None
for t in arm.animation_data.nla_tracks:t.mute=not t.name.startswith('drink');t.is_solo=False
for f in(1,20,40,80,120):
    bpy.context.scene.frame_set(f);A=arm.matrix_world;J=lambda n:A@arm.pose.bones['Bip01 '+n].head
    print('H',group,f,*[(s,[round(v,2) for v in J(s+' Hand')]) for s in 'LR'])
import os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from accessories import palm
bpy.context.scene.frame_set(40);J=lambda n:A@arm.pose.bones['Bip01 '+n].head;A=arm.matrix_world;side='R' if J('R Hand').z>J('L Hand').z else 'L'
F=lambda n:J(f'{side} Finger{n}');M=palm(J(side+' Hand'),F('1'),F('4'));tip=(F('12')+F('22'))/2;c=((F('02')+tip)/2)*.84+F('2')*.16;I=M.inverted()
r=(F('02')-F('12')).length/2-.009
out=dict(side=side,at=list(I@c),up=list(I.to_3x3()@Vector((0,0,1))),r=r);print('H',out);json.dump(out,open(f'{B}/work/hold-{group}.json','w'))
