import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from avatar import *
B,group,avatar,sex=sys.argv[sys.argv.index('--')+1:][:4]
ADULT={'f':.923,'m':.895}[sex]
# name: recording, frames at 30 per second, degrees that the arms move away from the body
CLIPS={'walk_a':('walk_neutral_01',0,7),'walk_b':('walk_neutral_02',0,7),'walk_c':('walk_neutral_03',0,7),'walk_d':('walk_stroll_01',0,7),'walk_fast':('walk_fast_01',0,7),'walk_slow':('walk_slow_01',0,7),'walk_b_slow':('walk_slow_02',0,7),
'idle_a':('idle_neutral_01',150,8),'idle_b':('idle_waiting_01',450,6),'idle_c':('idle_neutral_05',450,8),'idle_d':('idle_neutral_04',450,8),
'fidget_a':('idle_touch_face_01',0,6),'fidget_b':('idle_look_around_03',0,6),
'talk_a':('gestic_talk_neutral_01',450,5),'talk_b':('gestic_talk_relaxed_01',450,5),'talk_c':('gestic_talk_neutral_03',450,5),
'listen_a':('gestic_listen_neutral_01',450,5),'listen_b':('gestic_listen_relaxed_01',450,5),
'drink':('drink_idle',150,5),'drink_b':('drink_drinking',300,5),
'sit':('sit_chair_idle_neutral_01',150,3),'sit_b':('sit_chair_idle_neutral_02',540,3),'sit_c':('sit_chair_idle_relaxed_01',540,3),
'dine_a':('sit_table_idle_neutral_01',540,3),'dine_b':('sit_table_gestic_thoughtful',360,3),'dine_c':('sit_table_idle_look_around',0,3),
'serve':('work_table',360,4)}
# there are few children, so they need fewer clips
if group in('girls','boys'):CLIPS={k:v for k,v in CLIPS.items() if not k.startswith(('dine','listen')) and k not in('drink_b','idle_d','sit_c','talk_c','walk_d')}
# this recording of the men is from a higher chair
if group=='men':del CLIPS['sit_c']
arm,mesh=load_avatar(B,avatar);bpy.data.objects.remove(mesh);sc=bpy.context.scene
AW=arm.matrix_world.copy();bones=[b.name for b in arm.data.bones];par={b.name:b.parent.name if b.parent else None for b in arm.data.bones}
rest={b.name:b.matrix_local.copy() for b in arm.data.bones};ratio=AW.translation.z/ADULT
sub={}
for b in bones:
    p=b
    while p:sub.setdefault(p,[]).append(b);p=par[p]
def turn(M,b,axis,deg):
    'turn a bone and all below it around its joint, in world space'
    R=Matrix.Rotation(math.radians(deg),4,axis);c=M[b].translation.copy();T=Matrix.Translation(c)@R@Matrix.Translation(-c)
    for k in sub['Bip01 '+b if not b.startswith('Bip01') else b]:M[k]=T@M[k]
def T(M,b,axis,deg):turn(M,'Bip01 '+b,axis,deg)
X,Y,Z=Vector((1,0,0)),Vector((0,1,0)),Vector((0,0,1))
restW={b:AW@rest[b] for b in bones}
low=lambda M:min(M['Bip01 '+s+' '+j].translation.z-restW['Bip01 '+s+' '+j].translation.z for s in 'LR' for j in('Foot','Toe0'))
def sample(file):
    old=set(bpy.data.objects);bpy.ops.import_scene.fbx(filepath=f'{B}/rb-anims/{sex}_{file}.max.fbx');new=set(bpy.data.objects)-old;src=next(o for o in new if o.type=='ARMATURE')
    a,b=map(int,src.animation_data.action.frame_range);F=[]
    arm.matrix_world=AW
    for f in range(a,b+1):
        sc.frame_set(f);SW=src.matrix_world;d=SW.translation.copy()*ratio
        M={}
        Rr=SW.to_quaternion().to_matrix().to_4x4()
        for n in bones:   # rotations from the recording, bone lengths from this skeleton
            q=(SW@src.pose.bones[n].matrix).to_quaternion() if n in src.pose.bones else None
            if par[n] is None:t=d
            else:
                l=rest[par[n]].inverted()@rest[n];t=M[par[n]]@l.translation
                if q is None:q=(M[par[n]]@l).to_quaternion()
            M[n]=Matrix.LocRotScale(t,q,AW.to_scale())
        F.append(M)
    for o in new:bpy.data.objects.remove(o)
    return F
def lerp(A,C,t):
    out={}
    for n in bones:
        a,ra,s=A[n].decompose();c,rc,_=C[n].decompose();out[n]=(ra.slerp(rc,t),a.lerp(c,t),s)
    M={}
    for n in bones:
        q,t_,s=out[n]
        if par[n]:t_=M[par[n]]@(rest[par[n]].inverted()@rest[n]).translation
        M[n]=Matrix.LocRotScale(t_,q,s)
    return M
root='Bip01 Pelvis';info={}
arm.animation_data_create()
def write(name,F,step):
    'the object carries the hips, as in the first samples'
    arm.animation_data.action=bpy.data.actions.new(name);n=len(F)
    idx=list(range(0,n-1,step))+[n-1]
    arm.rotation_mode='QUATERNION';prev={}
    for i in idx:
        M=F[i];fr=1+i
        OW=M[root]@rest[root].inverted();l,q,s=OW.decompose();arm.location=l
        if 'o' in prev and prev['o'].dot(q)<0:q.negate()
        prev['o']=q.copy();arm.rotation_quaternion=q
        arm.keyframe_insert('location',frame=fr);arm.keyframe_insert('rotation_quaternion',frame=fr)
        for b in bones:
            if b==root:continue
            pb=arm.pose.bones[b];pb.rotation_mode='QUATERNION';lo=(rest[par[b]].inverted()@rest[b]).inverted()@(M[par[b]].inverted()@M[b]);q=lo.to_quaternion()
            if b in prev and prev[b].dot(q)<0:q.negate()
            prev[b]=q.copy();pb.rotation_quaternion=q;pb.keyframe_insert('rotation_quaternion',frame=fr)
    t=arm.animation_data.nla_tracks.new();t.name=name;t.strips.new(name,1,arm.animation_data.action);arm.animation_data.action=None
    info[name]['duration']=round((n-1)/30,4);print('CLIP',group,name,info[name])
