import { LANTERNS, place } from '../../square/layout.js'
import { ROPE } from '../square/plan.js'
import { LANTERN, boxAround, shareOf } from './districts.js'

/** Points on each side of the map, its middle in the world [x, z], and half its side in metres. It is a little larger than the glass. */
export const [SIZE, MIDDLE, HALF] = [512, [-120, -20], 432]
const STEP = (HALF * 2) / SIZE

/** The few lamps that burn in the frozen town: at the first place, at both ends of Kaarsild, at the arch and in the square. [x, z, metres of light]. */
const GUIDES = [
  [...LANTERN, 8], [166, -56, 5], [233.6, -94.6, 6],
  ...[...LANTERNS.filter(({ u, v }) => (v < 0 ? [10, 42, 74, 106] : [-8, 58, 90]).includes(u)).map(({ u, v }) => [u, v, 7]), [138, 5.1, 5], [138, 12.1, 5], [ROPE.u, ROPE.v, 8]].map(([u, v, r]) => [...place(u, v), r]),
]

const BEFORE = 0
const AFTER = 1
const DARK = 2
const GUIDE = 3

const at = (i) => (i + 0.5) * STEP - HALF
const indexOf = (c, k) => Math.min(SIZE, Math.max(0, Math.round((c - MIDDLE[k] + HALF) / STEP)))
/** Runs for each point of the map, or for those in a box [x0, x1, z0, z1]. */
const each = (run, [x0, x1, z0, z1] = [-Infinity, Infinity, -Infinity, Infinity]) => {
  for (let k = indexOf(z0, 1); k < indexOf(z1, 1); k++) for (let j = indexOf(x0, 0); j < indexOf(x1, 0); j++) run(k * SIZE + j, MIDDLE[0] + at(j), MIDDLE[1] + at(k))
}

/**
 * A map of the town for the shaders, so that one more district costs nothing per pixel. The channels of a point: how much it was awake
 * before the present wave, how much it is awake after it, how dark it is while it sleeps, and the light of the few lamps that burn then.
 */
export class WakeMap {
  data = new Uint8Array(SIZE * SIZE * 4)
  /** Goes up with each change, so that the page knows when to send the map to the graphics card. */
  version = 0

  constructor(districts) {
    this.areas = new Map(districts.map((district) => {
      const area = new Uint8Array(SIZE * SIZE)
      const box = boxAround(district)
      if (!box) area.fill(255)
      else each((i, x, z) => { area[i] = Math.round(shareOf(district, x, z) * 255) }, box)
      return [district, area]
    }))
    // Outside the districts with an edge quiet lamps burn in the frozen town.
    for (const district of districts) if (district.areas) this.#most(DARK, this.areas.get(district))
    this.#light()
  }

  #most(channel, area) {
    for (let i = 0; i < area.length; i++) this.data[i * 4 + channel] = Math.max(this.data[i * 4 + channel], area[i])
  }

  #light() {
    for (const [lx, lz, r] of GUIDES) each((i, x, z) => {
      const light = Math.round(Math.exp(-((x - lx) ** 2 + (z - lz) ** 2) / r ** 2) * 255)
      if (light > this.data[i * 4 + GUIDE]) this.data[i * 4 + GUIDE] = light
    }, [lx - 3 * r, lx + 3 * r, lz - 3 * r, lz + 3 * r])
  }

  /** The next change goes to these districts. `now(x, z)` is how much each place is awake at this moment, from 0 to 1. Without it the last change is over. */
  change(districts, now) {
    const { data } = this
    if (now) {
      const before = new Uint8Array(SIZE * SIZE)
      each((i, x, z) => { before[i] = Math.round(now(x, z) * 255) })
      for (let i = 0; i < before.length; i++) data[i * 4 + BEFORE] = before[i]
    } else for (let i = 0; i < data.length; i += 4) data[i + BEFORE] = data[i + AFTER]
    for (let i = 0; i < data.length; i += 4) data[i + AFTER] = 0
    for (const district of districts) this.#most(AFTER, this.areas.get(district))
    this.version++
  }

  /** The value of a channel at a place, from 0 to 1, between the four nearest points as on the graphics card. */
  #read(channel, x, z) {
    const [a, b] = [x - MIDDLE[0], z - MIDDLE[1]].map((d) => Math.min(SIZE - 1.001, Math.max(0, (d + HALF) / STEP - 0.5)))
    const [i, k] = [Math.floor(a), Math.floor(b)]
    const value = (di, dk) => this.data[((k + dk) * SIZE + i + di) * 4 + channel]
    const row = (dk) => value(0, dk) + (value(1, dk) - value(0, dk)) * (a - i)
    return (row(0) + (row(1) - row(0)) * (b - k)) / 255
  }

  before(x, z) { return this.#read(BEFORE, x, z) }
  after(x, z) { return this.#read(AFTER, x, z) }
  dark(x, z) { return this.#read(DARK, x, z) }
}
