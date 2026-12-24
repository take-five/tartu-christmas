import * as THREE from 'three'

/** One height for every 2 m, as in the centre, over 1 km. The fog hides everything beyond. */
const STEP = 2
const ACROSS = 512
const BLOCK = 32
const BLOCKS = ACROSS / BLOCK
export const SPAN = STEP * ACROSS
const SIZE = STEP * BLOCK

const mod = (a, n) => ((a % n) + n) % n

/**
 * The ground around the viewer for shaders. World node i is in texel i mod 512, so a move changes only the
 * blocks that enter, and the texture repeats. Half floats keep 3 cm at the top of the hill.
 */
export class TerrainWindow {
  dirty = new Set()
  held = new Array(BLOCKS * BLOCKS)

  constructor(bed) {
    this.bed = bed
    this.data = new Uint16Array(ACROSS * ACROSS)
    // copyTextureToTexture uploads from memory only if its source was never used for drawing.
    ;[this.source, this.texture] = [0, 1].map(() => {
      const texture = new THREE.DataTexture(this.data, ACROSS, ACROSS, THREE.RedFormat, THREE.HalfFloatType)
      texture.minFilter = texture.magFilter = THREE.LinearFilter
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping
      texture.needsUpdate = true
      return texture
    })
  }

  /** Marks the blocks that enter. Returns how many blocks the window moved. */
  moveTo(x, z) {
    const [bx, bz] = [Math.round(x / SIZE), Math.round(z / SIZE)]
    if (this.bx === bx && this.bz === bz) return 0
    const moved = Math.max(Math.abs(bx - this.bx), Math.abs(bz - this.bz))
    Object.assign(this, { bx, bz })
    const [x0, z0] = [bx - BLOCKS / 2, bz - BLOCKS / 2]
    for (let slot = 0; slot < this.held.length; slot++) {
      const at = [x0 + mod((slot % BLOCKS) - x0, BLOCKS), z0 + mod(Math.floor(slot / BLOCKS) - z0, BLOCKS)]
      const last = this.held[slot]
      if (last && last[0] === at[0] && last[1] === at[1]) continue
      this.held[slot] = at
      this.dirty.add(slot)
    }
    return Number.isNaN(moved) ? Infinity : moved
  }

  /** The ground in a box has changed, because a part of the city was loaded. */
  refresh([x0, x1, z0, z1]) {
    this.held.forEach(([bx, bz], slot) => {
      if ((bx + 1) * SIZE >= x0 && bx * SIZE <= x1 && (bz + 1) * SIZE >= z0 && bz * SIZE <= z1) this.dirty.add(slot)
    })
  }

  /** Computes dirty blocks until `budget` milliseconds have passed, and at least one. */
  fill(budget = Infinity, onBlock) {
    const end = performance.now() + budget
    for (const [i0, k0] of this.filling()) {
      onBlock?.(i0, k0, BLOCK)
      if (performance.now() >= end) return
    }
  }

  /** Computes one dirty block in each step. */
  *filling() {
    for (const slot of this.dirty) {
      this.dirty.delete(slot)
      const [bx, bz] = this.held[slot]
      const [i0, k0] = [(slot % BLOCKS) * BLOCK, Math.floor(slot / BLOCKS) * BLOCK]
      for (let k = 0; k < BLOCK; k++) for (let i = 0; i < BLOCK; i++) {
        this.data[(k0 + k) * ACROSS + i0 + i] = THREE.DataUtils.toHalfFloat(this.bed((bx * BLOCK + i) * STEP, (bz * BLOCK + k) * STEP))
      }
      yield [i0, k0]
    }
  }

  /** Height that a shader reads at a node. */
  at(x, z) {
    return THREE.DataUtils.fromHalfFloat(this.data[mod(Math.round(z / STEP), ACROSS) * ACROSS + mod(Math.round(x / STEP), ACROSS)])
  }
}

/** GLSL coordinates of a place. The first texel is centred on 0. */
export const TERRAIN_UV = `( xz + ${(STEP / 2).toFixed(1)} ) / ${SPAN.toFixed(1)}`
