import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { LightField } from '../../src/light/LightField.js'
import { complete, describe } from '../../src/people/characters.js'

const read = (name) => readFileSync(new URL(`../../public/people/${name}`, import.meta.url))
const manifest = JSON.parse(read('manifest.json'))

/** Node can not decode pictures, so the file loses its materials. */
function withoutPictures(file) {
  const size = file.readUInt32LE(12)
  const { images, textures, samplers, materials, ...json } = JSON.parse(file.toString('utf8', 20, 20 + size))
  for (const { primitives } of json.meshes ?? []) for (const primitive of primitives) delete primitive.material
  const text = Buffer.from(JSON.stringify(json).padEnd(size, ' '))
  return Buffer.concat([file.subarray(0, 20), text, file.subarray(20 + size)])
}

async function parse(name) {
  const file = withoutPictures(gunzipSync(read(name)))
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(new Uint8Array(file).buffer, '')
}

/** Everything that is known about the characters without their files. */
export const known = new Map(manifest.characters.map((entry) => [entry.id, describe(entry)]))

/** The real characters with these names, as the page has them. `music` is for gesturesOf(). */
export async function readCharacters(ids, music) {
  const field = new LightField()
  const rigs = new Map()
  const found = new Map()
  for (const id of new Set(ids)) {
    const entry = manifest.characters.find((c) => c.id === id)
    const { animations } = await parse(entry.animations)
    const { scene } = await parse(entry.file)
    found.set(id, await complete(describe(entry, music), scene, animations, field, { rigs }))
  }
  return found
}
