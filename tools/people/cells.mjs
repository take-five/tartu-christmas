// Where each cloth image lies in the shared sheet of 2048 x 3072 pixels.
export const PARTS=['skin','hair','trousers','shoes','gloves','coat','hat','scarf','pack','bag','cup','apron']
export const SHEET=[2048,3072]
import fs from 'fs'
const cfg=JSON.parse(fs.readFileSync(new URL('./people.json',import.meta.url)));export const ids=Object.keys(cfg)
export const garments=[...new Set(ids.map(i=>cfg[i].garment))]
if(garments.length>13||ids.length>32)throw Error('the sheet is full')
const big=n=>[(n%4)*512,Math.floor(n/4)*512,512]
export function cellOf(name,id,c){if(name==='coat')return big(garments.indexOf(c.garment));if(name==='hat')return big(13);if(name==='scarf')return big(14);if(['pack','bag','cup'].includes(name))return big(15)
 if(['trousers','shoes','gloves'].includes(name)){const n=ids.indexOf(id);return [(n%8)*256,2048+Math.floor(n/8)*256,256]}return null}
/** Coordinates of glTF start at the top left. The scarf repeats, so it keeps its own coordinates, divided by 8. */
export function place(uv,name,[x,y,s]){
 if(name==='scarf'){let u0=Infinity,v0=Infinity;for(let i=0;i<uv.length;i+=2){u0=Math.min(u0,uv[i]);v0=Math.min(v0,uv[i+1])}for(let i=0;i<uv.length;i+=2){uv[i]=(uv[i]-Math.floor(u0))/8;uv[i+1]=(uv[i+1]-Math.floor(v0))/8;if(uv[i]>1||uv[i+1]>1)throw Error('scarf uv')}return}
 for(let i=0;i<uv.length;i+=2){uv[i]=(x+Math.min(.998,Math.max(.002,uv[i]))*s)/SHEET[0];uv[i+1]=(y+Math.min(.998,Math.max(.002,uv[i+1]))*s)/SHEET[1]}}
