import {NodeIO,PropertyType} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions'
import {prune,dedup,weld,quantize,reorder,joinPrimitives} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs'
import {PARTS,cellOf,place} from './cells.mjs'
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder})
const B=process.argv[2],cfg=JSON.parse(fs.readFileSync(new URL('./people.json',import.meta.url))),EXTRA=new Set(['pack','bag','cup'])
const SEM={pos:['POSITION',3],nrm:['NORMAL',3],uv:['TEXCOORD_0',2],joints:['JOINTS_0',4],weights:['WEIGHTS_0',4]}
function join(ms){const o={idx:[],n:0};for(const k of [...Object.keys(SEM),'part'])o[k]=[];for(const m of ms){for(const i of m.idx)o.idx.push(i+o.n);for(const k of [...Object.keys(SEM),'part'])for(const v of m[k])o[k].push(v);o.n+=m.n}return o}
function simplify(m,target,err){
  if(m.idx.length/3<=target)return m
  const at=new Float32Array(m.n*6);for(let i=0;i<m.n;i++){at.set([m.nrm[i*3],m.nrm[i*3+1],m.nrm[i*3+2],m.uv[i*2],m.uv[i*2+1],m.part[i]],i*6)}
  const idx=new Uint32Array(m.idx),pos=new Float32Array(m.pos);let [out]=MeshoptSimplifier.simplifyWithAttributes(idx,pos,3,at,6,[.25,.25,.25,.6,.6,.3],null,Math.floor(target)*3,err,['Permissive'])
  if(out.length>target*3*1.35)[out]=MeshoptSimplifier.simplifySloppy(idx,pos,3,null,Math.floor(target)*3,.1)
  const map=new Map(),r={idx:[],n:0,part:[]};for(const k in SEM)r[k]=[]
  for(const v of out){if(!map.has(v)){map.set(v,r.n++);for(const k in SEM){const s=SEM[k][1];for(let c=0;c<s;c++)r[k].push(m[k][v*s+c])}r.part.push(m.part[v])}r.idx.push(map.get(v))}return r}
