import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { unpacked } from '../../people/characters.js'

/** At most about this many milliseconds of a picture go into joining the parts. */
const STEP_MS = 3
/** The parts with this name are clear glass, and the others are solid. */
const GLASS = 'glass'

async function fetched() {
  const response = await fetch('./bus/cabin.glb.gz')
  if (!response.ok) throw new Error(`the file is missing (${response.status})`)
  return response.arrayBuffer()
}

/** Joins parts to one geometry with the attributes of Shape.js, so that one draw call shows them. `pause` runs between the parts. */
async function joined(parts, pause) {
  const sum = (count) => parts.reduce((all, { geometry }) => all + count(geometry), 0)
  const corners = sum((g) => g.attributes.position.count)
  const [position, normal, color] = [new Float32Array(corners * 3), new Int8Array(corners * 4), new Float32Array(corners * 3)]
  const [uv, part] = [new Float32Array(corners * 2), new Uint8Array(corners * 4)]
  const index = new Uint32Array(sum((g) => g.index.count))
  const [v, turned] = [new THREE.Vector3(), new THREE.Matrix3()]
  let [first, next, since] = [0, 0, performance.now()]
  for (const { geometry, matrixWorld } of parts) {
    const { position: places, normal: ways, color: colours, uv: metres, _cover: kinds } = geometry.attributes
    turned.getNormalMatrix(matrixWorld)
    // Each seat has another piece of the fabric.
    const [along, across] = [matrixWorld.elements[14] * 1.7, matrixWorld.elements[12] * 2.3]
    for (let i = 0, k = first; i < places.count; i++, k++) {
      v.fromBufferAttribute(places, i).applyMatrix4(matrixWorld).toArray(position, k * 3)
      v.fromBufferAttribute(ways, i).applyMatrix3(turned).normalize().multiplyScalar(127).round().toArray(normal, k * 4)
      for (let c = 0; c < 3; c++) color[k * 3 + c] = colours.getComponent(i, c)
      uv.set([metres.getX(i) + across, metres.getY(i) + along], k * 2)
      part[k * 4] = Math.round(kinds.getX(i))
    }
    for (const i of geometry.index.array) index[next++] = first + i
    first += places.count
    if (performance.now() < since + STEP_MS) continue
    await pause()
    since = performance.now()
  }
  const out = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1))
  const attributes = { position: [position, 3], normal: [normal, 4, true], color: [color, 3], uv: [uv, 2], part: [part, 4] }
  for (const [name, [numbers, size, isShare]] of Object.entries(attributes)) out.setAttribute(name, new THREE.BufferAttribute(numbers, size, isShare))
  return out
}

/** The cabin that tools/bus/models.py made, as [solid, glass] geometries in the axes of the bus. The file has one seat and the places of all of them. */
export async function readCabin({ load = fetched, pause = () => {} } = {}) {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await unpacked(await load()), '')
  scene.updateMatrixWorld(true)
  const parts = []
  scene.traverse((o) => { if (o.isMesh) parts.push(o) })
  const isGlass = (o) => o.name.startsWith(GLASS)
  return [await joined(parts.filter((o) => !isGlass(o)), pause), await joined(parts.filter(isGlass), pause)]
}
