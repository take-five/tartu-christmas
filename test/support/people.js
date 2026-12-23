import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { complete, describe } from '../../src/people/characters.js'
import { LightField } from '../../src/light/LightField.js'

const folder = new URL('../../public/people/', import.meta.url)
const { characters } = JSON.parse(readFileSync(new URL('manifest.json', folder)))
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const [HEADER, JSON_CHUNK] = [12, 0x4e4f534a]

/** Node has no pictures, so the materials are taken out of the file. */
function withoutMaterials(glb) {
  const length = glb.readUInt32LE(HEADER)
  const { images, textures, samplers, materials, ...scene } = JSON.parse(glb.subarray(HEADER + 8, HEADER + 8 + length))
  for (const { primitives } of scene.meshes ?? []) for (const primitive of primitives) delete primitive.material
  const text = Buffer.from(JSON.stringify(scene))
  const json = Buffer.concat([text, Buffer.alloc(-text.length & 3, ' ')])
  const rest = glb.subarray(HEADER + 8 + length)
  const head = Buffer.alloc(HEADER + 8)
  glb.copy(head, 0, 0, 8)
  head.writeUInt32LE(head.length + json.length + rest.length, 8)
  head.writeUInt32LE(json.length, HEADER)
  head.writeUInt32LE(JSON_CHUNK, HEADER + 4)
  return Buffer.concat([head, json, rest])
}

async function parse(name) {
  const glb = withoutMaterials(gunzipSync(readFileSync(new URL(name, folder))))
  return loader.parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '')
}

/** The real characters with these ids, or all of them, with their baked clips. */
export async function loadPeople(...ids) {
  const [rigs, moves, field] = [new Map(), new Map(), new LightField()]
  const found = []
  for (const entry of characters.filter(({ id }) => !ids.length || ids.includes(id))) {
    if (!moves.has(entry.animations)) moves.set(entry.animations, (await parse(entry.animations)).animations)
    const { scene } = await parse(entry.file)
    found.push(await complete(describe(entry), scene, moves.get(entry.animations), field, { rigs }))
  }
  return found
}
