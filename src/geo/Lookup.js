import { each } from '../pieces.js'

const CELL = 32
const cells = ([x0, x1, z0, z1], visit) => {
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
    for (let k = Math.floor(z0 / CELL); k <= Math.floor(z1 / CELL); k++) visit(i * 65536 + k)
  }
}

/** [x0, x1, z0, z1] of a list of points. */
export function boxOf(points, grow = 0) {
  const box = [Infinity, -Infinity, Infinity, -Infinity]
  for (const [x, z] of points) {
    box[0] = Math.min(box[0], x - grow)
    box[1] = Math.max(box[1], x + grow)
    box[2] = Math.min(box[2], z - grow)
    box[3] = Math.max(box[3], z + grow)
  }
  return box
}

const overlap = (a, b) => a[0] <= b[1] && b[0] <= a[1] && a[2] <= b[3] && b[2] <= a[3]

/** Finds the items near a box without a search through the whole city. */
export class Lookup {
  buckets = new Map()

  constructor(items = [], points = (item) => item.ring) {
    items.forEach((item) => this.add(item, boxOf(points(item))))
  }

  /** The same in pieces. The generator returns the lookup. */
  static* filled(items, points = (item) => item.ring) {
    const lookup = new Lookup()
    yield* each(items, (item) => lookup.add(item, boxOf(points(item))))
    return lookup
  }

  add(item, box) {
    const entry = { item, box }
    cells(box, (key) => {
      if (!this.buckets.has(key)) this.buckets.set(key, [])
      this.buckets.get(key).push(entry)
    })
  }

  near(box) {
    const found = new Set()
    cells(box, (key) => {
      for (const entry of this.buckets.get(key) ?? []) if (overlap(entry.box, box)) found.add(entry.item)
    })
    return [...found]
  }

  at(x, z, grow = 0) {
    return this.near([x - grow, x + grow, z - grow, z + grow])
  }
}
