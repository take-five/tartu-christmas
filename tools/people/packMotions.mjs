import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';import {resample,prune,dedup,quantize} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';import fs from 'fs'
await MeshoptEncoder.ready;await MeshoptDecoder.ready
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder}),B=process.argv[2]
fs.mkdirSync(`${B}/final`,{recursive:true})
for(const g of process.argv.slice(3)){const d=await io.read(`${B}/work/anim-${g}.glb`),r=d.getRoot()
 for(const a of r.listAnimations()){let t0=Infinity;for(const s of a.listSamplers())t0=Math.min(t0,s.getInput().getMin([])[0])
  const seen=new Set();for(const s of a.listSamplers()){const i=s.getInput();if(!seen.has(i)){seen.add(i);i.setArray(i.getArray().map(v=>v-t0))}}
  for(const c of a.listChannels()){const p=c.getTargetPath(),n=c.getTargetNode();if(p==='scale'||(p==='translation'&&n.getName()!=='Bip01'))c.dispose()}}
 for(const n of r.listNodes())if(n.getMesh())n.setMesh(null)
 for(const s of r.listSkins())s.dispose()
 await d.transform(resample({tolerance:2e-4}),dedup(),prune({keepLeaves:true}),quantize())
 d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER})
 await io.write(`${B}/final/animations-${g}.glb`,d);console.log(g,r.listAnimations().map(a=>a.getName()+':'+Math.max(...a.listSamplers().map(s=>s.getInput().getMax([])[0])).toFixed(2)).join(' '),r.listNodes().length,'nodes',fs.statSync(`${B}/final/animations-${g}.glb`).size>>10,'KB')}
