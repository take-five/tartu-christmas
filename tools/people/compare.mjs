// Compares people that build.sh made with the ones in public/people. Usage: node compare.mjs <work folder> <id> ...
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import sharp from 'sharp'

const [work, ...ids] = process.argv.slice(2)
const published = new URL('../../public/people/', import.meta.url).pathname
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })

async function read(folder, id) {
  const packed = readFileSync(`${folder}${id}.glb.gz`)
  const bytes = gunzipSync(packed)
  const root = (await io.readBinary(new Uint8Array(bytes))).getRoot()
  const primitives = root.listMeshes().flatMap((mesh) => mesh.listPrimitives())
  const facts = {
    meshes: root.listMeshes().length,
    triangles: primitives.map((primitive) => primitive.getIndices().getCount() / 3).join(),
    vertices: primitives.map((primitive) => primitive.getAttribute('POSITION').getCount()).join(),
    bones: root.listSkins()[0]?.listJoints().length ?? 0,
    clips: root.listAnimations().length,
    bytes: packed.length,
  }
  return { bytes, root, primitives, facts }
}

/** The largest distance from a vertex of the first level to the nearest vertex of the other file. The file stores places between -1 and 1. */
function distance(a, b) {
  const points = [a, b].map(({ primitives }) => {
    const position = primitives[0].getAttribute('POSITION')
    return Array.from({ length: position.getCount() }, (_, i) => position.getElement(i, []))
  })
  return Math.max(...points[0].map((p) => Math.min(...points[1].map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))))
}

const raw = (image) => sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
async function pictures(a, b) {
  const [x, y] = await Promise.all([a, b].map(raw))
  if (x.info.width !== y.info.width || x.info.height !== y.info.height) return 'other size'
  let sum = 0
  for (let i = 0; i < x.data.length; i++) sum += Math.abs(x.data[i] - y.data[i])
  return +(sum / x.data.length).toFixed(3)
}

for (const id of ids) {
  const [old, made] = await Promise.all([read(published, id), read(`${work}/final/`, id)])
  if (old.bytes.equals(made.bytes)) {
    console.log(id, 'equal, byte by byte', JSON.stringify(old.facts))
    continue
  }
  console.log(id, 'different')
  for (const key of Object.keys(old.facts)) console.log(`  ${key}: published ${old.facts[key]}, built ${made.facts[key]}`)
  if (!old.primitives.length) continue
  console.log('  largest distance between vertices, in the numbers of the file:', distance(made, old).toFixed(5))
  const images = [old, made].map(({ root }) => root.listTextures().map((texture) => texture.getImage()))
  for (const i of images[0].keys()) console.log(`  mean difference of picture ${i}, of 255:`, await pictures(images[0][i], images[1][i]))
}
for (const name of ['clothes', 'clothes-normals']) console.log(name, 'mean difference, of 255:', await pictures(`${published}${name}.webp`, `${work}/final/${name}.webp`))