fs.mkdirSync(`${B}/final`,{recursive:true})
for(const id of process.argv.slice(3)){
  const doc=await io.read(`${B}/work/${id}.glb`),r=doc.getRoot(),me=JSON.parse(fs.readFileSync(`${B}/work/${id}.json`));doc.setLogger({debug(){},info(){},warn(){},error:console.error});await doc.transform(weld())
  const node=r.listNodes().find(n=>n.getMesh()),src={},img={}
  for(const p of node.getMesh().listPrimitives()){const mat=p.getMaterial(),name=mat.getName().split('.')[0],m={idx:[...p.getIndices().getArray()]};for(const k in SEM){const a=p.getAttribute(SEM[k][0]);m[k]=k==='joints'?[...a.getArray()]:Array.from({length:a.getCount()},(_,i)=>a.getElement(i,[])).flat()}
    m.n=m.pos.length/3;m.part=Array(m.n).fill(PARTS.indexOf(name));if(!(name in src)&&PARTS.indexOf(name)<0)throw Error(name)
    img[name]=[mat.getBaseColorTexture()?.getImage(),mat.getNormalTexture()?.getImage()]
    const c=cellOf(name,id,cfg[id]);if(c)place(m.uv,name,c)
    src[name]=src[name]?join([src[name],m]):m}
  if(src.hair){  // strands take the normal of the head under them, so both sides of a strand get the same light
    const h=src.hair,b=src.skin,c=[0,0,0];let n=0;for(let i=0;i<b.n;i++)if(b.pos[i*3+1]>me.eye-.06){n++;for(let k=0;k<3;k++)c[k]+=b.pos[i*3+k]}
    if(!n)throw Error('no head');for(let i=0;i<h.n;i++){const d=[0,1,2].map(k=>h.pos[i*3+k]-c[k]/n),l=Math.hypot(...d)||1;for(let k=0;k<3;k++)h.nrm[i*3+k]=d[k]/l}
    if(id==='w7')console.log('HEAD',c.map(v=>(v/n).toFixed(2)))}
  if(me.dropextra)for(const k of me.dropextra)delete src[k]
  const BODY=['skin','hair','trousers','shoes','gloves'];const body=join(BODY.filter(k=>src[k]).map(k=>src[k])),cloth=['coat','scarf','hat','apron'].filter(k=>src[k]).map(k=>[k,src[k]]),extra=[...EXTRA].filter(k=>src[k]).map(k=>[k,src[k]])
  const cnt=m=>m.idx.length/3,rest=cloth.reduce((s,[,m])=>s+cnt(m),0);const most=id.endsWith('-in')?7500:11900,main=[['body',cnt(body)+rest>most?simplify(body,most-rest,.01):body],...cloth]
  const levels=[join([...main,...extra].map(x=>x[1]))]
  for(const [T,X,err,w] of [[3000,.35,.12,{body:1.25,coat:.95,scarf:.55,hat:1.3,apron:1}],[1000,.09,1,{body:1.25,coat:.95,scarf:.55,hat:1.7,apron:1}]]){const den=main.reduce((s,[k,m])=>s+cnt(m)*w[k],0);levels.push(join([...main.map(([k,m])=>simplify(m,Math.max(40,T*cnt(m)*w[k]/den),err)),...extra.map(([k,m])=>simplify(m,Math.max(k==='cup'?12:30,cnt(m)*X),err))]))}
  // textures: the images of the clothes go into the shared sheet, see sheet2.mjs
  fs.mkdirSync(`${B}/tiles`,{recursive:true})
  for(const [k,[c,n]] of Object.entries(img)){const t=k==='coat'?'coat-'+cfg[id].garment:['trousers','shoes','gloves'].includes(k)?'legs-'+id:k==='skin'||k==='hair'?null:k;if(t&&c){fs.writeFileSync(`${B}/tiles/${t}_c.png`,c);if(n)fs.writeFileSync(`${B}/tiles/${t}_n.png`,n)}}
  const [hc,hn]=img.skin,{width,height}=await sharp(hc).metadata(),W=Math.round(width/2),H=Math.round(height/2)
  const rgb=await sharp(hc).removeAlpha().resize(W,H).raw().toBuffer(),al=await sharp(hc).ensureAlpha().extractChannel(3).resize(W,H).raw().toBuffer()
  const color=await sharp(rgb,{raw:{width:W,height:H,channels:3}}).joinChannel(al,{raw:{width:W,height:H,channels:1}}).webp({quality:90,alphaQuality:85,smartSubsample:true,exact:true,effort:6}).toBuffer()
  const normal=await sharp(hn).removeAlpha().resize(W>>1,H>>1).webp({quality:82,effort:6}).toBuffer()
  // one mesh with one material for each level
  const buf=r.listBuffers()[0],old=node.getMesh(),skin=node.getSkin(),parent=node.getParentNode()||r.listScenes()[0]
  const mat=doc.createMaterial('person').setDoubleSided(true).setMetallicFactor(0).setRoughnessFactor(.9).setAlphaMode('MASK').setAlphaCutoff(.42)
  mat.setBaseColorTexture(doc.createTexture('head_c').setImage(new Uint8Array(color)).setMimeType('image/webp')).setNormalTexture(doc.createTexture('head_n').setImage(new Uint8Array(normal)).setMimeType('image/webp'))
  levels.forEach((m,l)=>{const p=doc.createPrimitive().setMaterial(mat).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(m.idx)).setBuffer(buf))
    const A=(s,t,a)=>p.setAttribute(s,doc.createAccessor().setType(t).setArray(a).setBuffer(buf));A('POSITION','VEC3',new Float32Array(m.pos));A('NORMAL','VEC3',new Float32Array(m.nrm));A('TEXCOORD_0','VEC2',new Float32Array(m.uv));A('JOINTS_0','VEC4',new Uint8Array(m.joints));A('WEIGHTS_0','VEC4',new Float32Array(m.weights));A('_PART','SCALAR',new Uint8Array(m.part))
    const n=l?doc.createNode():node;n.setName('LOD'+l).setMesh(doc.createMesh('LOD'+l).addPrimitive(p)).setSkin(skin);if(l){parent.addChild(n);n.setMatrix(node.getMatrix())}})
  old.dispose();for(const t of r.listTextures())if(!/^head_[cn]$/.test(t.getName())||t.getMimeType()!=='image/webp')t.dispose()
  doc.createExtension(ALL_EXTENSIONS.find(e=>e.EXTENSION_NAME==='EXT_texture_webp')).setRequired(true)
  await doc.transform(prune({keepLeaves:true,keepAttributes:true}),reorder({encoder:MeshoptEncoder}),quantize({quantizationVolume:'scene',quantizePosition:14,quantizeNormal:8,quantizeTexcoord:14,quantizeGeneric:8,pattern:/^(POSITION|NORMAL|TEXCOORD_0|JOINTS_0|WEIGHTS_0)$/}))
  const skins=r.listSkins();const key=s=>s.getInverseBindMatrices().getArray().slice(0,32).map(v=>v.toFixed(5)).join();for(const n of r.listNodes()){const s=n.getSkin();if(s){const f=skins.find(q=>key(q)===key(s));if(f!==s)n.setSkin(f)}}
  await doc.transform(dedup(),prune({keepLeaves:true,keepAttributes:true}))
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER})
  await io.write(`${B}/final/${id}.glb`,doc)
  me.triangles=Object.fromEntries(levels.map((m,i)=>['LOD'+i,cnt(m)]));me.atlas=[W,H];me.extras=extra.map(x=>x[0]);fs.writeFileSync(`${B}/work/${id}.json`,JSON.stringify(me));console.log(id,JSON.stringify(me.triangles),W+'x'+H,'verts',levels.map(m=>m.n)+'','skins',r.listSkins().length,fs.statSync(`${B}/final/${id}.glb`).size>>10,'KB')
}
