"""Backpack, shoulder bag and cup, and changes of the body shape. Works on the names of person2.py."""
import math,json,os
import numpy as np
import bpy
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree

def palm(hand,index,little):
    'a frame that is fixed to the palm, from three joints. The rigs of the avatars and of the clips turn their bones differently.'
    x=(index-hand).normalized();z=x.cross(little-hand).normalized();y=z.cross(x);M=Matrix((x,y,z)).transposed().to_4x4();M.translation=hand;return M
def blob(c,r,e=.35,nu=18,nv=9,bend=None):
    'a box with round edges: a superellipsoid'
    p=lambda v,k:math.copysign(abs(v)**k,v);vv=[];uv=[];ff=[]
    for j in range(nv+1):
        b=-math.pi/2+math.pi*j/nv
        for i in range(nu+1):
            a=2*math.pi*i/nu;q=np.array([p(math.cos(b),e)*p(math.cos(a),e),p(math.cos(b),e)*p(math.sin(a),e),p(math.sin(b),e)])
            x=np.array(c)+q*np.array(r);vv.append(bend(x,q) if bend else x);uv.append((.02+.46*(i/nu*2%1.0001),.02+.46*j/nv))
    for j in range(nv):
        for i in range(nu):a=j*(nu+1)+i;ff.append((a,a+1,a+nu+2,a+nu+1))
    return vv,ff,uv
def ribbon(pts,nrm,side,w,t):
    vv=[];uv=[];ff=[];d=0
    for k,(p,n,s) in enumerate(zip(pts,nrm,side)):
        if k:d+=np.linalg.norm(p-pts[k-1])
        for a,b in((-1,0),(1,0),(1,1),(-1,1)):vv.append(p+s*w/2*a+n*t*b);uv.append((.55+.1*(a+1)/2,.02+min(.95,d*1.1)))
    for k in range(len(pts)-1):
        for a in range(4):b=(a+1)%4;ff.append((k*4+a,k*4+b,k*4+4+b,k*4+4+a))
    return vv,ff,uv
def fabric(g):
    n=512;y,x=np.mgrid[0:n,0:n]/n;weave=np.sin(x*math.pi*180)*np.sin(y*math.pi*180);rs=np.random.RandomState(5);noise=g['blur'](rs.normal(size=(n,n)),3)
    c=.74+.05*weave+noise*.25
    for v in(.10,.26,.40):c=np.where((abs(y-v)<.004)&(x<.5),c*.6,c);c=np.where((abs(y-v-.012)<.002)&(x<.5),c*1.15,c)   # seams and a zip
    c=np.where(x>.75,.92,c);c=np.where((x>.75)&(y>.86),.25,c)   # cup, with a dark lid
    h=c;dx=(np.roll(h,-1,1)-np.roll(h,1,1))*3;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*3;nn=np.dstack([-dx,-dy,np.ones_like(dx)]);nn/=np.linalg.norm(nn,axis=2)[...,None]
    return g['image']('bag_c',np.dstack([c]*3)),g['image']('bag_n',nn*.5+.5,False)
