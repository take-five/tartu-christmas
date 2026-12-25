import { packColour, packPart } from './packLight.js'

export const ACROSS = 256
export const BLOCK = 8
export const BLOCKS = ACROSS / BLOCK

/**
 * Light above `from` grows slower and stays below `from + room`. Without this, a pale wall 1 m from a lamp gets ten times
 * the light of the street, and it is white with a wide glow. Light on the ground is seldom above `from`.
 * The numbers were chosen by eye in pictures of Lai 36 and Jaani 20.
 */
const SOFT = { from: 2.4, room: 1.2 }
function soften(brightness) {
  const over = brightness - SOFT.from
  return over > 0 ? SOFT.from + (over * SOFT.room) / (over + SOFT.room) : brightness
}

const mod = (a, n) => ((a % n) + n) % n
const key = (bx, bz) => (bx + 32768) * 65536 + bz + 32768

/**
 * The summed light around one point, on a grid that is fixed to the world.
 * World cell i is stored in slot i mod 256. A move therefore changes only the
 * blocks that enter the window, and values that stay do not change.
 * A block is a column of 8 x 8 cells over the full height.
 * Each cell stores the summed colour, softened near lamps, and the average direction to the light, in the numbers of packLight.js.
 */
export class LightWindow {
  dirty = new Set()
  held = new Array(BLOCKS * BLOCKS)
  lightsIn = new Map()

  /** `samples` is the number of points per cell on each axis. One point in a large cell can miss a lamp. */
  constructor({ cell, height, samples = [1, 1, 1] }, groundAt = () => 0) {
    Object.assign(this, { cell, height, samples, groundAt })
    this.colour = new Uint32Array(ACROSS * height * ACROSS)
    this.direction = new Int8Array(this.colour.length * 4)
    this.colourSum = new Float32Array(BLOCK * height * BLOCK * 4)
    this.directionSum = new Float32Array(this.colourSum.length)
    // Many lamps reach the same cells of a block, and the ground below a cell takes longer than its light.
    this.grounds = new Float64Array(BLOCK * samples[0] * BLOCK * samples[2])
  }

  add(lights) {
    for (const light of lights) this.eachBlockOf(light, (k) => {
      if (!this.lightsIn.has(k)) this.lightsIn.set(k, [])
      this.lightsIn.get(k).push(light)
    })
  }

  remove(lights) {
    const gone = new Set(lights)
    const blocks = new Set()
    for (const light of lights) this.eachBlockOf(light, (k) => blocks.add(k))
    for (const k of blocks) {
      const left = this.lightsIn.get(k).filter((light) => !gone.has(light))
      if (left.length) this.lightsIn.set(k, left)
      else this.lightsIn.delete(k)
    }
  }

  eachBlockOf({ x, z, radius }, visit) {
    const [sx, sz] = [this.cell[0] * BLOCK, this.cell[2] * BLOCK]
    for (let bz = Math.floor((z - radius) / sz); bz <= Math.floor((z + radius) / sz); bz++) {
      for (let bx = Math.floor((x - radius) / sx); bx <= Math.floor((x + radius) / sx); bx++) {
        const k = key(bx, bz)
        visit(k)
        const slot = mod(bx, BLOCKS) + BLOCKS * mod(bz, BLOCKS)
        if (this.held[slot]?.key === k) this.dirty.add(slot)
      }
    }
  }

  /** The lights in the blocks within `reach` metres of a place. A light can come more than once. */
  *around(x, z, reach) {
    const [sx, sz] = [this.cell[0] * BLOCK, this.cell[2] * BLOCK]
    for (let bz = Math.floor((z - reach) / sz); bz <= Math.floor((z + reach) / sz); bz++) {
      for (let bx = Math.floor((x - reach) / sx); bx <= Math.floor((x + reach) / sx); bx++) yield* this.lightsIn.get(key(bx, bz)) ?? []
    }
  }

  /** Returns how many blocks the window moved. */
  moveTo(x, z) {
    const [bx, bz] = [Math.round(x / (this.cell[0] * BLOCK)), Math.round(z / (this.cell[2] * BLOCK))]
    if (this.bx === bx && this.bz === bz) return 0
    const moved = Math.max(Math.abs(bx - this.bx), Math.abs(bz - this.bz))
    Object.assign(this, { bx, bz })
    const entered = []
    const [x0, z0] = [bx - BLOCKS / 2, bz - BLOCKS / 2]
    for (let slot = 0; slot < this.held.length; slot++) {
      const x = x0 + mod((slot % BLOCKS) - x0, BLOCKS)
      const z = z0 + mod(Math.floor(slot / BLOCKS) - z0, BLOCKS)
      if (this.held[slot]?.key === key(x, z)) continue
      this.held[slot] = { key: key(x, z), x, z }
      entered.push(slot)
    }
    // Blocks that entered go first, because they still show another place.
    this.dirty = new Set([...entered, ...this.dirty])
    return Number.isNaN(moved) ? Infinity : moved
  }

