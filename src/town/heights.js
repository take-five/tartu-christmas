import { lastOf } from '../pieces.js'

// The text form of the heights from tools/town/ground.py.
const LONG = 126
const BASE = 90
const UNIT = 0.02
const ROWS = 6
const valueOf = (code) => (code > 92 ? code - 36 : code - 35)

/** Heights in metres. Each character is the difference from the plane through three known neighbours. */
export const unpack = (text, nx, nz) => lastOf(unpacking(text, nx, nz))

/** The same in pieces of some rows. The generator returns the heights. */
export function* unpacking(text, nx, nz) {
  const grid = new Int32Array(nx * nz)
  const out = new Float32Array(nx * nz)
  let at = 0
  const next = () => valueOf(text.charCodeAt(at++))
  for (let k = 0, i = 0; k < nz; k++) {
    for (let c = 0; c < nx; c++, i++) {
      let n
      if (text.charCodeAt(at) === LONG) {
        at++
        n = (next() * BASE + next()) * BASE + next()
      } else n = next()
      const rest = n & 1 ? -(n + 1) / 2 : n / 2
      const [left, up, corner] = [c ? grid[i - 1] : 0, k ? grid[i - nx] : 0, c && k ? grid[i - nx - 1] : 0]
      grid[i] = rest + left + up - corner
      out[i] = grid[i] * UNIT
    }
    if (k % ROWS === ROWS - 1) yield
  }
  return out
}

/** A function for the height between the nodes of a grid. Places outside take the height of its edge. */
export function sampler(grid, x0, z0, step, nx, nz) {
  return (x, z) => {
    const column = Math.max(0, Math.min(nx - 1, (x - x0) / step))
    const row = Math.max(0, Math.min(nz - 1, (z - z0) / step))
    const [c, r] = [Math.min(nx - 2, Math.floor(column)), Math.min(nz - 2, Math.floor(row))]
    const [s, t] = [column - c, row - r]
    const i = r * nx + c
    return (grid[i] * (1 - s) + grid[i + 1] * s) * (1 - t) + (grid[i + nx] * (1 - s) + grid[i + nx + 1] * s) * t
  }
}
