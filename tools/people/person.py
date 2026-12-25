import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from avatar import *
import accessories
import bmesh
B,pid=sys.argv[sys.argv.index('--')+1:][:2]
C=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'people.json')))[pid];av=C['avatar']
arm,mesh=load_avatar(B,av);ctx=bpy.context
rgb=lambda h:np.array([int(h[i:i+2],16)/255 for i in(0,2,4)])
lin=lambda c:[float(x)**2.2 for x in c]
AW=arm.matrix_world.copy();J=lambda s:AW@arm.data.bones['Bip01 '+s].head_local
S,E_,H,pel,knee,neck,head,foot=J('L UpperArm'),J('L Forearm'),J('L Hand'),J('Pelvis'),J('L Calf'),J('Neck'),J('Head'),J('L Foot')
mw=mesh.matrix_world.copy();P=np.array([mw@v.co for v in mesh.data.vertices])
W=[{mesh.vertex_groups[g.group].name:g.weight for g in v.groups} for v in mesh.data.vertices]
wsum=lambda rx:np.array([sum(w for n,w in q.items() if re.search(rx,n)) for q in W])
hand=wsum('Hand|Finger');armw=wsum('UpperArm|Forearm|Hand|Finger');headw=wsum('Head');legw=wsum('Thigh|Calf|Foot|Toe')
wsum_p=wsum('Pelvis')
kinds=[]
for s in mesh.material_slots:
    n=s.material.name.split('.')[0].lower();kinds.append('glasses' if 'glass' in n or 'stet' in n else 'opacity' if 'opac' in n else 'head' if 'head' in n else 'body')
kind=[kinds[p.material_index] for p in mesh.data.polygons];polys=[tuple(p.vertices) for p in mesh.data.polygons]
uvl=mesh.data.uv_layers[0].data;LU=[[tuple(uvl[l].uv) for l in p.loop_indices] for p in mesh.data.polygons]
print('SRC',pid,av,'S',S[:],'H',H[:],'neck',round(neck.z,3),'head',round(head.z,3),'top',P[:,2].max().round(3))
# ---------- images
def arr(path,n):
    i=bpy.data.images.load(path);i.scale(n,n);a=np.empty(n*n*4,np.float32);i.pixels.foreach_get(a);bpy.data.images.remove(i);return a.reshape(n,n,4)
def tex(suffix,n):
    f=[x for x in sorted(glob.glob(f'{B}/rb-{av}/*.tga')) if x.endswith(suffix+'.tga')];return arr(f[0],n) if f else None
def raster(tris,n):
    m=np.zeros((n,n),bool)
    for t in tris:
        t=np.array(t)*n;lo=np.floor(t.min(0)-1).astype(int).clip(0,n-1);hi=np.ceil(t.max(0)+1).astype(int).clip(0,n-1)
        y,x=np.mgrid[lo[1]:hi[1]+1,lo[0]:hi[0]+1]+.5;a,b,c=t;d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9:continue
        u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/d;v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/d
        m[lo[1]:hi[1]+1,lo[0]:hi[0]+1]|=(u>-.06)&(v>-.06)&(u+v<1.06)
    for _ in range(3):m=m|np.roll(m,1,0)|np.roll(m,-1,0)|np.roll(m,1,1)|np.roll(m,-1,1)
    return m
def blur(a,k):
    for ax in(0,1):
        c=np.cumsum(np.concatenate([np.repeat(np.take(a,[0],ax),k,ax),a,np.repeat(np.take(a,[-1],ax),k+1,ax)],ax),ax);n=a.shape[ax]
        a=(np.take(c,range(2*k,2*k+n),ax)-np.take(c,range(0,n),ax))/(2*k)
    return a
def image(name,a,srgb=True):
    h,w=a.shape[:2]
    if a.shape[2]==3:a=np.dstack([a,np.ones((h,w))])
    i=bpy.data.images.new(name,w,h,alpha=True);i.colorspace_settings.name='sRGB' if srgb else 'Non-Color';i.pixels.foreach_set(a.astype(np.float32).clip(0,1).ravel());i.file_format='PNG';i.pack();return i
def material(name,col,nrm,tint=(1,1,1),rough=.85,alpha=False,strength=1):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF'];p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=0
    x=t.nodes.new('ShaderNodeTexImage');x.image=col
    t.links.new(x.outputs[0],p.inputs['Base Color'])
    if alpha:t.links.new(x.outputs[1],p.inputs['Alpha'])
    y=t.nodes.new('ShaderNodeTexImage');y.image=nrm;q=t.nodes.new('ShaderNodeNormalMap');q.inputs['Strength'].default_value=strength;t.links.new(y.outputs[0],q.inputs['Color']);t.links.new(q.outputs[0],p.inputs['Normal'])
    m['tint']=[float(v) for v in tint];return m
bn=1024
bc,bnr,hc,hn=tex('body_color',bn) if tex('body_color',8) is not None else tex('body_color_blue',bn),tex('body_normal',bn),tex('head_color',1024),tex('head_normal',1024)
op=tex('opacity_color',512) if 'opacity' in kinds else None
def paint(a,mask,colour,contrast=.6,flat=False):
    l=a[...,:3]@np.array([.3,.59,.11]);mu=l[mask].mean() if mask.any() else .5
    r=1+(l-blur(l,24))/max(.12,mu)*contrast if flat else (l/max(mu,.03))**contrast
    a[mask,:3]=(np.asarray(colour)[None,:]*np.clip(r,.35,1.8)[mask][:,None]).clip(0,1)
def tris_where(k,fn):
    out=[]
    for i,p in enumerate(polys):
        if kind[i]==k and fn(p):
            u=LU[i];out+=[(u[0],u[j],u[j+1]) for j in range(1,len(u)-1)]
    return out
wrist=H+(E_-H)*.35
wr2=H+(E_-H)*.10
cuffk=np.array([(hand[i]>.3) or (armw[i]>.6 and abs(P[i][0])>wr2.x) for i in range(len(P))])
nearhand=np.array([(hand[i]>.05) or (armw[i]>.6 and abs(P[i][0])>wrist.x) for i in range(len(P))])
GREY=.8
colours={}
bootz=C.get('bootz',.12)
def leg(p):return all(P[i][2]<pel.z+.16 for i in p) and max(armw[i] for i in p)<.2
def glove(p):return any(nearhand[i] for i in p)
def shoe(p):return np.mean([P[i][2] for i in p])<bootz and not glove(p)
def neutral(name,fn,given,contrast,flat=False):
    'grey cloth that takes its colour from the person who wears it'
    m=raster(tris_where('body',fn),bn);own=np.median(bc[m][:,:3],0) if m.any() else np.array([.1,.1,.1])
    colours[name]=[float(v) for v in (rgb(given) if given else np.clip(own/GREY,0,1))];paint(bc,m,(GREY,)*3,contrast,flat)
