import * as THREE from 'three'
import { FAR_RING, TILE } from '../tiles/grid.js'

const SLOTS = (2 * FAR_RING + 1) ** 2
const CELLS = 4
const ROW = CELLS + 1
const SNOW = [0.5, 0.54, 0.62]

/** Plain snow in place of tiles that are still being built, so the player does not see a hole in the ground. */
export class GroundPatches {
  shown = ''

  constructor(scene, material, ground) {
    this.ground = ground
    const g = new THREE.BufferGeometry()
    const count = SLOTS * ROW * ROW
    for (const [name, values] of Object.entries({ position: [0, 0, 0], normal: [0, 1, 0], color: SNOW })) {
      g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => values[i % 3]), 3))
    }
    const index = []
    for (let slot = 0; slot < SLOTS; slot++) for (let k = 0; k < CELLS; k++) for (let i = 0; i < CELLS; i++) {
      const a = slot * ROW * ROW + k * ROW + i
      index.push(a, a + ROW, a + 1, a + 1, a + ROW, a + ROW + 1)
    }
    g.setIndex(index)
    this.mesh = new THREE.Mesh(g, material)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    scene.add(this.mesh)
  }

  /** `missing` is a list of tiles { key, tx, tz }. */
  show(missing) {
    const shown = missing.map((t) => t.key).join()
    if (shown === this.shown) return
    this.shown = shown
    const { geometry } = this.mesh
    const { position } = geometry.attributes
    missing.forEach(({ tx, tz }, slot) => {
      for (let k = 0, v = slot * ROW * ROW; k < ROW; k++) for (let i = 0; i < ROW; i++, v++) {
        const [x, z] = [(tx + i / CELLS) * TILE, (tz + k / CELLS) * TILE]
        position.setXYZ(v, x, this.ground(x, z) - 0.3, z)
      }
    })
    position.needsUpdate = true
    geometry.setDrawRange(0, missing.length * CELLS * CELLS * 6)
    this.mesh.visible = missing.length > 0
  }
}
