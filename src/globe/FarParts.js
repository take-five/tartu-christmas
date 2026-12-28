import * as THREE from 'three'
import { toGeometry } from '../geo/MeshBuilder.js'

const joined = (Kind, arrays) => {
  const all = new Kind(arrays.reduce((sum, { length }) => sum + length, 0))
  let at = 0
  for (const array of arrays) { all.set(array, at); at += array.length }
  return all
}

/** The colours of tiles/pack.js are half floats with a fourth number, and three.js would make another shader for four. */
const colours = (halves) => Float32Array.from({ length: (halves.length / 4) * 3 }, (_, i) => THREE.DataUtils.fromHalfFloat(halves[Math.floor(i / 3) * 4 + (i % 3)]))
/** The normals of tiles/pack.js have three signed numbers of 10 bits. */
const normals = (bits) => Float32Array.from({ length: bits.length * 3 }, (_, i) => ((bits[Math.floor(i / 3)] << (22 - 10 * (i % 3))) >> 22) / 511)
const opened = ({ color, normal, ...arrays }) => ({ ...arrays, color: colours(color), ...(normal && { normal: normals(normal) }) })

/** All parts as one geometry. The corners of each one are counted on from those before it. */
function together(parts) {
  if (!parts.length) return new THREE.BufferGeometry()
  const out = {}
  for (const name of Object.keys(parts[0])) if (name !== 'index') out[name] = joined(Float32Array, parts.map((part) => part[name]))
  if (parts[0].index) {
    let corners = 0
    out.index = joined(Uint32Array, parts.map(({ index, position }) => {
      const from = corners
      corners += position.length / 3
      return Uint32Array.from(index, (i) => i + from)
    }))
  }
  return toGeometry(out)
}

/** The small lights and the windows of all distant tiles, each as one draw call. A tile has only a few of them, and alone they took about 45 calls. */
export class FarParts {
  #kinds = {}

  /** Tiles.js calls it with its scene and its materials. */
  start(scene, materials) {
    const add = (name, mesh) => {
      this.#kinds[name] = { mesh: Object.assign(mesh, { frustumCulled: false, visible: false }), parts: new Map(), isOld: false }
      scene.add(mesh)
    }
    add('bulbs', Object.assign(new THREE.Points(new THREE.BufferGeometry(), materials.bulbs), { renderOrder: 3 }))
    add('window', Object.assign(new THREE.Mesh(new THREE.BufferGeometry(), materials.window), { receiveShadow: true }))
  }

  get names() {
    return Object.keys(this.#kinds)
  }

  /** `part` is what Tiles.js gets from the worker, or nothing for a tile that is near now or has gone. */
  set(tile, name, part) {
    const kind = this.#kinds[name]
    if (!part && !kind.parts.has(tile)) return
    if (part) kind.parts.set(tile, opened(part.arrays))
    else kind.parts.delete(tile)
    kind.isOld = true
  }

  /** Call once per frame. Several tiles can change in one. */
  update() {
    const kind = Object.values(this.#kinds).find(({ isOld }) => isOld)
    if (!kind) return
    const { mesh, parts } = kind
    kind.isOld = false
    mesh.geometry.dispose()
    mesh.geometry = together([...parts.values()])
    mesh.visible = parts.size > 0
  }
}