bc0=bc.copy()
neutral('trousers',lambda p:leg(p) and not shoe(p) and not glove(p),C.get('trousers'),C.get('trcontrast',.7 if C.get('trousers') else 1))
neutral('shoes',shoe,C.get('boots'),.6)
neutral('gloves',glove,C.get('gloves'),.5,True)
part=['skin' if k=='head' else 'hair' if k=='opacity' else 'glasses' if k=='glasses' else 'gloves' if glove(p) else 'shoes' if shoe(p) else 'trousers' for k,p in zip(kind,polys)]
tail=[]
# hair painted on the head: outside the face, and nearer to the colour of the hair than to the skin
hm=np.zeros(hc.shape[:2])
if C.get('hairpaint',True):
    n=hc.shape[0];v,u=np.mgrid[0:n,0:n]/n
    lum=lambda a:a[...,:3]@np.array([.3,.59,.11])
    hz=(v>.70)&((u<.24)|(u>.76))&(lum(hc)>.004);sk=(abs(u-.5)<.12)&(v>.60)&(v<.66)
    ho=np.median(hc[hz][:,:3],0);so=np.median(hc[sk][:,:3],0);ax_=ho-so;t=((hc[...,:3]-so)@ax_)/(ax_@ax_)
    d=np.sqrt(((u-.5)/.155)**2+((v-.70)/.15)**2);out=np.clip((d-.92)/.16,0,1);low=np.clip((v-.47-.15*np.clip((.31-abs(u-.5))/.04,0,1))/.06,0,1)
    m=np.clip((blur(t[...,None],2)[...,0]-.22)/.4,0,1)
    sure=np.clip((abs(u-.5)-.27)/.03,0,1)*np.clip((v-.62)/.04,0,1)
    if not C.get('balding'):sure=np.maximum(sure,np.clip((v-.93)/.02,0,1))
    if C.get('blond'):sure=np.maximum(sure,np.clip((abs(u-.5)-.17)/.03,0,1)*np.clip((v-.80)/.03,0,1))
    hm=np.maximum(m,sure)*out*low
    if C.get('headscarf'):
        ho=np.median(hc[(v>.55)&(u<.12)&(lum(hc)>.02)][:,:3],0);q=hc[...,:3]/np.maximum(lum(hc)[...,None],.02);qa,qs=ho/lum(ho),so/lum(so);hm=np.clip((((q-qs)@(qa-qs))/((qa-qs)@(qa-qs))-.35)/.3,0,1)*np.clip((np.sqrt(((u-.5)/.17)**2+((v-.68)/.17)**2)-.92)/.16,0,1)*(1-raster([(LU[i][0],LU[i][j],LU[i][j+1]) for i in range(len(polys)) if kind[i]=='head' and any(max(q[0] for q in LU[i])<a and max(q[1] for q in LU[i])<b for a,b in((.125,.37),(.32,.18))) for j in range(1,len(LU[i])-1)],n));hz=hm>.9
    # pony tails and buns are islands of their own below the face
    par0={}
    def r0(a):
        while par0.setdefault(a,a)!=a:a=par0[a]
        return a
    k0=lambda t:(round(t[0]*2048),round(t[1]*2048));hp=[i for i in range(len(polys)) if kind[i]=='head']
    for i in hp:
        for t_ in LU[i][1:]:par0[r0(k0(t_))]=r0(k0(LU[i][0]))
    size={}
    for i in hp:size[r0(k0(LU[i][0]))]=size.get(r0(k0(LU[i][0])),0)+1
    face_=max(size,key=size.get);tail=[] if C.get('headscarf') else [i for i in hp if r0(k0(LU[i][0]))!=face_ and np.mean([q[0] for q in LU[i]])>.42 and np.mean([q[1] for q in LU[i]])<.45]
    if tail:hm=np.maximum(hm,raster([(LU[i][0],LU[i][j],LU[i][j+1]) for i in tail for j in range(1,len(LU[i])-1)],n)*1.0)
    if C.get('hatcurve'):   # the hat of this avatar is painted on the head
        curve=np.array([(0,.177),(.06,.189),(.12,.215),(.15,.235),(.175,.262),(.20,.30),(.225,.318),(.25,.338),(.30,.362),(.35,.371),(.5,.374)])
        hm=np.clip((np.interp(abs(u-.5),curve[:,0],curve[:,1])-(1-v))/.004+.5,0,1);hz=hm>.9;ho=np.median(hc[hz][:,:3],0)
    if C.get('fringe'):hm=np.maximum(hm,np.clip((blur(t[...,None],1)[...,0]-.3)/.3,0,1)*np.maximum(np.clip((v-.77)/.01,0,1),np.clip((abs(u-.5)-.13)/.02,0,1)*np.clip((v-.50)/.03,0,1)));hm=np.maximum(hm,np.clip((v-.80)/.01,0,1));hm=np.maximum(hm,((lum(hc)<.27)&((abs(u-.5)>.17)&(v>.36)))*1.0)
    if C.get('sharp'):hm=np.clip((hm-.5)*3+.5,0,1)
    med=np.median(lum(hc)[hz]);g=(GREY*(np.maximum(lum(hc),.004)/med)**.7).clip(C.get('hairfloor',.1),1)
    hc[...,:3]=hc[...,:3]*(1-hm[...,None])+g[...,None]*hm[...,None];colours['hair']=[float(x) for x in np.clip(ho/GREY,0,1)]
    print('HAIR',ho.round(2),'skin',so.round(2))
    if op is not None:
        k_=op[...,3]>.3;lo=lum(op);mo=np.median(lo[k_]);op[...,:3]=(GREY*(np.maximum(lo,.004)/mo)**.7).clip(C.get('hairfloor',.1),1)[...,None]
# ---------- garment
def drop(o):bpy.data.objects.remove(o)
def load(f):
    old=set(bpy.data.objects);(bpy.ops.wm.obj_import if f.endswith('.obj') else bpy.ops.import_scene.gltf)(filepath=f)
    new=set(bpy.data.objects)-old;ob=[o for o in new if o.type=='MESH' and not (o.data.materials and o.data.materials[0].name.split('.')[0] in C.get('skipmat',[]))]
    bpy.ops.object.select_all(action='DESELECT')
    for o in ob:o.select_set(True)
    ctx.view_layer.objects.active=ob[0]
    if len(ob)>1:bpy.ops.object.join()
    new={q for q in bpy.data.objects if q not in old}
    o=ctx.view_layer.objects.active;m=o.matrix_world.copy();o.parent=None;o.data.transform(m);o.matrix_world.identity()
    for q in list(bpy.data.objects):
        if q not in old and q!=o:drop(q)
    o.vertex_groups.clear()
    if o.data.has_custom_normals:bpy.ops.mesh.customdata_custom_splitnormals_clear()
    b=bmesh.new();b.from_mesh(o.data);s=max(o.dimensions);bmesh.ops.remove_doubles(b,verts=b.verts,dist=s*2e-5);b.to_mesh(o.data);b.free()
    for p in o.data.polygons:p.use_smooth=True
    return o
def outside(o,lim):
    'delete faces that no viewer outside can see'
    me=o.data;t=BVHTree.FromPolygons([v.co for v in me.vertices],[tuple(p.vertices) for p in me.polygons]);s=max(o.dimensions)
    rs=np.random.RandomState(1).normal(size=(90,3));rs/=np.linalg.norm(rs,axis=1)[:,None];rs=[Vector(r) for r in rs];b=bmesh.new();b.from_mesh(me);kill=[]
    for f in b.faces:
        c=f.calc_center_median();n=f.normal;e=0;k=0
        for r in rs:
            d=r if r.dot(n)>0 else -r
            if d.dot(n)<.15:continue
            k+=1;e+=t.ray_cast(c+n*s*4e-4,d,s*2)[0] is None
        if e<=lim*k:kill.append(f)
    print('INNER',len(kill),'of',len(b.faces));bmesh.ops.delete(b,geom=kill,context='FACES');b.to_mesh(me);b.free()
def reduce(o,target):
    o.data.calc_loop_triangles();n=len(o.data.loop_triangles)
    if n>target:
        ctx.view_layer.objects.active=o;m=o.modifiers.new('d','DECIMATE');m.ratio=target/n;bpy.ops.object.modifier_apply(modifier='d')