def add(g):
    C,parts,S,neck,pel,near,newmesh,onemat,bind=[g[k] for k in('C','parts','S','neck','pel','near','newmesh','onemat','bind')]
    skip=C.get('noextras',[]);sc=S.x/.17
    # everything that a strap must lie on: the coat, and the body below it
    CV,cp=g['CV'],g['cp'];keep=[f for f in cp if max(g['sl'][i] for i in f)<.5];tree=BVHTree.FromPolygons(CV,keep)
    tex=fabric(g);mats={k:g['material'](k,*tex,(1,1,1),.8) for k in('pack','bag','cup')}
    cy=g['yc'];cz=S.z-.16*sc
    def out(o,d,far=.42):
        d=Vector(d).normalized();h=tree.ray_cast(Vector(o)+d*far,-d,far);return h[0] if h[0] else None
    made=[]
    def smooth(pts,k=2):
        pts=[np.array(p) for p in pts]
        for _ in range(k):pts=[pts[0]]+[(pts[i-1]+pts[i]*2+pts[i+1])/4 for i in range(1,len(pts)-1)]+[pts[-1]]
        return pts
    def strap(name,o,dirs,w,ws):
        q=[(out(o_,d),Vector(d).normalized()) for o_,d in zip(o,dirs)];q=[(p,d) for p,d in q if p]
        if len(q)<4:print('ACC',name,'no surface');return
        lift=[np.array(p+d*.007) for p,d in q];pts=smooth(lift);nr=[np.array(d) for _,d in q]
        for i,(p,(s,d)) in enumerate(zip(pts,q)):   # smoothing must not sink the strap into the coat
            low=(np.array(s)-p)@np.array(d)+.005
            if low>0:pts[i]=p+np.array(d)*low
        tan=[pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)] for i in range(len(pts))];sd=[np.cross(t,n) for t,n in zip(tan,nr)];sd=[s/max(1e-6,np.linalg.norm(s)) for s in sd]
        o_=newmesh(name,*ribbon(pts,nr,sd,w,.006));made.append((o_,name,ws or [near(Vector(v),6,'Arm|Head|Neck|Hand|Thigh|Calf') for v in o_['co']] if False else ws))
    def finish(o,name,ws=None):
        onemat(o,mats[name]);co=[v.co.copy() for v in o.data.vertices]
        b=__import__('bmesh').new();b.from_mesh(o.data);__import__('bmesh').ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(o.data);b.free()
        bind(o,ws or [near(v,6,'Arm|Head|Neck|Hand|Thigh|Calf|Foot') for v in co]);print('ACC',name,len(co))
    if 'pack' not in skip:
        w,h,d=.150*sc**.5,.205*sc**.5,.075*sc**.5;top=S.z+.005;zc=top-h
        ys=[(out((x,cy,z),(0,1,0)) or Vector((0,cy,0))).y for x in(-.08*sc,0,.08*sc) for z in(zc-h*.6,zc,zc+h*.6)];back=float(np.percentile(ys,70))
        o=newmesh('pack',*blob((0,back+d*.86,zc),(w,d,h),.42));finish(o,'pack',[{'Bip01 Spine2':.75,'Bip01 Spine1':.25}]*len(o.data.vertices))
        o=newmesh('pack',*blob((0,back+d*1.75,zc-h*.32),(w*.78,d*.42,h*.5),.45,14,7));finish(o,'pack',[{'Bip01 Spine2':.75,'Bip01 Spine1':.25}]*len(o.data.vertices))
        for s in(-1,1):
            q=[]
            for k in range(15):   # from the top of the pack over the shoulder and down to the ribs
                t=k/14;a=math.radians(62+(-28-62)*0-(62+38)*0+ (180-62+38)*t);x=s*(.072+.045*max(0,t-.45)/.55)*sc
                q.append(((x,cy,cz),(0,math.cos(a),math.sin(a))))
            for k in range(1,8):  # around the side, back to the pack
                t=k/8;a=math.radians(-90+150*t);q.append(((s*.03*sc,cy,cz-.095*sc-.03*sc*t),(s*math.cos(a),math.sin(a),0)))
            pts=[(out(o_,d),Vector(d).normalized()) for o_,d in q];pts=[(p,d) for p,d in pts if p]
            lift=smooth([np.array(p+d*.008) for p,d in pts],3)
            for i,(p,(s_,d_)) in enumerate(zip(lift,pts)):
                low=(np.array(s_)-p)@np.array(d_)+.004
                if low>0:lift[i]=p+np.array(d_)*low
            nr=[np.array(d_) for _,d_ in pts];tan=[lift[min(i+1,len(lift)-1)]-lift[max(i-1,0)] for i in range(len(lift))];sd=[np.cross(t,n) for t,n in zip(tan,nr)];sd=[v/max(1e-6,np.linalg.norm(v)) for v in sd]
            finish(newmesh('pack',*ribbon(lift,nr,sd,.045*sc**.5,.007)),'pack')
    if 'bag' not in skip:
        hip=Vector((.165*sc,cy+.05,pel.z+.03));sho=Vector((-.085*sc,cy,S.z+.05));mid=(hip+sho)/2;ax=(sho-hip).normalized();pts=[]
        for k in range(41):
            a=2*math.pi*k/40+math.pi;d=ax*math.cos(a)+Vector((0,1,0))*math.sin(a);p=out(mid,d,.62)
            if p and p.z>hip.z-.01:pts.append((p,d))
        lift=smooth([np.array(p+d*.008) for p,d in pts],3)
        for i,(p,(s_,d_)) in enumerate(zip(lift,pts)):
            low=(np.array(s_)-p)@np.array(d_)+.004
            if low>0:lift[i]=p+np.array(d_)*low
        nr=[np.array(d_) for _,d_ in pts];tan=[lift[min(i+1,len(lift)-1)]-lift[max(i-1,0)] for i in range(len(lift))];sd=[np.cross(t,n) for t,n in zip(tan,nr)];sd=[v/max(1e-6,np.linalg.norm(v)) for v in sd]
        finish(newmesh('bag',*ribbon(lift,nr,sd,.028*sc**.5,.005)),'bag')
        # the bag hangs at the hip, a little behind the arm
        dir_=Vector((.80,.60,0));p=out((0,cy,hip.z-.03),dir_) or hip;c=np.array(p+dir_*.035);R=math.atan2(dir_.y,dir_.x)
        def turnbag(x,q):v=x-c;ca,sa=math.cos(R),math.sin(R);return c+np.array([v[0]*ca-v[1]*sa,v[0]*sa+v[1]*ca,v[2]])
        finish(o:=newmesh('bag',*blob(c,(.042*sc**.5,.135*sc**.5,.095*sc**.5),.4,18,8,turnbag)),'bag',[{'Bip01 Pelvis':.7,'Bip01 Spine':.3}]*len(blob(c,(1,1,1),.4,18,8)[0]))
    f=f"{g['B']}/work/hold-{C['group']}.json"
    if 'cup' not in skip and os.path.exists(f):
        # the place of the cup was measured in the drinking pose, see hold.py
        H=json.load(open(f));Q=lambda n:g['AW']@g['arm'].data.bones['Bip01 '+H['side']+' '+n].head_local;M=palm(Q('Hand'),Q('Finger1'),Q('Finger4'));at=M@Vector(H['at']);up=(M.to_3x3()@Vector(H['up'])).normalized();u=up.orthogonal().normalized();v=up.cross(u);vv=[];uv=[];ff=[];N=12
        b=H['r']/.031
        prof=[(-.050,.0),(-.050,.027*b),(.045,.036*b),(.049,.039*b),(.057,.037*b),(.058,0)]
        for r,(z,rad) in enumerate(prof):
            for i in range(N+1):a=2*math.pi*i/N;vv.append(np.array(at+up*z*sc**.3+(u*math.cos(a)+v*math.sin(a))*rad*sc**.3));uv.append((.77+.2*i/N,[.02,.05,.82,.88,.94,.98][r]))
        for r in range(len(prof)-1):
            for i in range(N):a=r*(N+1)+i;ff.append((a,a+1,a+N+2,a+N+1))
        finish(newmesh('cup',vv,ff,uv),'cup',[{'Bip01 '+H['side']+' Hand':1}]*len(vv))
