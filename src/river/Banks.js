import { BankLine } from './bankLine.js'

const CELL = 4
/** A cell of the ground grid is 2 m wide, so its corners are less than this far from a wall that crosses it. */
export const NEAR = 3
/** The land grid goes on behind the wall for this distance, for heights and slopes next to the edge. */
const BEHIND = 5.7

const keyOf = (i, k) => i * 65536 + k

/** All quays with quick access by place. */
export class Banks {
  cells = new Map()

  constructor(quays) {
    this.lines = quays.map((quay) => ({ quay, line: new BankLine(quay.line) }))
    for (const entry of this.lines) for (const { a, b } of entry.line.segments) {
      const reach = Math.max(BEHIND, a[3], b[3]) + CELL
      for (let i = Math.floor((Math.min(a[0], b[0]) - reach) / CELL); i <= (Math.max(a[0], b[0]) + reach) / CELL; i++) {
        for (let k = Math.floor((Math.min(a[1], b[1]) - reach) / CELL); k <= (Math.max(a[1], b[1]) + reach) / CELL; k++) {
          const middle = [(i + 0.5) * CELL, (k + 0.5) * CELL]
          const away = (other) => Math.abs(other.line.project(...middle).d)
          const known = this.cells.get(keyOf(i, k))
          if (away(entry) < reach && !(known && away(known) < away(entry))) this.cells.set(keyOf(i, k), entry)
        }
      }
    }
  }

  /** The nearest edge of a quay, or null away from all quays. */
  at(x, z) {
    const entry = this.cells.get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL)))
    if (!entry) return null
    const place = entry.line.project(x, z)
    return { ...entry, ...place, built: entry.line.isBuilt(place) }
  }

  /** The height of the promenade at a place on it, or null. */
  promenade(x, z) {
    const place = this.at(x, z)
    return place?.built && place.d >= 0 && place.d <= place.width ? place.top : null
  }

  /**
   * Makes the ground grid flat on each promenade. Returns the heights that the land has behind
   * the wall, by grid index, because the grid itself has the river bed there.
   */
  level(grid, { x0, z0, step, nx, nz }, water) {
    const behind = new Map()
    for (let k = 0, o = 0; k < nz; k++) for (let i = 0; i < nx; i++, o++) {
      const place = this.at(x0 + i * step, z0 + k * step)
      if (!place) continue
      const { d, top, width, line } = place
      if (d < 0 && d > -NEAR) grid[o] = Math.min(grid[o], Math.round(water * 100) - 30)
      if (!line.isLevel(place)) continue
      if (d >= 0 && d <= width) grid[o] = Math.round(top * 100)
      else if (d < 0 && d > -BEHIND) behind.set(o, Math.round(top * 100))
    }
    return behind
  }
}