idle0=None
for name,(file,most,wide) in CLIPS.items():
    F=sample(file);info[name]={'speed':0,'loop':True}
    if name.startswith('walk'):
        n=len(F)-1;D=F[-1][root].translation-F[0][root].translation;info[name]['speed']=round(Vector((D.x,D.y,0)).length/(n/30),3);c=F[0][root].translation.copy();mean=sum(((F[i][root].translation-D*i/n) for i in range(n)),Vector())/n
        for i,M in enumerate(F):
            o=Vector((-mean.x-D.x*i/n,-mean.y-D.y*i/n,0))
            for b in bones:M[b].translation+=o
        F[-1]={b:F[0][b].copy() for b in bones}
    else:
        N=min(most or len(F),len(F)-40);K=18;best=None
        for a in range(K,len(F)-N,6):
            e=sum((F[a][b].to_quaternion().rotation_difference(F[a+N][b].to_quaternion()).angle%6.283) if False else 1-abs(F[a][b].to_quaternion().dot(F[a+N][b].to_quaternion())) for b in bones if 'Finger' not in b)+(F[a][root].translation-F[a+N][root].translation).length
            if best is None or e<best[0]:best=(e,a)
        a=best[1];G=[]
        for i in range(N):
            if i<N-K:G.append({b:F[a+i][b].copy() for b in bones})
            else:
                w=(i-(N-K))/K;w=w*w*(3-2*w);G.append(lerp(F[a+i],F[a+i-N],w))
        G.append({b:G[0][b].copy() for b in bones});F=G
        mx=sum((M[root].translation for M in F),Vector())/len(F)
        if not name.startswith(('sit','dine')):
            for M in F:
                for b in bones:M[b].translation-=Vector((mx.x,mx.y,0))
    for M in F:
        for s,g in(('L',-1),('R',1)):T(M,f'{s} UpperArm',Y,g*wide)
    dz=min(low(M) for M in F)
    for M in F:
        for b in bones:M[b].translation.z-=dz
    if name.startswith(('sit','dine')):info[name]['seat_height']=round(F[0]['Bip01 L Thigh'].translation.z-.07*ratio,3)
    if name=='idle_a':idle0={b:F[0][b].copy() for b in bones}
    write(name,F,1 if name.startswith('walk') else 3 if len(F)>240 else 2)
# ---------- skating, made by hand: a long glide on each leg in turn
N=78;F=[]
for i in range(N+1):
    ph=2*math.pi*i/N;M={b:restW[b].copy() for b in bones};s=math.sin(ph)
    lean=16+2*math.cos(2*ph)
    # bring the arms down from the rest pose, slightly out, with a counter swing
    for sd,g in(('L',-1),('R',1)):
        sw=s*(1 if sd=='L' else -1)
        T(M,f'{sd} UpperArm',Y,-g*13) ; T(M,f'{sd} UpperArm',X,18*sw-4);T(M,f'{sd} Forearm',X,-24-8*sw)
    T(M,'Spine',X,lean*.45);T(M,'Spine1',X,lean*.35);T(M,'Spine2',X,lean*.2);T(M,'Neck',X,-lean*.45);T(M,'Head',X,-lean*.35)
    T(M,'Spine',Z,7*s);T(M,'Head',Z,-5*s);T(M,'Spine1',Y,3*s)
    for sd,g in(('L',1),('R',-1)):
        c=s*g   # +1: this leg glides, -1: it has just pushed off
        push=max(0,-c)**1.3;gl=max(0,c);rec=max(0,math.cos(ph)*-g)*(1-push)
        th=-26-6*gl+30*push;kn=44+6*gl-22*push+18*rec
        T(M,f'{sd} Thigh',X,th);T(M,f'{sd} Calf',X,kn);T(M,f'{sd} Foot',X,-(th+kn)+16*push)
        T(M,f'{sd} Thigh',Y,-g*(17*push-3*gl));T(M,f'{sd} Thigh',Z,g*(9+17*push))
        T(M,f'{sd} Foot',Y,g*(9*push-2*gl))
    sup={sd:min(M[f'Bip01 {sd} {j}'].translation.z-restW[f'Bip01 {sd} {j}'].translation.z for j in('Foot','Toe0')) for sd in 'LR'}
    dz=min(sup.values())
    for b in bones:M[b].translation+=Vector((.055*s*ratio,0,-dz))
    F.append(M)
F[-1]={b:F[0][b].copy() for b in bones};info['skate']={'speed':round(2.4*ratio,2),'loop':True};write('skate',F,2)
json.dump(info,open(f'{B}/work/anim-{group}.json','w'))
for o in bpy.data.objects:o.select_set(True)
arm.matrix_world=AW
bpy.ops.export_scene.gltf(filepath=f'{B}/work/anim-{group}.glb',export_format='GLB',export_animation_mode='NLA_TRACKS',export_yup=True,export_force_sampling=False,export_optimize_animation_size=False)
print('WROTE',os.path.getsize(f'{B}/work/anim-{group}.glb'))