def shape(g):
    'a heavier body, another form of the head, and the height of the eyes'
    C,mesh,neck,pel,S=[g[k] for k in('C','mesh','neck','pel','S')];mw=mesh.matrix_world;inv=mw.inverted();eye=g['EYE'][0].copy();head=np.array(g['head'])
    girth=C.get('girth',0);hs=np.array(C.get('headshape',(1,1,1)));names={v.index:v.name for v in mesh.vertex_groups}
    lo,hi=pel.z-.16,S.z+.02;yc=g['yc']
    for v in mesh.data.vertices:
        w={names[q.group]:q.weight for q in v.groups};c=np.array(mw@v.co)
        if girth:
            t=sum(x for n,x in w.items() if n.startswith('Bip01 Spine') or n in('Bip01 Pelvis','Bip01 Spine'))+.55*sum(x for n,x in w.items() if n.endswith('Thigh'))
            b=max(0,min(1,(c[2]-lo)/.2))*max(0,min(1,(hi-c[2])/.3));b=b*b*(3-2*b);c[0]*=1+girth*.6*t*b;c[1]=yc+(c[1]-yc)*(1+girth*(1.25 if c[1]<yc else .5)*t*b)
        hw=w.get('Bip01 Head',0)
        if hw and (hs!=1).any():c=c+(head+(c-head)*hs-c)*hw
        v.co=inv@Vector(c)
    if (hs!=1).any():eye=Vector(head+(np.array(eye)-head)*hs)
    g['eyez']=eye.z
