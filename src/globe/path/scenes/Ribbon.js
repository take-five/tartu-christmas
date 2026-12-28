import * as THREE from 'three'
import { rgb } from '../../../geo/MeshBuilder.js'

const PARTS = 14
const across = new THREE.Vector3()
const point = new THREE.Vector3()

/** Bands of cloth with stripes that hang between two points each. All of them are one mesh. */
export class Ribbon {
  constructor(material, { count = 1, wide = 0.15, colours = ['#c4202e', '#f3e6cf'] } = {}) {
    this.wide = wide
    const corners = count * PARTS * 8
    const geometry = new THREE.BufferGeometry()
    for (const name of ['position', 'normal', 'color']) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(corners * 3), 3))
    const tones = colours.map(rgb)
    const index = []
    for (let i = 0; i < corners; i++) geometry.attributes.color.setXYZ(i, ...tones[Math.floor(i / 8) % 2])
    // The lower four corners of a part are the side that looks down.
    for (let i = 0; i < corners; i += 8) index.push(i, i + 1, i + 2, i, i + 2, i + 3, i + 4, i + 6, i + 5, i + 4, i + 7, i + 6)
    geometry.setIndex(index)
    this.mesh = Object.assign(new THREE.Mesh(geometry, material), { frustumCulled: false, visible: false })
  }

  /** Hangs band `k` from one point to another, and its middle is `sag` metres lower than a straight line. */
  hang(k, from, to, sag) {
    const { position, normal } = this.mesh.geometry.attributes
    across.set(to.z - from.z, 0, from.x - to.x).normalize().multiplyScalar(this.wide / 2)
    const at = (t) => { point.copy(from).lerp(to, t); point.y -= 4 * sag * t * (1 - t); return point }
    for (let i = 0; i < PARTS; i++) {
      const base = (k * PARTS + i) * 8
      for (const [end, first] of [[i, 0], [i + 1, 1]]) {
        const { x, y, z } = at(end / PARTS)
        for (const [side, corner] of [[1, first ? 1 : 0], [-1, first ? 2 : 3]]) for (const face of [0, 4]) {
          position.setXYZ(base + face + corner, x + across.x * side, y, z + across.z * side)
          normal.setXYZ(base + face + corner, 0, face ? -1 : 1, 0)
        }
      }
    }
    position.needsUpdate = normal.needsUpdate = true
    this.mesh.visible = true
  }
}
