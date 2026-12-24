# Takes the beanie out of the Rocketbox avatar Delivery_Male_01 (MIT). Coordinates are relative to the eye bone.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import avatar;from avatar import *
import bmesh
B=sys.argv[-1];os.makedirs(B+'/rb-hat',exist_ok=True);av='Delivery_Male_01';d=f'{B}/rb-{av}'
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=f'{d}/{av}.fbx',use_anim=False)
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE');me=next(o for o in bpy.data.objects if o.type=='MESH')
eye=next(arm.matrix_world@b.head_local for b in arm.data.bones if b.name.endswith(' LEye'));print('HX eye',eye[:])
# lower edge of the knit in the texture, from the centre outwards (u, v from the top)
curve=np.array([(0,.177),(.06,.189),(.12,.215),(.15,.235),(.175,.262),(.20,.30),(.225,.318),(.25,.338),(.30,.362),(.35,.371),(.5,.374)])
mi=[i for i,s in enumerate(me.material_slots) if 'head' in s.material.name][0]
b=bmesh.new();b.from_mesh(me.data);b.transform(me.matrix_world);L=b.loops.layers.uv[0]
kill=[]
for f in b.faces:
    u=np.mean([l[L].uv for l in f.loops],0);lim=np.interp(abs(u[0]-.5),curve[:,0],curve[:,1])
    if f.material_index!=mi or 1-u[1]>lim or f.calc_center_median().z<eye.z-.12:kill.append(f)
bmesh.ops.delete(b,geom=kill,context='FACES')
# keep the largest piece
seen=set();best=[]
for f in b.faces:
    if f in seen:continue
    st=[f];seen.add(f);part=[]
    while st:
        q=st.pop();part.append(q)
        for e in q.edges:
            for g in e.link_faces:
                if g not in seen:seen.add(g);st.append(g)
    if len(part)>len(best):best=part
best=set(best);bmesh.ops.delete(b,geom=[f for f in b.faces if f not in best],context='FACES');b.verts.index_update();b.verts.ensure_lookup_table()
V=np.array([v.co-eye for v in b.verts]);V[:,0]=np.array([v.co.x for v in b.verts])
F=[[l.vert.index for l in f.loops] for f in b.faces];UV=[[tuple(l[L].uv) for l in f.loops] for f in b.faces];rim=[v.index for v in b.verts if v.is_boundary]
print('HX verts',len(V),'faces',len(F),'rim',len(rim),V.min(0).round(3),V.max(0).round(3))
for i in sorted(rim,key=lambda i:math.atan2(V[i][0],-(V[i][1]-.077))):print('HX rim',V[i].round(3))
json=__import__('json');json.dump(dict(v=V.tolist(),f=F,uv=UV,rim=rim),open(B+'/rb-hat/beanie.json','w'))
for k in('color','normal'):
    i=bpy.data.images.load(f'{d}/m112_head_{k}.tga');w,h=i.size;a=np.empty(w*h*4,np.float32);i.pixels.foreach_get(a);a=a.reshape(h,w,4);np.save(f'{B}/rb-hat/{k}.npy',a[int(h*.6):])
    print('HX tex',w,h)