  /** Computes dirty blocks until `budget` milliseconds have passed, and at least one. */
  fill(budget = Infinity, onBlock) {
    const end = performance.now() + budget
    for (const slot of this.filling()) {
      onBlock?.(slot)
      if (performance.now() >= end) return
    }
  }

  /** Computes one dirty block in each step. */
  *filling() {
    for (const slot of this.dirty) {
      this.dirty.delete(slot)
      this.fillBlock(slot)
      yield slot
    }
  }

  fillBlock(slot) {
    const { colourSum, directionSum, height } = this
    const block = this.held[slot]
    const lights = this.lightsIn.get(block.key)
    if (!lights) {
      this.clearBlock(slot)
      return
    }
    colourSum.fill(0)
    directionSum.fill(0)
    this.grounds.fill(NaN)
    for (const light of lights) this.sum(light, block)
    let from = 0
    for (let k = 0; k < BLOCK; k++) for (let j = 0; j < height; j++) {
      let to = (slot % BLOCKS) * BLOCK + ACROSS * (j + height * (Math.floor(slot / BLOCKS) * BLOCK + k))
      for (let i = 0; i < BLOCK; i++, from += 4, to++) {
        const w = directionSum[from + 3]
        const share = w && soften(w) / w
        this.colour[to] = packColour(colourSum[from] * share, colourSum[from + 1] * share, colourSum[from + 2] * share)
        for (let c = 0; c < 3; c++) this.direction[to * 4 + c] = w && packPart(directionSum[from + c] / w)
      }
    }
  }

  clearBlock(slot) {
    for (let k = 0; k < BLOCK; k++) for (let j = 0; j < this.height; j++) {
      const from = (slot % BLOCKS) * BLOCK + ACROSS * (j + this.height * (Math.floor(slot / BLOCKS) * BLOCK + k))
      this.colour.fill(0, from, from + BLOCK)
      this.direction.fill(0, from * 4, (from + BLOCK) * 4)
    }
  }

  sum(light, block) {
    const { grounds, colourSum, directionSum, height, samples: [nx, ny, nz] } = this
    const [sx, sy, sz] = [this.cell[0] / nx, this.cell[1] / ny, this.cell[2] / nz]
    const share = 1 / (nx * ny * nz)
    const [r, g, b] = light.c.map((v) => v * share)
    const lum = r * 0.3 + g * 0.6 + b * 0.1
    const reach = light.radius * light.radius
    for (let k = 0; k < BLOCK * nz; k++) {
      const z = (block.z * BLOCK * nz + k + 0.5) * sz
      const dz = light.z - z
      for (let i = 0; i < BLOCK * nx; i++) {
        const x = (block.x * BLOCK * nx + i + 0.5) * sx
        const dx = light.x - x
        const flat = dx * dx + dz * dz
        if (flat >= reach) continue
        const spot = k * BLOCK * nx + i
        if (Number.isNaN(grounds[spot])) grounds[spot] = this.groundAt(x, z)
        const ground = grounds[spot]
        const half = Math.sqrt(reach - flat)
        const j0 = Math.max(0, Math.floor((light.y - ground - half) / sy))
        const j1 = Math.min(height * ny - 1, Math.floor((light.y - ground + half) / sy))
        for (let j = j0; j <= j1; j++) {
          const dy = light.y - (ground + (j + 0.5) * sy)
          const d2 = flat + dy * dy
          const fade = 1 - d2 / reach
          if (fade <= 0) continue
          const a = (fade * fade) / (d2 + 0.8)
          const o = 4 * (Math.floor(i / nx) + BLOCK * (Math.floor(j / ny) + height * Math.floor(k / nz)))
          colourSum[o] += r * a
          colourSum[o + 1] += g * a
          colourSum[o + 2] += b * a
          const w = (lum * a) / Math.sqrt(d2 + 1e-4)
          directionSum[o] += dx * w
          directionSum[o + 1] += dy * w
          directionSum[o + 2] += dz * w
          directionSum[o + 3] += lum * a
        }
      }
    }
  }

  /** Position in `colour` of the cell that contains a world point. In `direction` it is four times as much. */
  offsetAt(x, y, z) {
    const [i, j, k] = [x, y - this.groundAt(x, z), z].map((v, axis) => Math.floor(v / this.cell[axis]))
    return mod(i, ACROSS) + ACROSS * (Math.max(0, Math.min(this.height - 1, j)) + this.height * mod(k, ACROSS))
  }
}