def basetex(o,n,names,neutral=True,power=.6,level=.72):
    'one tile per source material, neutral grey so that the material colour tints it'
    cols=[];
    for m in o.data.materials:
        c=nr=None
        for l in m.node_tree.links:
            if l.from_node.type=='TEX_IMAGE' and l.to_socket.name=='Base Color':c=l.from_node.image
            if l.from_node.type=='TEX_IMAGE' and l.to_node.type=='NORMAL_MAP':nr=l.from_node.image
            if l.to_node.type=='NORMAL_MAP' and l.from_node.type!='TEX_IMAGE':
                for q in m.node_tree.links:
                    if q.from_node.type=='TEX_IMAGE' and q.to_node==l.from_node:nr=q.from_node.image
            if l.from_node.type=='TEX_IMAGE' and l.to_socket.name=='Color' and l.to_node.type in('MIX','MIX_RGB') and c is None:c=l.from_node.image
        cols.append((c,nr))
    k=len(cols);A=np.ones((n,n*k,4),np.float32);N=np.ones((n,n*k,4),np.float32);N[...,:2]=.5
    def g(i):
        i=i.copy();i.scale(n,n);a=np.empty(n*n*4,np.float32);i.pixels.foreach_get(a);bpy.data.images.remove(i);return a.reshape(n,n,4)
    for i,(c,nr) in enumerate(cols):
        if c:A[:,i*n:(i+1)*n]=g(c)
        if nr:N[:,i*n:(i+1)*n]=g(nr)
        print('TEX',o.name,o.data.materials[i].name,c and c.name,nr and nr.name)
    if neutral:
        # mean over the used texels only
        m=np.zeros((n,n*k),bool);u=o.data.uv_layers[0].data;pi=o.data.polygons
        for p in list(pi)[::max(1,len(pi)//4000)]:
            for l in p.loop_indices:x,y=u[l].uv;m[int((y%1)*(n-1)),int((x%1)*(n-1))+p.material_index*n]=True
        l=A[...,:3]@np.array([.3,.59,.11]);mu=np.median(l[m]);g_=(level*(np.maximum(l,.004)/max(mu,.01))**power).clip(.12,1);A[...,:3]=g_[...,None]
    A[...,3]=1
    for p in o.data.polygons:
        fx=math.floor(np.mean([o.data.uv_layers[0].data[l].uv[0] for l in p.loop_indices]));fy=math.floor(np.mean([o.data.uv_layers[0].data[l].uv[1] for l in p.loop_indices]))
        for l in p.loop_indices:
            q=o.data.uv_layers[0].data[l].uv;x,y=min(max(q[0]-fx,.001),.999),min(max(q[1]-fy,.001),.999);o.data.uv_layers[0].data[l].uv=((x+p.material_index)/k,y)
        p.material_index=0
    return A,N
def onemat(o,m):
    o.data.materials.clear();o.data.materials.append(m)
    for p in o.data.polygons:p.material_index=0
kd=KDTree(len(P))
for i,q in enumerate(P):kd.insert(q,i)
kd.balance()
def near(v,n,skip):
    acc={}
    for co,i,dd in kd.find_n(v,n):
        for k,w in W[i].items():
            if 'Finger' in k:k='Bip01 '+k.split()[1]+' Hand'
            if not re.search(skip,k):acc[k]=acc.get(k,0)+w/(dd+.01)
    t=sum(acc.values());return dict(sorted(((k,w/t) for k,w in acc.items()),key=lambda x:-x[1])[:4]) if t else {'Bip01 Spine2':1}
def bind(o,ws):
    for i,w in enumerate(ws):
        for n,x in w.items():
            if x>.004:(o.vertex_groups.get(n) or o.vertex_groups.new(name=n)).add([i],x,'REPLACE')
    parts.append(o)
parts=[]
G=C['garment'];gp=dict(C.get('fit',{}))
coat=load(f'{B}/coat-{G}/{G}.glb');coat.name='coat';outside(coat,0)
A,N=basetex(coat,768 if len(coat.data.materials)==1 else 512,'coat',power=gp.get('power',.6),level=gp.get('level',.72));reduce(coat,C.get('coattris',4200))
onemat(coat,material('coat',image('coat_c',A),image('coat_n',N,False),lin(rgb(C['coat'])),.9))
V=np.array([v.co for v in coat.data.vertices]);h=np.ptp(V[:,2]);V=V/h;V[:,0]-=(V[:,0].min()+V[:,0].max())/2;V[:,2]-=V[:,2].min()
xm=V[:,0].max();ax=abs(V[:,0]);o1=V[(ax>.55*xm)&(ax<.65*xm)&(V[:,2]>.3)];o2=V[ax>.93*xm]
mid=lambda q:np.array([abs(q[:,0]).mean(),(q[:,1].min()+q[:,1].max())/2,(q[:,2].min()+q[:,2].max())/2])
Cc=mid(o2);m1=mid(o1);dirn=Cc-m1;dirn/=np.linalg.norm(dirn);r=S.x/(H-S).length*gp.get('sleeve',1)
sx0=Cc[0]*r/(dirn[0]+r) if 'shx' not in gp else gp['shx'];Sc=Cc-dirn*(Cc[0]-sx0)/dirn[0]
rad=max(.075,np.ptp(o1[:,2])*.75)
sx=S.x/Sc[0]*gp.get('wide',1.0);hemz=pel.z-(pel.z-knee.z)*C['hem']
szl=(S.z-hemz)/Sc[2];szu=sx*gp.get('collar',1.0)
tor=(abs(P[:,0])<.12)&(P[:,2]>pel.z+.1)&(P[:,2]<S.z-.05)&(armw<.2);by0,by1=P[tor][:,1].min(),P[tor][:,1].max()
zz=S.z-(Sc[2]-V[:,2])*szl;ct=(ax<Sc[0]*.7)&(zz>pel.z+.1)&(zz<S.z-.05);cy0,cy1=V[ct][:,1].min(),V[ct][:,1].max()
sy=max(sx,(by1-by0+.025)/(cy1-cy0));yc=(by0+by1)/2;cyc=(cy0+cy1)/2
L=H-S;Lc=Vector(Cc-Sc);q=Lc.rotation_difference(L);k=(L.length+.015)/Lc.length;ad=Lc.normalized();sr=max(sx,gp.get('sr',.9)*S.x/Sc[0])
print('FIT',G,'h',h,'Sc',Sc.round(3),'Cc',Cc.round(3),'dir',dirn.round(2),'sx',round(sx,3),'szl',round(szl,3),'sy',round(sy,3),'k',round(k,3),'rad',rad)
sl=np.zeros(len(V))
for i,v in enumerate(coat.data.vertices):
    x,y,z=V[i];g=1 if x>=0 else -1;a=Vector((abs(x),y,z))
    T=Vector((abs(x)*sx,yc+(y-cyc)*sy,S.z+(z-Sc[2])*(szl if z<Sc[2] else szu)))
    rr=a-Vector(Sc);al=rr.dot(ad);pr=rr-ad*al;Q=S+q@(ad*al*k+pr*sr)
    t=(abs(x)-Sc[0]*.8)/(Sc[0]*.5);t=max(0,min(1,t));t=t*t*(3-2*t)
    far=max(0,min(1,(rad*1.5-pr.length)/(rad*.4)));t*=far;sl[i]=t
    w=T.lerp(Q,t);v.co=(g*w.x,w.y,w.z)
coat.data.update()
def single_layer():
    'below the belt a coat keeps only its outer cloth. A lining or a second flap comes through it when the legs move. Near the hem it stays, further inside.'
    global sl
    t=BVHTree.FromPolygons([v.co for v in coat.data.vertices],[tuple(p.vertices) for p in coat.data.polygons])
    out=lambda q:Vector((q.x,q.y-yc,0)).normalized();hidden=lambda q:t.ray_cast(q+out(q)*.0008,out(q),.03)[0] is not None
    low=min(v.co.z for v in coat.data.vertices)+.05
    b=bmesh.new();b.from_mesh(coat.data);b.verts.ensure_lookup_table();own=b.verts.layers.int.new('own')
    for v in b.verts:v[own]=v.index
    skirt=lambda v:v.co.z<pel.z+.08 and sl[v.index]<.2
    kill=[f for f in b.faces if all(skirt(v) and v.co.z>low for v in f.verts) and all(hidden(q) for q in [v.co.lerp(f.calc_center_median(),.1) for v in f.verts]+[f.calc_center_median()])]
    under=[v for v in b.verts if skirt(v) and (hidden(v.co) or v.normal.dot(out(v.co))<-.3)]
    print('LAYER',len(kill),'of',len(b.faces),'moved',len(under))
    for v in under:v.co-=out(v.co)*.016
    bmesh.ops.delete(b,geom=kill,context='FACES');sl=np.array([sl[v[own]] for v in b.verts]);b.verts.layers.int.remove(own);b.to_mesh(coat.data);b.free()
single_layer()
CV=[v.co.copy() for v in coat.data.vertices];hem=min(v.z for v in CV)
# ---------- hidden body and visible neck
body_bvh=BVHTree.FromPolygons([Vector(p) for p in P],polys)
cp=[tuple(p.vertices) for p in coat.data.polygons];cb=BVHTree.FromPolygons(CV,cp)
# keep the sleeve end clear of the glove cuff
wr=(armw>.6)&(hand<.5)
cut=hem+C.get('legkeep',.05)
chin=head.z+C.get('chin',.012)
faces_del=set();dick=[]
Pn=np.zeros_like(P)
for f in mesh.data.polygons:
    n=np.array(mw.to_3x3()@f.normal)
    for i in f.vertices:Pn[i]+=n
Pn/=np.maximum(np.linalg.norm(Pn,axis=1),1e-9)[:,None]
for i,p in enumerate(polys):
    c=P[list(p)].mean(0);hw=max(headw[j] for j in p)
    if kind[i] in('body','head'):
        torso=not(C.get('keephead') and kind[i]=='head') and c[2]>cut and not all(cuffk[j] for j in p) and (kind[i]=='body' or c[2]<neck.z+.02)
        if torso and not(kind[i]=='head' and hw>.7 and c[2]>neck.z+.02):faces_del.add(i)
        if c[2]>S.z-.24 and c[2]<chin and abs(c[0])<.115*min(1,S.x/.17) and max(armw[j] for j in p)<.25 and hw<.95 and not C.get('nodickey'):dick.append(i)
def tuck(v,n,tree,gap,depth):
    'move a point that sticks out of a garment to just under it'
    v=Vector(v);n=Vector(n).normalized();h=tree.ray_cast(v+n*.0005,-n,depth)
    return h[0]-n*gap if h[0] else v
# inner scarf: the neck and the chest, pushed out and closed
def newmesh(name,verts,faces,uvs):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(v) for v in verts],[],faces);u=me.uv_layers.new(name='UVMap').data;c=0
    for p,f in zip(me.polygons,faces):
        p.use_smooth=True
        for l,vi in zip(p.loop_indices,f):u[l].uv=uvs[c+0] if False else uvs[vi]
    me.update();o=bpy.data.objects.new(name,me);ctx.scene.collection.objects.link(o);return o
