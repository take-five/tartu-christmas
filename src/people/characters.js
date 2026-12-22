import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { bakeClips, boneTexture } from './clips.js'
import { partMaterials } from './material.js'

/** Parts that take a colour per person. The other parts keep their textures. */
export const TINTED = ['coat', 'hat', 'scarf']

const ACTS = ['walk', 'idle', 'talk', 'drink', 'serve', 'skate']
const actOf = (name) => name.split('_')[0]

/**
 * Loads manifest.json: { characters: [{ id, file, age, animations, clips: { walk_a: { speed }, ... } }] }.
 * `animations` is a GLB with clips, shared by characters with the same rig.
 * The part of a clip name before "_" is its act. The rest tells variants apart.
 * `pause()` runs between small steps of work, so that the page can draw frames while people load.
 */
export async function loadCharacters(field, { folder = './people/', pause } = {}) {
  const read = async (file, as = 'arrayBuffer') => {
    const response = await fetch(folder + file)
    if (!response.ok) throw new Error(`${folder}${file} is missing (${response.status})`)
    return response[as]()
  }
  const { characters } = await read('manifest.json', 'json')
  const names = [...new Set(characters.flatMap((c) => [c.file, c.animations]))]
  const files = new Map(await Promise.all(names.map(async (name) => [name, await read(name)])))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const animations = new Map()
  const shared = { textures: new Map(), rigs: new Map() }
  const loaded = []
  for (const entry of characters) {
    if (!animations.has(entry.animations)) animations.set(entry.animations, (await loader.parseAsync(files.get(entry.animations), folder)).animations)
    const gltf = await loader.parseAsync(files.get(entry.file), folder)
    await pause?.()
    await shareTextures(gltf, shared.textures)
    loaded.push(await createCharacter(entry, gltf.scene, animations.get(entry.animations), field, { rigs: shared.rigs, pause }))
  }
  return loaded
}

/** Several characters wear the same coat, hat or scarf. Each file has its own copy of the image. */
async function shareTextures({ scene, parser }, known) {
  const materials = new Set()
  scene.traverse((o) => { if (o.isMesh) materials.add(o.material) })
  for (const material of materials) {
    for (const slot of ['map', 'normalMap']) {
      const texture = material[slot]
      if (!texture) continue
      const { extensions, source } = parser.json.textures[parser.associations.get(texture).textures]
      const image = parser.json.images[extensions?.EXT_texture_webp?.source ?? source]
      const key = `${slot} ${hash(await parser.getDependency('bufferView', image.bufferView))}`
      if (known.has(key) && known.get(key) !== texture) {
        texture.dispose()
        texture.image?.close?.()
        material[slot] = known.get(key)
      } else known.set(key, texture)
    }
  }
}

/** FNV-1a with the size. The browser has SHA only on secure pages. */
function hash(buffer) {
  let h = 0x811c9dc5
  for (const byte of new Uint8Array(buffer)) h = Math.imul(h ^ byte, 0x01000193)
  return `${buffer.byteLength}:${h >>> 0}`
}

/** `rigs` keeps the baked clips for the next characters with the same skeleton. */
export async function createCharacter(entry, scene, animations, field, { rigs = new Map(), pause } = {}) {
  scene.updateMatrixWorld(true)
  const meshes = []
  scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o) })
  const { bones } = meshes[0].skeleton
  // The files hold the skeleton in the pose in which the clothes were fitted.
  const rest = bones.map((b) => b.matrixWorld.clone())
  const key = `${entry.animations} ${rest.flatMap((m) => m.elements.map((v) => v.toFixed(3)))}`
  if (!rigs.has(key)) {
    const played = animations.filter(({ name }) => ACTS.includes(actOf(name)))
    const bake = await bakeClips(scene, bones, rest.map((m) => m.clone().invert()), played, pause)
    rigs.set(key, { bake, texture: boneTexture(bake) })
  }
  const { bake, texture } = rigs.get(key)

  const acts = {}
  const clips = {}
  for (const [name, clip] of Object.entries(bake.clips)) {
    clips[name] = { ...clip, speed: entry.clips[name]?.speed ?? 0 }
    acts[actOf(name)] = [...(acts[actOf(name)] ?? []), name]
  }
  const materials = new Map()
  const levels = [[], [], []]
  for (const mesh of meshes) {
    if (mesh.skeleton.bones.some((b, i) => b !== bones[i])) throw new Error(`${entry.id}: the meshes use different bone lists`)
    const { name } = mesh.material
    if (!materials.has(name)) materials.set(name, partMaterials(mesh.material, texture, field, TINTED.includes(name)))
    const geometry = partGeometry(mesh, new THREE.Matrix4().multiplyMatrices(rest[0], mesh.skeleton.boneInverses[0]))
    levels[levelOf(mesh)].push({ name, geometry, ...materials.get(name) })
  }
  return { ...entry, bake, bones: texture, clips, acts, levels }
}

function levelOf(object) {
  for (let o = object; o; o = o.parent) {
    const found = /LOD(\d)/i.exec(o.name)
    if (found) return Number(found[1])
  }
  return 0
}

/** Moves a mesh from its own compressed number range to the range that all parts share. */
function partGeometry({ geometry: source }, matrix) {
  const { position, normal, uv, skinIndex, skinWeight } = source.attributes
  const at = new THREE.Vector3()
  const points = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) at.fromBufferAttribute(position, i).applyMatrix4(matrix).toArray(points, i * 3)
  const geometry = new THREE.BufferGeometry().setIndex(source.index)
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3))
  for (const [name, attribute] of Object.entries({ normal, uv, skinIndex, skinWeight })) geometry.setAttribute(name, attribute)
  return geometry
}
