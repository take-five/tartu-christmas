import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { turnOf } from './shapes.js'

const UP = new THREE.Vector3(0, 1, 0)

/**
 * Reads the pieces that tools/rooms/models.py made: a map from the name of a model to its geometry. The light of each corner of
 * each piece is in one texture, see baked.js, so the pieces of one kind are one draw call.
 */
export async function readModels(buffer) {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer, '')
  scene.updateMatrixWorld(true)
  const models = new Map()
  scene.traverse((o) => { if (o.isMesh) models.set(o.userData.name ?? o.name, geometryOf(o)) })
  return models
}

/** The same attributes as those of MeshBuilder.js, because one material draws both. */
function geometryOf({ geometry: source, matrixWorld }) {
  const { position, normal, uv, color, _cover: cover } = source.attributes
  const numbers = (attribute, size) => {
    const out = new Float32Array(position.count * size)
    for (let i = 0; i < position.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = attribute.getComponent(i, k)
    return new THREE.BufferAttribute(out, size)
  }
  const surf = new THREE.BufferAttribute(new Float32Array(position.count * 2), 2)
  for (let i = 0; i < position.count; i++) surf.setX(i, Math.round(cover.getX(i)))
  const geometry = new THREE.BufferGeometry().setIndex(source.index)
  for (const [name, attribute] of Object.entries({ position: numbers(position, 3), normal: numbers(normal, 3), uv: numbers(uv, 2), color: numbers(color, 3), surf })) geometry.setAttribute(name, attribute)
  return geometry.applyMatrix4(matrixWorld)
}

/**
 * Notes a model at a place in the frame of a piece, turned by `turn` radians. Returns false when the page has no models, and then
 * the piece draws its simple form. `builder.models` is the result of readModels.
 */
export function placed(builder, f, name, at = [0, 0, 0], turn = 0) {
  if (!builder.models) return false
  if (!builder.models.has(name)) throw new Error(`There is no model ${name}`)
  const matrix = turnOf(f).multiply(new THREE.Matrix4().makeRotationAxis(UP, turn)).setPosition(...f.at(...at))
  builder.placed ??= new Map()
  if (!builder.placed.has(name)) builder.placed.set(name, [])
  builder.placed.get(name).push(matrix)
  return true
}

/** The placed models in a fixed order, each with the number of its first corner in the list of all corners of all pieces. */
export function kindsOf({ models, placed: found = [] }) {
  let start = 0
  return [...found].map(([name, matrices]) => {
    const kind = { name, geometry: models.get(name), matrices, start }
    start += matrices.length * kind.geometry.attributes.position.count
    return kind
  })
}
export const cornersOf = (kinds) => kinds.reduce((sum, { geometry, matrices }) => sum + geometry.attributes.position.count * matrices.length, 0)

/** One mesh for each kind of piece. The material finds the light of a corner with `lightStart` and the number of the corner. */
export const meshesOf = (kinds, material) => kinds.map(({ geometry, matrices, start }) => {
  const own = new THREE.BufferGeometry().setIndex(geometry.index)
  for (const [name, attribute] of Object.entries(geometry.attributes)) own.setAttribute(name, attribute)
  const { count } = geometry.attributes.position
  own.setAttribute('lightStart', new THREE.InstancedBufferAttribute(Float32Array.from(matrices, (_, k) => start + k * count), 1))
  const mesh = new THREE.InstancedMesh(own, material, matrices.length)
  matrices.forEach((matrix, k) => mesh.setMatrixAt(k, matrix))
  // The page shows a single piece of each kind while it loads, and three.js would keep the size of that one.
  mesh.computeBoundingSphere()
  return Object.assign(mesh, { castShadow: false, receiveShadow: true })
})