scarfs=[]
if dick:
    zmin=neck.z-C.get('dickey',.05);dirs=[Vector((0,-1,.0)),Vector((.35,-1,.25)),Vector((-.35,-1,.25)),Vector((0,-1,.5))]
    def seen(q):return sum(cb.ray_cast(Vector(q),d.normalized(),.3)[0] is None for d in dirs)
    pos={};vis={}
    for i in dick:
        for j in polys[i]:
            if j not in pos:
                n=Vector(Pn[j]);z=P[j][2];q=Vector(P[j])+n*(.012 if z<neck.z+.03 else .008)
                t=cb.ray_cast(q+n*.0005,-n,.09)
                if z<neck.z+.02 and t[0]:q=t[0]-n*.014;vis[j]=False
                else:
                    vis[j]=z>neck.z-.01
                    o_=cb.ray_cast(q,n,.014)
                    if o_[0] and z<neck.z+.02:q=o_[0]-n*.014
                pos[j]=q
    ix={};vv=[];ff=[]
    for i in dick:
        if sum(vis[j] for j in polys[i])<2 or (np.mean([pos[j].z for j in polys[i]])<neck.z+.0 and abs(np.mean([pos[j].x for j in polys[i]]))>.05*S.x/.17):continue
        fq=[]
        for j in polys[i]:
            key=tuple(np.round(P[j],4))
            if key not in ix:ix[key]=len(vv);vv.append(pos[j])
            fq.append(ix[key])
        if len(set(fq))==len(fq):ff.append(fq)
    uv=[((math.atan2(v[0],-(v[1]-neck.y-.02))/math.pi*1.2)+1.5,(v[2]-neck.z)*5+2) for v in vv]
    # faces that cross the back seam stretch the texture. They are under the coat.
    scarfs.append((newmesh('dickey',vv,ff,uv),[near(Vector(v),4,'Arm|Clav|Head|Forearm|Hand') for v in vv]))
if C.get('scarf') and C.get('dickey',.05)>.05:
    # a flat piece of scarf that fills the open collar, always just behind the coat
    nx,nz2=15,14;w=.105*S.x/.17;z0=neck.z+.03;z1=neck.z-C['dickey']-.03;Y=np.zeros((nz2,nx));F_=np.zeros((nz2,nx),bool);d=Vector((0,1,0))
    for a in range(nz2):
        for e in range(nx):
            x=w*(2*e/(nx-1)-1);z=z0+(z1-z0)*a/(nz2-1);hb=body_bvh.ray_cast(Vector((x,-1,z)),d)[0];hc_=cb.ray_cast(Vector((x,-1,z)),d)[0]
            yb=(hb.y if hb else neck.y)-.012;back=hc_ is not None and hc_.y>yb+.08
            Y[a,e]=max(yb,hc_.y+.014) if hc_ and not back else yb;F_[a,e]=bool(hc_) and not back
    low_=Y.copy()
    for _ in range(12):
        q_=np.pad(Y,1,mode='edge');m_=(q_[:-2,1:-1]+q_[2:,1:-1]+q_[1:-1,:-2]+q_[1:-1,2:])/4;Y=np.where(F_,np.maximum(m_,low_),m_)
    vv=[(w*(2*e/(nx-1)-1),Y[a,e],z0+(z1-z0)*a/(nz2-1)) for a in range(nz2) for e in range(nx)];uv=[(v[0]*5+1,(v[2]-neck.z)*5+2) for v in vv]
    ff=[(a*nx+e,(a+1)*nx+e,(a+1)*nx+e+1,a*nx+e+1) for a in range(nz2-1) for e in range(nx-1)]
    scarfs.append((newmesh('bib',vv,ff,uv),[near(Vector(v),6,'Arm|Clav|Head|Forearm|Hand') for v in vv]))
