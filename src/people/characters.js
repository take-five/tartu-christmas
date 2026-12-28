import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { lightMoves } from './candles.js'
import { bakeClips, boneTexture } from './clips.js'
import { markOf, measureFace } from './face.js'
import { lidOf, pivotOf } from './gaze.js'
import { gesturesOf } from './gestures.js'
import { heldMoves } from './holds.js'
import { REACH, personMaterial } from './material.js'
import { short } from './moves/Rig.js'
import { movesFrom, withMoves } from './moves/index.js'
import { talkingWalk } from './moves/walkTalk.js'

export const ACTS = ['walk', 'idle', 'talk', 'drink', 'serve', 'skate', 'glide', 'cling', 'listen', 'fidget', 'sit', 'dine', 'dine-explain', 'sip', 'bite', 'rideHigh', 'rideLow', 'pull', 'drive', 'reins', 'fish', 'shovel', 'shovelRest', 'scoop', 'throw', 'duck', 'packSmall', 'packLarge', 'rollSmall', 'rollLarge', 'heave', 'hold', 'putOn', 'armsOn', 'carryBall', 'pat', 'reach']
const actOf = (name) => name.split('_')[0]

/**
 * What is known about a character before its file arrives, from an entry of manifest.json:
 * { id, file, face, sex, age, size, animations, clips: { walk_a: { speed, duration }, ... } }.
 * The part of a clip name before "_" is its act. The rest tells variants apart. `music` is for gesturesOf().
 */
export function describe(entry, music) {
  const all = withMoves(entry)
  const names = Object.keys(all).filter((name) => ACTS.includes(actOf(name)))
  const clips = Object.fromEntries(names.map((name) => [name, { ...all[name] }]))
  const held = [...heldMoves(entry), ...gesturesOf(entry, music), ...lightMoves(entry), ...talkingWalk(entry)]
  for (const { name, base, cycles = 1 } of held) clips[name] = { ...entry.clips[base], duration: entry.clips[base].duration * cycles }
  return { ...entry, clips, acts: Object.groupBy(names, actOf), held }
}

