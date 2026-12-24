import sharp from 'sharp';import fs from 'fs';import {SHEET,cellOf,garments,ids} from './cells.mjs'
// A person or coat that was not built here keeps its place in the published sheet, because a build of all people needs 1.6 GB of sources.
const now=new URL('../../public/people/',import.meta.url).pathname
const B=process.argv[2],[W,H]=SHEET,tiles=[...garments.map(g=>['coat-'+g,cellOf('coat',0,{garment:g})]),['hat',cellOf('hat')],['scarf',cellOf('scarf')],['bag',cellOf('bag')],...ids.map(i=>['legs-'+i,cellOf('shoes',i)])]
for(const [k,scale] of [['c',1],['n',.5]]){const ov=[]
 for(const [t,[x,y,s]] of tiles){const f=`${B}/tiles/${t}_${k}.png`;if(!fs.existsSync(f)){ov.push({input:await sharp(`${now}clothes${k==='n'?'-normals':''}.webp`).removeAlpha().extract({left:x*scale,top:y*scale,width:s*scale,height:s*scale}).png().toBuffer(),left:x*scale,top:y*scale});continue}const z=s*scale
  let im
  if(t==='scarf'){const e=4*scale,q=z-2*e,one=await sharp(f).removeAlpha().resize(q,q).png().toBuffer();const three=await sharp({create:{width:q*3,height:q*3,channels:3,background:'#000'}}).composite([0,1,2].flatMap(a=>[0,1,2].map(b=>({input:one,left:a*q,top:b*q})))).png().toBuffer();im=await sharp(three).extract({left:q-e,top:q-e,width:z,height:z}).png().toBuffer()}
  else im=await sharp(f).removeAlpha().resize(z,z,{fit:'fill'}).png().toBuffer()
  ov.push({input:im,left:x*scale,top:y*scale})}
 let s=sharp(await sharp({create:{width:W*scale,height:H*scale,channels:3,background:k==='c'?'#b0b0b0':'#8080ff'}}).composite(ov).png().toBuffer());if(k==='c')s=s.greyscale()
 const f=`${B}/final/clothes${k==='n'?'-normals':''}.webp`;await s.webp({quality:80,effort:6,smartSubsample:k==='n'}).toFile(f);console.log(f,fs.statSync(f).size>>10,'KB')}