# ---------- scarf
notlong=np.ones(len(P),bool)
if 'haircut' in C:
    for i in range(len(polys)):
        if kind[i]=='opacity' or i in tail:
            for j in polys[i]:notlong[j]=False
            if P[list(polys[i])][:,2].min()<neck.z+C['haircut']:faces_del.add(i)
if C.get('scarf'):
    st=C.get('scarfstyle','loop');sc=S.x/.17
    nz=neck.z;ring=P[(P[:,2]>nz+.02)&(P[:,2]<nz+.05)&(armw<.1)&(abs(P[:,0])<.12)&notlong];cx,cy=0,(ring[:,1].min()+ring[:,1].max())/2;rx,ry=np.ptp(ring[:,0])/2,np.ptp(ring[:,1])/2
    rx=min(rx,.075*sc);ry=min(ry,.08*sc)
    rs=np.random.RandomState(abs(hash(pid))%999 if False else sum(map(ord,pid)))
    q_=(headw>.9)&(abs(P[:,0])<.025)&(P[:,1]<neck.y-.05)&(P[:,2]>neck.z)
    chinz=P[q_][:,2].min() if q_.any() else neck.z+.1
    down=min(0,chinz+.004-(nz+.066*sc));print('CHIN',round(chinz-nz,3),'down',round(down,3))
    NA,NS=26,10
    def tube(up,tilt,a,b,phase):
        vv=[];uv=[];ff=[]
        for i in range(NA+1):
            t=2*math.pi*(i%NA)/NA;fr=.5+.5*math.cos(t)   # t=0 is the front
            R=np.array([(rx+a*.75+.004)*math.sin(t),-(ry+a*.75+.004+.012*sc*fr)*math.cos(t)])
            wob=.006*sc*math.sin(3*t+phase)+.004*sc*math.sin(5*t+2*phase)
            c=np.array([cx+R[0],cy+R[1],nz+up+down*(.35+.65*fr)-tilt*fr+wob]);out=np.array([math.sin(t),-math.cos(t),0])
            aa=a*(1+.12*math.sin(2*t+phase));bb=b*(1+.15*math.sin(3*t+1.7*phase))
            for j in range(NS+1):
                f=2*math.pi*(j%NS)/NS;g=1+.13*math.sin(4*f+2*t+phase)+.06*math.sin(7*f-3*t)
                vv.append(c+out*aa*g*math.cos(f)+np.array([0,0,1])*bb*g*math.sin(f));uv.append((i/NA*4,j/NS*1.6))
        for i in range(NA):
            for j in range(NS):a_=i*(NS+1)+j;ff.append((a_,a_+NS+1,a_+NS+2,a_+1))
        return vv,ff,uv
    tubes=[tube(.058*sc,.03*sc,.021*sc,.034*sc,1.1),tube(.03*sc,.05*sc,.027*sc,.030*sc,2.6)] if st!='snood' else [tube(.05*sc,.035*sc,.028*sc,.05*sc,.7)]
    if st=='none':tubes=[]
    if C.get('scarftuck'):
        for vv,_,_ in tubes:
            for i,q in enumerate(vv):
                d=Vector((q[0]-cx,q[1]-cy,0)).normalized()
                if q[1]>cy:
                    h_=cb.ray_cast(Vector(q)+d*.001,-d,C['scarftuck'])[0]
                    if h_:vv[i]=np.array(h_-d*.006)
    for vv,ff,uv in tubes:
        o=newmesh('loop',vv,ff,uv);scarfs.append((o,[{'Bip01 Neck':.45,'Bip01 Spine2':.55} if v[2]<nz+.05*sc else {'Bip01 Neck':.75,'Bip01 Spine2':.25} for v in vv]))
    if st=='tails':
        front=BVHTree.FromPolygons(CV+[Vector(v) for v in P],cp+[tuple(len(CV)+j for j in polys[i]) for i in range(len(polys)) if kind[i]!='opacity' and P[list(polys[i])][:,2].max()<nz+.02 and i not in set()])
        for side,ln,wd in((-1,.36*sc,.085*sc),(1,.27*sc,.08*sc)):
            R_=9;K=5;vv=[];uv=[];ff=[]
            ys=[];
            for i in range(R_+1):
                z=nz-.012*sc+down*.8-ln*i/R_;x0=side*(.042+.018*i/R_)*sc
                hit=[front.ray_cast(Vector((x0+wd*(j/(K-1)-.5),-1,z)),Vector((0,1,0)))[0] for j in range(K)];yy=min([q.y for q in hit if q] or [ys[-1] if ys else cy-ry]);ys.append(yy)
            ys=[min(ys[max(0,i-1):i+2]) for i in range(len(ys))]
            top=cy-ry-.040*sc
            ys[0]=min(ys[0],top)
            for i in range(R_+1):
                z=nz-.012*sc+down*.8-ln*i/R_;x0=side*(.042+.018*i/R_)*sc
                for layer in(0,1):
                    for j in range(K):
                        s_=j/(K-1)-.5;vv.append((x0+wd*s_*(1+.1*i/R_),ys[i]-.005-(.013*sc*(1-(2*s_)**4*.6)+.003*math.sin(7*s_+i*.5) if layer else 0),z));uv.append((s_*1.0+.5,i/R_*3))
            for i in range(R_):
                for j in range(K-1):
                    a_=i*2*K+j;b_=a_+K;n_=2*K;ff+=[(b_,b_+1,b_+1+n_,b_+n_)]
                ff+=[(i*2*K,i*2*K+K,(i+1)*2*K+K,(i+1)*2*K),(i*2*K+2*K-1,i*2*K+K-1,(i+1)*2*K+K-1,(i+1)*2*K+2*K-1)]
            ff.append(tuple([R_*2*K+K+j for j in range(K)]+[R_*2*K+K-1-j for j in range(K)]))
            o=newmesh('tail',vv,ff,uv);scarfs.append((o,[near(Vector(v),6,'Arm|Clav|Head|Neck|Hand|Thigh') for v in vv]))
if scarfs:
    n=256;y,x=np.mgrid[0:n,0:n]/n
    rib=np.abs(np.sin(x*math.pi*16));st_=np.abs(np.sin(y*math.pi*32+np.where(np.sin(x*math.pi*32)>0,1,-1)*x*0+np.abs(((x*16)%1)-.5)*4))
    hgt=rib**.7*(.55+.45*st_);nz_=np.random.RandomState(3).normal(size=(n,n));nz_=blur(nz_,2);hgt=hgt+nz_*.15
    dx=(np.roll(hgt,-1,1)-np.roll(hgt,1,1))*2.0;dy=(np.roll(hgt,-1,0)-np.roll(hgt,1,0))*2.0;nn=np.dstack([-dx,-dy,np.ones_like(dx)]);nn/=np.linalg.norm(nn,axis=2)[...,None]
    c=.45+.42*np.clip(hgt,0,1.1);sm=material('scarf',image('scarf_c',np.dstack([c]*3)),image('scarf_n',nn*.5+.5,False),lin(rgb(C['scarf'] or C['collar'])),.95)
    for o,ws in scarfs:
        onemat(o,sm);b=bmesh.new();b.from_mesh(o.data)
        if o.name.startswith(('loop','tail')):bmesh.ops.recalc_face_normals(b,faces=b.faces)
        b.to_mesh(o.data);b.free();bind(o,ws)
# ---------- coat weights
def swing(v):
    'cloth between the legs moves with both of them, or it tears open in front'
    low=max(0,min(1,(pel.z+.03-v.z)/max(.12,pel.z-hem)));side=max(0,min(1,.5+v.x/.22));a=min(1,low*1.7)*.93
    return {'Bip01 Pelvis':1-a,'Bip01 L Thigh':a*side,'Bip01 R Thigh':a*(1-side)}
