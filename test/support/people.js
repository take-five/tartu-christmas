import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { complete, describe } from '../../src/people/characters.js'
import { Wardrobe } from '../../src/people/Wardrobe.js'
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

/** A file of a person without its materials. */
export const readPerson = (name) => withoutMaterials(gunzipSync(readFileSync(new URL(name, folder))))

async function parse(name) {
  const glb = readPerson(name)
  return loader.parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '')
}

/** A wardrobe whose files are there at once. Nothing is drawn, so nothing is freed. */
export const wardrobeOf = (people) => new Wardrobe({ twins: new Map(people.filter(({ indoors }) => indoors).map((c) => [c.id, { ...c, isTwin: true }])), load: async () => {}, remove: () => {} })

/** The real characters with these ids, or all of them, with their baked clips. */
export const loadPeople = (...ids) => load(ids, (entry) => entry.file)
/** The same people without their coats and hats. */
export const loadTwins = (...ids) => load(ids, (entry) => entry.indoors)

async function load(ids, fileOf) {
  const [rigs, moves, field] = [new Map(), new Map(), new LightField()]
  const found = []
  for (const entry of characters.filter((c) => fileOf(c) && (!ids.length || ids.includes(c.id)))) {
    if (!moves.has(entry.animations)) moves.set(entry.animations, (await parse(entry.animations)).animations)
    const { scene } = await parse(fileOf(entry))
    found.push(await complete(describe(entry), scene, moves.get(entry.animations), field, { rigs }))
  }
  return found
}