/** The files are packed with gzip. Some servers tell the browser to unpack them, and others send them as they are. */
export async function unpacked(buffer) {
  const [a, b] = new Uint8Array(buffer, 0, 2)
  if (a !== 0x1f || b !== 0x8b) return buffer
  return new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

/**
 * Reads manifest.json: { sheet, first, characters }. `characters` are complete from the start for everything
 * but drawing. `arrivals` gives them one by one when they can be drawn. `twins` maps an id to the same person
 * without a coat and a hat, and `complete(twin)` gets the file of a twin after all arrivals. The files of the first ones are
 * fetched before all others, so that the first people come early.
 * `pause()` runs between small steps of work, so that the page can draw frames while people load.
 * `tallest` is the largest side of a texture on this device.
 */
export async function loadCharacters(field, { folder = './people/', pause, tallest } = {}) {
  const read = async (file, as = 'arrayBuffer') => {
    const response = await fetch(folder + file)
    if (!response.ok) throw new Error(`${folder}${file} is missing (${response.status})`)
    return response[as]()
  }
  const { characters: entries, first = entries.length, sheet: images } = await read('manifest.json', 'json')
  const characters = entries.map((entry) => describe(entry))
  const files = new Map()
  const fetchFor = (list) => Promise.all(list.flatMap((c) => [c.file, c.animations]).map((name) => {
    if (!files.has(name)) files.set(name, read(name))
    return files.get(name)
  }))
  const [sheet] = await Promise.all([images && readSheet(images, read), fetchFor(characters.slice(0, first))])
  const rest = fetchFor(characters.slice(first))
  // The loop below reports the error, and until then nobody waits for it.
  rest.catch(() => {})
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const parse = async (buffer) => loader.parseAsync(await unpacked(await buffer), folder)
  const animations = new Map()
  const rigs = new Map()

  async function* arrivals() {
    for (const [i, character] of characters.entries()) {
      if (i === first) await rest
      const { file, animations: moves } = character
      if (!animations.has(moves)) animations.set(moves, (await parse(files.get(moves))).animations)
      const { scene } = await parse(files.get(file))
      files.delete(file)
      await pause?.()
      yield await complete(character, scene, animations.get(moves), field, { rigs, sheet, pause, tallest })
    }
  }
  const twins = new Map(entries.filter(({ indoors }) => indoors).map((entry) => [entry.id, { ...describe(entry), isTwin: true }]))
  const completeTwin = async (twin) => complete(twin, (await parse(read(twin.indoors))).scene, animations.get(twin.animations), field, { rigs, sheet, pause, tallest })
  return { characters, first, arrivals: arrivals(), twins, complete: completeTwin }
}

/** All cloth is grey in one image, and people bring the colours. One byte per pixel is enough for that. */
async function readSheet({ colour, normal }, read) {
  const texture = async (file, format) => {
    const image = await createImageBitmap(await read(file, 'blob'), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    return Object.assign(new THREE.Texture(image), { format, flipY: false, anisotropy: 4, needsUpdate: true })
  }
  const [grey, bumps] = await Promise.all([texture(colour, THREE.RedFormat), texture(normal, THREE.RGFormat)])
  return { colour: grey, normal: bumps }
}

/** Adds the drawable part to a character. `rigs` keeps the baked clips for the next characters with the same skeleton. */
export async function complete(character, scene, animations, field, { rigs = new Map(), sheet, pause, tallest } = {}) {
  scene.updateMatrixWorld(true)
  const meshes = []
  scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o) })
  const { bones } = meshes[0].skeleton
  if (meshes.some(({ skeleton }) => skeleton.bones.some((b, i) => b !== bones[i]))) throw new Error(`${character.id}: the meshes use different bone lists`)
  // The files hold the skeleton in the pose in which the clothes were fitted.
  const rest = bones.map((b) => b.matrixWorld.clone())
  const key = [...rigs.keys()].find((known) => known.animations === character.animations && isSame(known.rest, rest)) ?? { animations: character.animations, rest }
  if (!rigs.has(key)) {
    const held = character.held.map((move) => {
      const base = animations.find(({ name }) => name === move.base)
      return { ...move, base, duration: base.duration * (move.cycles ?? 1) }
    })
    const moves = [...movesFrom(animations, character), ...held]
    const played = [...animations.filter(({ name }) => character.clips[name] && !moves.some((move) => move.name === name)), ...moves]
    const bake = await bakeClips(scene, bones, rest.map((m) => m.clone().invert()), played, { pause, tallest })
    rigs.set(key, { bake, texture: boneTexture(bake) })
  }
  const { bake, texture } = rigs.get(key)
  // For things that people wear or hold. The names are those of moves/Rig.js.
  const skeleton = { names: bones.map((b) => short(b.name)), rest }
  skeleton.pivot = pivotOf(skeleton)
  for (const [name, clip] of Object.entries(character.clips)) Object.assign(clip, bake.clips[name])

  const { map, normalMap } = meshes[0].material
  if (map) map.anisotropy = 4
  // The third part of a normal follows from the other two.
  if (normalMap) Object.assign(normalMap, { format: THREE.RGFormat, needsUpdate: true })
  const placing = (mesh) => new THREE.Matrix4().multiplyMatrices(rest[0], mesh.skeleton.boneInverses[0])
  const first = meshes.find((mesh) => levelOf(mesh) === 0) ?? meshes[0]
  const face = measureFace(first.geometry, placing(first), character.eye)
  const material = personMaterial({ map, normalMap }, { bones: texture, sheet, eye: character.eye, pivot: skeleton.pivot, lid: lidOf(meshes[0].geometry.attributes, placing(meshes[0]), character.eye), face, hairIs: character.hairIs }, field)
  const levels = meshes
    .toSorted((a, b) => levelOf(a) - levelOf(b))
    .map((mesh) => personGeometry(mesh, placing(mesh), mesh === first ? face : null))
  return Object.assign(character, { skeleton, bake, bones: texture, material, levels, face })
}

/** The files round the same skeleton in different ways, by less than a hundredth of a millimetre. */
const isSame = (a, b) => a.length === b.length && a.every((m, i) => m.elements.every((v, k) => Math.abs(v - b[i].elements[k]) < 1e-4))

function levelOf(object) {
  for (let o = object; o; o = o.parent) {
    const found = /LOD(\d)/i.exec(o.name)
    if (found) return Number(found[1])
  }
  return 0
}

/** Moves a mesh from its own compressed number range to the range of the skeleton. The part of the person and the share of the jaw fill the fourth number. */
function personGeometry({ geometry: source }, matrix, face) {
  const { position, normal, uv, skinIndex, skinWeight, _part: part } = source.attributes
  const at = new THREE.Vector3()
  const points = new Int16Array(position.count * 4)
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i).applyMatrix4(matrix)
    const kind = part?.getX(i) ?? 0
    points[i * 4 + 3] = face && kind === 0 ? markOf(face, at, normal.getY(i)) : kind
    at.multiplyScalar(32767 / REACH).round().toArray(points, i * 4)
  }
  const shared = new THREE.InterleavedBuffer(points, 4)
  const geometry = new THREE.BufferGeometry().setIndex(source.index)
  geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(shared, 3, 0, true))
  geometry.setAttribute('part', new THREE.InterleavedBufferAttribute(shared, 1, 3))
  for (const [name, attribute] of Object.entries({ normal, uv, skinIndex, skinWeight })) geometry.setAttribute(name, attribute)
  return geometry
}
