// Turns the solids of a sculpture into a mesh. Only the blocks of cells near the surface are calculated.
const BLOCK = 6
const { min, max, hypot, floor, ceil, abs, sqrt } = Math
// The distance to an oval is not exact, so the search for near solids goes a little further.
const DOUBT = 1.35
const SHADE_REACH = 0.2
const FAR = 9

export function distanceTo(solids, x, y, z) {
  let d = FAR
  for (const { distance, k, cut } of solids) {
    const e = distance(x, y, z)
    if (cut) {
      const h = max(0, k - abs(d + e)) / (k || 1)
      d = max(d, -e) + h * h * k * 0.25
    } else {
      const h = max(0, k - abs(d - e)) / (k || 1)
      d = min(d, e) - h * h * k * 0.25
    }
  }
  return d
}

const boundsOf = (solids, pad) => {
  const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]
  for (const { centre, reach, cut } of solids) if (!cut) for (let i = 0; i < 3; i++) {
    low[i] = min(low[i], centre[i] - reach - pad)
    high[i] = max(high[i], centre[i] + reach + pad)
  }
  return [low, high]
}

const closeTo = (solids, [x, y, z], reach) => solids.filter((s) => {
  const away = hypot(x - s.centre[0], y - s.centre[1], z - s.centre[2]) - s.reach
  return away < reach + s.k + 0.02 && s.distance(x, y, z) < (reach + s.k) * DOUBT
})

/**
 * Mesh of one part. `all` are the solids of the whole sculpture, for the shade in its hollows and for the snow.
 * `wide` makes the grid see limbs that are thinner than a cell. The corners still go to the real surface.
 * The result has `position`, `normal`, `shade` (0 is a deep hollow), `snow` (1 lies open to the sky) and `index`.
 */
export function skin(solids, cell, { all = solids, wide: fat = 0 } = {}) {
  const [low, high] = boundsOf(solids, cell * 2)
  const blocks = low.map((v, i) => max(1, ceil((high[i] - v) / (cell * BLOCK))))
  const [nx, ny, nz] = blocks.map((b) => b * BLOCK + 1)
  const field = new Float32Array(nx * ny * nz).fill(FAR)
  const near = new Array(blocks[0] * blocks[1] * blocks[2])
  const wide = new Array(near.length)
  const radius = (sqrt(3) / 2) * BLOCK * cell
  const at = (i, k) => low[k] + i * cell
  const blockOf = (i, j, k) => (min(blocks[2] - 1, floor(k / BLOCK)) * blocks[1] + min(blocks[1] - 1, floor(j / BLOCK))) * blocks[0] + min(blocks[0] - 1, floor(i / BLOCK))

  for (let b = 0; b < near.length; b++) {
    const c = [b % blocks[0], floor(b / blocks[0]) % blocks[1], floor(b / (blocks[0] * blocks[1]))]
    const middle = c.map((v, i) => low[i] + (v + 0.5) * BLOCK * cell)
    const list = closeTo(solids, middle, radius + fat)
    const d = distanceTo(list.length ? list : solids, ...middle) - fat
    const open = list.length > 0 && abs(d) < (radius + cell) * 2
    if (open) near[b] = list
    const from = c.map((v) => v * BLOCK)
    for (let k = from[2]; k <= from[2] + BLOCK; k++) for (let j = from[1]; j <= from[1] + BLOCK; j++) for (let i = from[0]; i <= from[0] + BLOCK; i++) {
      const n = (k * ny + j) * nx + i
      if (open) field[n] = distanceTo(list, at(i, 0), at(j, 1), at(k, 2)) - fat
      else if (field[n] === FAR) field[n] = d < 0 ? -FAR : FAR
    }
  }

  const [position, normal, shade, snow, index] = [[], [], [], [], []]
  const vertex = new Int32Array(field.length).fill(-1)
  const step = [1, nx, nx * ny]
  const corners = Array.from({ length: 8 }, (_, c) => (c & 1) * step[0] + ((c >> 1) & 1) * step[1] + (c >> 2) * step[2])

  const add = (i, j, k, n) => {
    const p = [0, 0, 0]
    let count = 0
    for (let a = 0; a < 8; a++) for (let axis = 0; axis < 3; axis++) {
      const b = a | (1 << axis)
      if (b === a) continue
      const [u, v] = [field[n + corners[a]], field[n + corners[b]]]
      if (u < 0 === v < 0) continue
      const t = u / (u - v)
      for (let c = 0; c < 3; c++) p[c] += ((a >> c) & 1) + (c === axis ? t : 0)
      count++
    }
    const b = blockOf(i, j, k)
    const list = near[b] ?? solids
    let [x, y, z] = [at(i + p[0] / count, 0), at(j + p[1] / count, 1), at(k + p[2] / count, 2)]
    const e = cell * 0.35
    let g
    for (let round = 0; round < 2; round++) {
      const [d0, d1, d2, d3] = [distanceTo(list, x + e, y - e, z - e), distanceTo(list, x - e, y - e, z + e), distanceTo(list, x - e, y + e, z - e), distanceTo(list, x + e, y + e, z + e)]
      g = [d0 - d1 - d2 + d3, d2 - d0 - d1 + d3, d1 - d0 - d2 + d3]
      const l = hypot(...g) || 1
      g = g.map((v) => v / l)
      if (round) break
      // One step onto the real surface. A longer one than half a cell could fold the mesh.
      const off = max(-cell / 2, min(cell / 2 + fat, distanceTo(list, x, y, z)))
      x -= g[0] * off
      y -= g[1] * off
      z -= g[2] * off
    }
    vertex[n] = position.length / 3
    position.push(x, y, z)
    normal.push(...g)
    wide[b] ??= closeTo(all, [0, 1, 2].map((c) => low[c] + (floor([i, j, k][c] / BLOCK) + 0.5) * BLOCK * cell), radius + SHADE_REACH)
    let light = 1
    for (const [away, share] of [[0.015, 0.3], [0.045, 0.35], [0.12, 0.35]]) light -= share * max(0, 1 - max(0, distanceTo(wide[b], x + g[0] * away, y + g[1] * away, z + g[2] * away)) / away)
    shade.push(light)
    let open = min(1, max(0, (g[1] - 0.45) / 0.35))
    for (const up of [0.06, 0.16, 0.4, 0.9]) if (open && distanceTo(all, x + g[0] * 0.03, y + up, z + g[2] * 0.03) < up * 0.25) open = 0
    snow.push(open)
  }

  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const n = (k * ny + j) * nx + i
    let inside = 0
    for (const c of corners) if (field[n + c] < 0) inside++
    if (inside && inside < 8) add(i, j, k, n)
  }

  const away = (a, b) => hypot(position[a * 3] - position[b * 3], position[a * 3 + 1] - position[b * 3 + 1], position[a * 3 + 2] - position[b * 3 + 2])
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const n = (k * ny + j) * nx + i
    for (let axis = 0; axis < 3; axis++) {
      const inside = field[n] < 0
      if (inside === field[n + step[axis]] < 0) continue
      const [u, v] = [step[(axis + 1) % 3], step[(axis + 2) % 3]]
      const quad = [vertex[n - u - v], vertex[n - v], vertex[n], vertex[n - u]]
      if (quad.some((q) => q < 0)) continue
      const [a, b, c, d] = inside ? quad : quad.toReversed()
      if (away(a, c) < away(b, d)) index.push(a, b, c, a, c, d)
      else index.push(a, b, d, b, c, d)
    }
  }
  return { position, normal, shade, snow, index }
}
