import { outline } from '../outline.js'
import { matrixOf, standOn } from '../pose.js'
import { TYPES } from '../types.js'
import { BLOCK, unpack } from './look.js'

/** Cars that find their height in one frame. */
const AT_ONCE = 40
/** Obstacles are needed only around the player. */
const TOUCH = 8

const keyAt = (x, z) => `${Math.floor(x / BLOCK)},${Math.floor(z / BLOCK)}`

/** The parked cars of the city. Blocks near the player are unpacked, and get heights when the ground is known. */
export class ParkedCars {
  blocks = new Map()

  constructor(file, terrain) {
    Object.assign(this, { file, terrain })
  }

  #block(key) {
    if (!this.blocks.has(key)) this.blocks.set(key, unpack(key, this.file[key] ?? []).map((car) => ({ ...car, type: car.look.type, matrix: null, stale: true })))
    return this.blocks.get(key)
  }

  /** Calls `visit` for each block whose square is at most `reach` metres away. */
  #around(x, z, reach, visit) {
    const [bx, bz] = [x, z].map((v) => Math.floor((v - reach) / BLOCK))
    for (let i = bx; i <= Math.floor((x + reach) / BLOCK); i++) for (let k = bz; k <= Math.floor((z + reach) / BLOCK); k++) {
      const away = Math.hypot(Math.max(i * BLOCK - x, x - (i + 1) * BLOCK, 0), Math.max(k * BLOCK - z, z - (k + 1) * BLOCK, 0))
      if (away <= reach) visit(this.#block(`${i},${k}`))
    }
  }

  /** The ground in a box [x0, x1, z0, z1] has changed. */
  refresh([x0, x1, z0, z1]) {
    for (const cars of this.blocks.values()) for (const car of cars) if (car.x > x0 - 4 && car.x < x1 + 4 && car.z > z0 - 4 && car.z < z1 + 4) car.stale = true
  }

  /** Calls `visit` for all cars near a place that stand on known ground. */
  each(x, z, reach, visit, most = AT_ONCE) {
    let left = most
    this.#around(x, z, reach, (cars) => {
      for (const car of cars) {
        if (Math.abs(car.x - x) > reach || Math.abs(car.z - z) > reach) continue
        if (car.stale && left-- > 0) this.#stand(car)
        if (car.matrix) visit(car)
      }
    })
    // Far blocks are given up, because a trip through the city would fill the memory.
    if (this.blocks.size > 60) for (const key of this.blocks.keys()) if (keyDistance(key, x, z) > reach + BLOCK * 2) this.blocks.delete(key)
  }

  #stand(car) {
    const pose = standOn(this.terrain, car, car.type)
    car.y = pose.y
    car.matrix = matrixOf(car, pose, car.matrix ?? undefined)
    car.stale = false
  }

  collidersAround(x, z) {
    const out = []
    for (const [dx, dz] of [[-TOUCH, -TOUCH], [TOUCH, -TOUCH], [TOUCH, TOUCH], [-TOUCH, TOUCH]]) this.#touch.add(keyAt(x + dx, z + dz))
    for (const key of this.#touch) for (const car of this.#block(key)) {
      if (Math.hypot(car.x - x, car.z - z) > TOUCH) continue
      if (car.stale) this.#stand(car)
      car.ring ??= outline(car, car.type)
      out.push({ ring: car.ring, y0: car.y - 0.5, y1: car.y + TYPES[car.type].height })
    }
    this.#touch.clear()
    return out
  }

  #touch = new Set()
}

const keyDistance = (key, x, z) => {
  const [i, k] = key.split(',').map(Number)
  return Math.hypot((i + 0.5) * BLOCK - x, (k + 0.5) * BLOCK - z)
}