ws=[]
for i,v in enumerate(CV):
    low=max(0,min(1,(pel.z+.03-v.z)/max(.12,pel.z-hem)))
    if sl[i]>.35:ws.append(near(v,6,'Calf|Foot|Toe|Head|Thigh|Pelvis' if v.z>pel.z+.08 else 'Calf|Foot|Toe|Head|Thigh|Pelvis|Spine'))
    elif low<=0:ws.append(near(v,8,'Calf|Foot|Toe|Finger|Head|Forearm|Hand'+('' if abs(v.x)>S.x*.75 and v.z>S.z-.2 else '|UpperArm')))
    else:
        ws.append(swing(v))
bind(coat,ws)
if C.get('skirt'):   # the skirt under the coat moves like the coat
    for i in range(len(P)):
        if C['skirt']<P[i][2]<pel.z and legw[i]+wsum_p[i]>.5:
            for g in list(mesh.data.vertices[i].groups):mesh.vertex_groups[g.group].remove([i])
            for n,x in swing(Vector(P[i])).items():mesh.vertex_groups[n].add([i],x,'REPLACE')
            P[i][:2]=np.array([0,yc])+(P[i][:2]-np.array([0,yc]))*.94;mesh.data.vertices[i].co=mw.inverted()@Vector(P[i])
# ---------- hat
if C.get('hat'):
    # The beanie of Rocketbox Delivery_Male_01, see hatextract.py. All heads of a group have the same eye position,
    # so the hat keeps its place relative to the eyes and only needs the size of the group.
    H_=json.load(open(B+'/rb-hat/beanie.json'));eye=EYE[0];k_=C.get('hatsize',{'men':1,'women':.95}.get(C['group'],.85))
    HV=np.array(H_['v'])*k_+np.array([0,eye.y,eye.z]);rim=H_['rim'];cy=eye.y+.077*k_;ctr=Vector((0,cy,eye.z+.02*k_))
    headt=BVHTree.FromPolygons([Vector(q) for q in P],[p for p,t in zip(polys,kind) if t=='head'])
    # where the head is narrower than the head of the source avatar, the rim closes in until it touches
    th=np.array([math.atan2(HV[r][0],-(HV[r][1]-cy)) for r in rim]);gap=[]
    for r in rim:
        d=Vector((HV[r][0],HV[r][1]-cy,0));n_=d.length;d.normalize();h_=headt.ray_cast(Vector((0,cy,HV[r][2]+.004))+d*.4,-d)[0]
        gap.append(max(0,n_-math.hypot(h_.x,h_.y-cy)) if h_ else 0)
    gap=np.array(gap);print('HAT',C['hat'],'size',k_,'gap mm',(gap.max()*1000).round(1),'mean',(gap.mean()*1000).round(1))
    rv=np.array([HV[r] for r in rim]);zt=HV[:,2].max();base=HV.copy()
    for i_,q in enumerate(base):
        t=math.atan2(q[0],-(q[1]-cy));w=np.exp(-(((th-t+math.pi)%(2*math.pi)-math.pi)/.22)**2);g_=(w*gap).sum()/w.sum()
        near_=np.linalg.norm(rv-q,axis=1).min();r=math.hypot(q[0],q[1]-cy);f_=1-g_*max(0,1-near_/(.09*k_))/max(r,.03)
        HV[i_][0]=q[0]*f_;HV[i_][1]=cy+(q[1]-cy)*f_
        if C['hat'].startswith('slouch'):
            a=max(0,min(1,(q[2]-eye.z-.055*k_)/(zt-eye.z-.055*k_)));a=a*a*(3-2*a);HV[i_]+=np.array([q[0]*.05,.020*k_,.014*k_])*a
    b=bmesh.new();[b.verts.new(q) for q in HV];b.verts.ensure_lookup_table();L_=b.loops.layers.uv.new('UVMap')
    for f,u in zip(H_['f'],H_['uv']):
        q=b.faces.new([b.verts[x] for x in f]);q.smooth=True
        for l,t in zip(q.loops,u):l[L_].uv=(abs(t[0]-.5)*2,(t[1]-1228/2048)/(820/2048))   # both sides share one half of the texture
    me_=bpy.data.meshes.new('hat');b.to_mesh(me_);b.free();hat=bpy.data.objects.new('hat',me_);ctx.scene.collection.objects.link(hat)
    def half(fn):
        a=np.load(f'{B}/rb-hat/{fn}.npy')[:,1024:];ys=np.linspace(0,a.shape[0],513).astype(int);a=a[:,::2]*.5+a[:,1::2]*.5;return np.stack([a[y0:max(y1,y0+1)].mean(0) for y0,y1 in zip(ys[:-1],ys[1:])])
    a=half('color');l=a[...,:3]@np.array([.3,.59,.11]);med=np.median(l[200:420,40:400]);a[...,:3]=(.72*(np.maximum(l,.004)/med)**.75).clip(.12,1)[...,None];a[...,3]=1
    nn=half('normal')
    onemat(hat,material('hat',image('hat_c',a),image('hat_n',nn,False),lin(rgb(C['hatcolour'])),.95))
    bind(hat,[{'Bip01 Head':1}]*len(HV))
    if '+pom' in C['hat']:
        # The knit seams cross on the edge between vertices 202 and 244, see crownprobe.py. The highest point of the hat is further forward.
        fn_=np.zeros((len(HV),3))
        for f in H_['f']:
            m_=sum((np.cross(HV[f[t]]-HV[f[0]],HV[f[t+1]]-HV[f[0]]) for t in range(1,len(f)-1)),np.zeros(3))
            for t in f:fn_[t]+=m_
        fn_/=np.linalg.norm(fn_,axis=1)[:,None];crown=HV[202]*.97+HV[244]*.03;up=fn_[202]*.97+fn_[244]*.03;up/=np.linalg.norm(up)
        pc=Vector(crown+up*.034/2)   # radius .034, a quarter of the diameter is inside the knit
        old=HV[HV[:,2].argmax()]+np.array([0,0,.010])
        for n_,c_ in(('before',old),('after',np.array(pc))):
            e=c_-crown;print('POM',n_,'x mm',round(c_[0]*1000,2),'back mm',round(e[1]*1000,1),'up mm',round(e[2]*1000,1),'off the normal mm',round(np.linalg.norm(e-up*(e@up))*1000,1),'along it',round(e@up*1000,1))
        print('POM normal',up.round(3))
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=.034,location=pc);pm=ctx.object;pm.name='pom';pm.data.transform(pm.matrix_world);pm.matrix_world.identity()
        r_=np.random.RandomState(4)
        for v in pm.data.vertices:v.co=pc+(v.co-pc)*(1+r_.uniform(-.13,.13))
        for l in pm.data.uv_layers[0].data:l.uv=(.5+.34*l.uv[0],.56+.28*l.uv[1])   # only the knit part of the texture
        for p in pm.data.polygons:p.use_smooth=True
        pm.data.materials.append(hat.data.materials[0]);bind(pm,[{'Bip01 Head':1}]*len(pm.data.vertices))
    # Hair goes inside the hat. Below the rim it returns to its own volume over a few centimetres.
    hatb=BVHTree.FromPolygons([Vector(q) for q in HV],[tuple(f) for f in H_['f']]);rk=KDTree(len(rim))
    for n_,r in enumerate(rim):rk.insert(HV[r],n_)
    rk.balance();under=np.zeros(len(P),bool);far=np.zeros(len(P))
    for i in range(len(P)):
        if headw[i]<.4 or P[i][2]<eye.z-.13:continue
        v=Vector(P[i]);d=v-ctr;r=d.length
        if r<1e-4:continue
        d.normalize();h_=hatb.ray_cast(ctr,d);q,_,dist=rk.find(v if h_[0] is None else h_[0]);far[i]=dist
        if h_[0]:under[i]=True;lim=h_[3]-.005-min(.022,dist*1.1)   # deeper away from the rim, so that the simplified levels do not cut through
        else:lim=(q-ctr).length-.001+1.1*dist
        if r>lim:mesh.data.vertices[i].co=mw.inverted()@(ctr+d*lim)
    for i,p in enumerate(polys):
        if kind[i] in('head','opacity') and all(under[j] for j in p) and (kind[i]=='opacity' or min(far[j] for j in p)>.012):faces_del.add(i)
