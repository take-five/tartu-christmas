import { TILE } from '../tiles/grid.js'

const SKIRT = { 2: 1.5, 8: 5 }
const SLOPE_REACH = 2

/**
 * Terrain of one tile as a grid of `step` metres. All values come from the world
 * position alone, so two tiles have the same height and normal along their border.
 * A skirt hides the small gaps between a fine and a coarse tile.
 */
export function groundMesh(terrain, tx, tz, step) {
  const n = TILE / step
  const row = n + 1
  const rim = [
    ...Array.from({ length: n }, (_, i) => i),
    ...Array.from({ length: n }, (_, i) => i * row + n),
    ...Array.from({ length: n }, (_, i) => n * row + n - i),
    ...Array.from({ length: n }, (_, i) => (n - i) * row),
  ]
  const count = row * row + rim.length
  const position = new Float32Array(count * 3)
  const normal = new Float32Array(count * 3)
  const index = new Uint32Array((n * n + rim.length) * 6)
  const { bed } = terrain
  for (let k = 0, o = 0; k < row; k++) {
    for (let i = 0; i < row; i++, o += 3) {
      const [x, z] = [tx * TILE + i * step, tz * TILE + k * step]
      const [dx, dz] = [(bed(x - SLOPE_REACH, z) - bed(x + SLOPE_REACH, z)) / (2 * SLOPE_REACH), (bed(x, z - SLOPE_REACH) - bed(x, z + SLOPE_REACH)) / (2 * SLOPE_REACH)]
      const length = Math.hypot(dx, 1, dz)
      position.set([x, bed(x, z), z], o)
      normal.set([dx / length, 1 / length, dz / length], o)
    }
  }
  let t = 0
  const quad = (a, b, c, d) => {
    index.set([a, c, b, b, c, d], t)
    t += 6
  }
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) quad(k * row + i, k * row + i + 1, (k + 1) * row + i, (k + 1) * row + i + 1)
  rim.forEach((v, i) => {
    const to = row * row + i
    position.set([position[v * 3], position[v * 3 + 1] - SKIRT[step], position[v * 3 + 2]], to * 3)
    normal.set(normal.subarray(v * 3, v * 3 + 3), to * 3)
    const next = (i + 1) % rim.length
    quad(to, row * row + next, v, rim[next])
  })
  return { position, normal, index }
}