for i in range(len(polys)):
    if kind[i]=='glasses' or (kind[i]=='opacity' and C.get('nohair')):faces_del.add(i)
# long trousers for an avatar that wears shorts: both the shorts and the bare leg move to one tube around the leg
if C.get('shorts'):
    top=C['shorts']+.12;r1=C['shortsr'];r0=.058
    for i in range(len(P)):
        z=P[i][2]
        if legw[i]>.5 and bootz-.02<z<top:
            g=1 if P[i][0]>0 else -1;f=max(0,min(1,(z-foot.z)/(knee.z-foot.z)));c0=foot.lerp(knee,f) if z<knee.z else knee.lerp(J('L Thigh'),(z-knee.z)/(J('L Thigh').z-knee.z))
            d=Vector((P[i][0]-g*c0.x,P[i][1]-c0.y,0));a_=max(0,min(1,(z-bootz)/(top-bootz)));r=r0+(r1-r0)*a_+.003*math.sin(z*90+3*math.atan2(d.y,d.x))
            w=min(1,(top-z)/.10)*min(1,(z-bootz+.02)/.03);n_=d.normalized() if d.length>1e-4 else d;q=Vector((g*c0.x,c0.y,z))+n_*r
            mesh.data.vertices[i].co=mw.inverted()@Vector(P[i]).lerp(q,w)
if C.get('shorts'):   # the folded hem of the shorts shows its dark inside
    for i,p in enumerate(polys):
        c=sum((mw@mesh.data.vertices[j].co for j in p),Vector())/len(p)
        if all(legw[j]>.5 for j in p) and bootz<c.z<C['shorts']+.06:
            q=[mw@mesh.data.vertices[j].co for j in p];n=(q[1]-q[0]).cross(q[2]-q[0]);g=1 if c.x>0 else -1;f=max(0,min(1,(c.z-foot.z)/(knee.z-foot.z)));c0=foot.lerp(knee,f)
            if n.length<1e-9 or n.normalized().dot(Vector((c.x-g*c0.x,c.y-c0.y,0)).normalized())<.3:faces_del.add(i)
if C.get('cutuv'):
    a0,b0,a1,b1=C['cutuv'];n_=0
    for i in range(len(polys)):
        u=np.array(LU[i]).mean(0)
        if kind[i]=='head' and a0<u[0]<a1 and b0<u[1]<b1:faces_del.add(i);n_+=1
    print('ACC cutuv',n_)
# gloves are thicker than skin
for i in range(len(P)):
    if hand[i]>.3 and C.get('gloves'):mesh.data.vertices[i].co=mw.inverted()@(Vector(P[i])+Vector(Pn[i])*.0022)
    if P[i][2]<cut+.03 and legw[i]>.5 and P[i][2]>bootz and C.get('fatlegs'):mesh.data.vertices[i].co=mw.inverted()@(Vector(P[i])+Vector(Pn[i])*C['fatlegs'])
for i in range(len(P)):
    if P[i][2]>hem-.005 and P[i][2]<cut+.12 and legw[i]+wsum_p[i]>.5:
        d=Vector((Pn[i][0],Pn[i][1],0));c=mw@mesh.data.vertices[i].co
        if d.length>.2:
            q_=tuck(c,d,cb,.008,.08);c=q_
            h_=cb.ray_cast(c,d.normalized(),.006)
            if h_[0]:c=c-d.normalized()*.006
            mesh.data.vertices[i].co=mw.inverted()@c
# winter boots instead of high heels: a sole as wide as the shoe takes the place of the thin heel
if C.get('wedge'):
    link=list(range(len(P)))
    def end(k):
        while link[k]!=k:k=link[k]
        return k
    for i,p in enumerate(polys):
        if kind[i]=='body':
            for j in p[1:]:link[end(j)]=end(p[0])
    # trousers that hang over the shoe are a piece of their own and end higher
    lowest={}
    for i in range(len(P)):lowest[end(i)]=min(lowest.get(end(i),9),P[i][2])
    soles=[]
    for g in(1,-1):
        own={i for i in range(len(P)) if P[i][0]*g>0 and legw[i]>.5 and P[i][2]<.2 and lowest[end(i)]<.012};Q=P[[i for i in own if P[i][2]<.1]]
        shoe_=BVHTree.FromPolygons([Vector(q) for q in P],[p for p in polys if all(j in own for j in p)]);cast=lambda q,d:shoe_.ray_cast(Vector(q),Vector(d))[0]
        x0,y0=Q[:,:2].min(0);x1,y1=Q[:,:2].max(0);xs=np.linspace(x0,x1,15)
        arch=[(y,min([h.z for x in xs for h in[cast((x,y,-.05),(0,0,1))] if h] or [0])) for y in np.linspace(y0+(y1-y0)*.3,y1-(y1-y0)*.05,30)]
        top_=max(z for _,z in arch);ball=min(y for y,z in arch if z>.01)-.01
        tops=[];n_=9;back=max(h.y for x in xs for h in[cast((x,y1+.2,top_+.01),(0,-1,0))] if h)
        # wide trousers hide the shoe, so the thin heel and the ball limit the sole
        heel=Q[(Q[:,2]<.01)&(Q[:,1]>ball+.03)];back=min(back,heel[:,1].max()+.02);mid=heel[:,0].mean()
        for k in range(n_):
            y=ball+(back-.006-ball)*k/(n_-1);z=max(.006,min([h.z for x in xs[4:11] for h in[cast((x,y,-.05),(0,0,1))] if h and h.z>.012] or [top_])) if k<n_-2 else top_
            lo,hi=[cast((((x0+x1)/2+q*.2),y,z+.01),(-q,0,0)) for q in(-1,1)]
            if lo and hi and hi.x-lo.x>.015:tops.append((max(lo.x+.002,mid-.034),min(hi.x-.002,mid+.034),y,z+.012))
        print('WEDGE',g,'height',round(top_,3),'length',round(back-ball,3),'rows',len(tops))
        vv=[q for a_,b_,y,z in tops for q in((a_,y,z),(b_,y,z),(a_,y,0),(b_,y,0))];ff=[]
        for k in range(len(tops)-1):
            c=4*k;ff+=[(c,c+4,c+6,c+2),(c+1,c+3,c+7,c+5),(c+2,c+6,c+7,c+3)]
        c=4*(len(tops)-1);ff+=[(0,2,3,1),(c,c+1,c+3,c+2)]
        soles.append((vv,ff))
        faces_del|={i for i,p in enumerate(polys) if all(j in own and P[j][2]<top_-.008 and P[j][1]>ball+(back-ball)*.55 for j in p)}
# ---------- one atlas for the head and the hair. It holds only the islands that are still in use.
live=[i for i in range(len(polys)) if i not in faces_del];par={}
def root(a):
    while par.setdefault(a,a)!=a:a=par[a]
    return a
key=lambda k,t:(k,round(t[0]*2048),round(t[1]*2048));boxes={}
for i in live:
    if kind[i] in('head','opacity'):
        q=[key(kind[i],t) for t in LU[i]]
        for t in q[1:]:par[root(t)]=root(q[0])
SRC={'head':(hc,hn,1024),'opacity':(op,None,512)}
for i in live:
    if kind[i] in('head','opacity'):
        k=root(key(kind[i],LU[i][0]));n=SRC[kind[i]][2];u=np.array(LU[i])*n;b=boxes.setdefault(k,[kind[i],*u.min(0),*u.max(0)]);b[1:3]=np.minimum(b[1:3],u.min(0));b[3:5]=np.maximum(b[3:5],u.max(0))
B_=[[b[0],*[math.floor(max(0,v)/4)*4-4 for v in b[1:3]],*[math.ceil(v/4)*4+4 for v in b[3:5]]] for b in boxes.values()]
while True:   # islands with overlapping boxes move together
    hit=next(((a,b) for a in range(len(B_)) for b in range(a) if B_[a][0]==B_[b][0] and B_[a][1]<B_[b][3] and B_[b][1]<B_[a][3] and B_[a][2]<B_[b][4] and B_[b][2]<B_[a][4]),None)
    if not hit:break
    a,b=hit;p,q=B_[a],B_[b];B_[b]=[p[0],min(p[1],q[1]),min(p[2],q[2]),max(p[3],q[3]),max(p[4],q[4])];B_.pop(a)
B_.sort(key=lambda b:b[2]-b[4])
def shelves(w):
    x=y=h=0;at=[]
    free=[]
    for b in B_:
        bw,bh=b[3]-b[1],b[4]-b[2]
        if bw>w:return None
        f=next((f for f in free if f[2]>=bw and f[3]>=bh),None)
        if f:at.append((f[0],f[1]));free.append([f[0],f[1]+bh,bw,f[3]-bh]);f[0]+=bw;f[2]-=bw;continue
        if y:pass
        free.append([bw,y,w-bw,bh]);at.append((0,y));y+=bh
    return at,y
best=min((((w*r[1]),w,r) for w in range(256,1700,16) for r in [shelves(w)] if r),key=lambda t:t[0]);AWp,(at_,AH)=best[1],best[2];AH=math.ceil(AH/16)*16
at=np.zeros((AH,AWp,4),np.float32);an=np.ones((AH,AWp,4),np.float32);an[...,:2]=.5
hc[...,3]=1-.5*hm
if op is not None:
    al=op[...,3];o3=op[...,:3].copy();mk=al>.1;mean=o3[mk].mean(0) if mk.any() else np.array([.2,.15,.1]);o3[~mk]=mean;op[...,:3]=o3
for b,(x,y) in zip(B_,at_):
    c_,n_,n=SRC[b[0]];x0,y0,x1,y1=max(b[1],0),max(b[2],0),min(b[3],n),min(b[4],n);X,Y=x+x0-b[1],y+y0-b[2]
    at[Y:Y+y1-y0,X:X+x1-x0]=c_[y0:y1,x0:x1]
    if n_ is not None:an[Y:Y+y1-y0,X:X+x1-x0]=n_[y0:y1,x0:x1]
print('ATLAS',AWp,AH,'islands',len(B_))
for p in mesh.data.polygons:
    if p.index in faces_del or kind[p.index] not in SRC:continue
    n=SRC[kind[p.index]][2];u=np.array(LU[p.index])*n;c=u.mean(0);k=next(i for i,b in enumerate(B_) if b[0]==kind[p.index] and b[1]<=c[0]<=b[3] and b[2]<=c[1]<=b[4])
    for l,t in zip(p.loop_indices,u):uvl[l].uv=((at_[k][0]+t[0]-B_[k][1])/AWp,(at_[k][1]+t[1]-B_[k][2])/AH)
him,nim=image('head_c',at),image('head_n',an,False);lim_,lin_=image('legs_c',bc),image('legs_n',bnr,False)
mats={k:material(k,*((him,nim) if k in('skin','hair') else (lim_,lin_)),(1,1,1),.9,k in('skin','hair')) for k in('skin','hair','trousers','shoes','gloves')}
mesh.data.materials.clear()
for k in mats:mesh.data.materials.append(mats[k])
for p in mesh.data.polygons:p.material_index=list(mats).index(part[p.index]) if part[p.index] in mats else 0
b=bmesh.new();b.from_mesh(mesh.data);b.faces.ensure_lookup_table();bmesh.ops.delete(b,geom=[b.faces[i] for i in faces_del],context='FACES');b.to_mesh(mesh.data);b.free()
for a_ in list(mesh.data.color_attributes):mesh.data.color_attributes.remove(a_)
if C.get('wedge'):
    # one point of the shoe gives the colour of the sole
    spot=np.mean([LU[i][0] for i in range(len(polys)) if part[i]=='shoes' and P[list(polys[i])][:,2].max()<.05],0)
    for vv,ff in soles:
        o=newmesh('sole',vv,ff,[tuple(spot)]*len(vv));onemat(o,mats['shoes'])
        for p in o.data.polygons:p.use_smooth=False
        bind(o,[near(Vector(v),4,'Toe|Thigh') for v in vv])
for o in parts:
    for u in o.data.uv_layers:u.name='UVMap'
    for a_ in list(o.data.color_attributes):o.data.color_attributes.remove(a_)
    o.data.validate()
mesh.data.uv_layers[0].name='UVMap'
for o in parts:
    while len(o.data.uv_layers)>1:o.data.uv_layers.remove(o.data.uv_layers[-1])
while len(mesh.data.uv_layers)>1:mesh.data.uv_layers.remove(mesh.data.uv_layers[-1])
for o in parts+[mesh]:o.data.calc_loop_triangles();print('PART',o.name,len(o.data.loop_triangles))
accessories.add(globals())
# bring the parts into the space of the body mesh and join
for o in parts:o.data.transform(mw.inverted());o.matrix_world=mw
bpy.ops.object.select_all(action='DESELECT')
for o in parts:o.select_set(True)
mesh.select_set(True);ctx.view_layer.objects.active=mesh;bpy.ops.object.join();mesh.name='LOD0';mesh.data.name='LOD0'
for v in mesh.data.vertices:
    if sum(g.weight for g in v.groups)<.01:
        z=(mesh.matrix_world@v.co).z;n='Bip01 Head' if z>neck.z else 'Bip01 Pelvis';mesh.vertex_groups[n].add([v.index],1,'REPLACE');print('UNWEIGHTED',v.index,round(z,2))
accessories.shape(globals())
ctx.view_layer.update();Z=[(mesh.matrix_world@v.co).z for v in mesh.data.vertices];print('SPAN',round(min(Z),4),round(max(Z),4))
for m in mesh.data.materials:
    k=m.name.split('.')[0]
    if k in('coat','hat','scarf'):colours[k]=[float(v)**(1/2.2) for v in m['tint']]
json.dump({'colours':colours,'height':max(Z)-min(Z),'cutout':op is not None,'bootz':bootz,'eye':eyez},open(f'{B}/work/{pid}.json','w'))
for o in bpy.data.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{B}/work/{pid}.glb',export_format='GLB',export_animations=False,export_image_format='AUTO',export_yup=True,export_vertex_color='NONE',export_influence_nb=4)
print('WROTE',os.path.getsize(f'{B}/work/{pid}.glb'))
