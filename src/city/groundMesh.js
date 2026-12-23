import { clipHalfPlane } from '../geo/polygon.js'
import { NEAR } from '../river/Banks.js'
import { TILE } from '../tiles/grid.js'

const SKIRT = { 2: 1.5, 8: 5 }
/** The normal of a point uses the heights at this distance. */
export const SLOPE_REACH = 2
/** Cells next to the wall of a quay have this size also in a coarse tile. */
const FINE = 2

/**
 * Terrain of one tile as a grid of `step` metres. All values come from the world
 * position alone, so two tiles have the same height and normal along their border.
 * A skirt hides the small gaps between a fine and a coarse tile. At a quay the mesh
 * ends exactly at the wall, because a slope from the promenade to the river bed
 * would stand in front of it. The open ramps of the car parks are holes with their own floor.
 */
export function groundMesh(terrain, tx, tz, step) {
  const n = TILE / step
  const row = n + 1
  const at = (i, k) => [tx * TILE + i * step, tz * TILE + k * step]
  const [position, normal, index] = [[], [], []]
  const vertex = (x, z, height, y = height(x, z)) => {
    const [dx, dz] = [(height(x - SLOPE_REACH, z) - height(x + SLOPE_REACH, z)) / (2 * SLOPE_REACH), (height(x, z - SLOPE_REACH) - height(x, z + SLOPE_REACH)) / (2 * SLOPE_REACH)]
    const length = Math.hypot(dx, 1, dz)
    position.push(x, y, z)
    normal.push(dx / length, 1 / length, dz / length)
    return position.length / 3 - 1
  }
  const quad = (a, b, c, d) => index.push(a, c, b, b, c, d)
  for (let k = 0; k < row; k++) for (let i = 0; i < row; i++) vertex(...at(i, k), terrain.surface)

  const reach = NEAR + step * 0.71
  const isFine = (i, k) => {
    if (i < 0 || k < 0 || i >= n || k >= n) return false
    if (terrain.cuttings.near(...at(i + 0.5, k + 0.5), reach)) return true
    const place = terrain.banks.at(...at(i + 0.5, k + 0.5))
    return Boolean(place) && Math.abs(place.d) < reach
  }
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) {
      if (isFine(i, k)) fineCell(i, k)
      else quad(k * row + i, k * row + i + 1, (k + 1) * row + i, (k + 1) * row + i + 1)
    }
  }

  const rim = [
    ...Array.from({ length: n }, (_, i) => i),
    ...Array.from({ length: n }, (_, i) => i * row + n),
    ...Array.from({ length: n }, (_, i) => n * row + n - i),
    ...Array.from({ length: n }, (_, i) => (n - i) * row),
  ]
  const low = position.length / 3
  for (const v of rim) {
    position.push(position[v * 3], position[v * 3 + 1] - SKIRT[step], position[v * 3 + 2])
    normal.push(...normal.slice(v * 3, v * 3 + 3))
  }
  rim.forEach((v, i) => {
    const next = rim[(i + 1) % rim.length]
    // A skirt across a ramp would be a wall.
    const [x, z] = [0, 2].map((axis) => (position[v * 3 + axis] + position[next * 3 + axis]) / 2)
    if (!terrain.cuttings.near(x, z, step / 2)) quad(low + i, low + ((i + 1) % rim.length), v, next)
  })
  return { position: new Float32Array(position), normal: new Float32Array(normal), index: new Uint32Array(index) }

  /** One cell of the grid in small cells. The part behind the wall has the height of the land, and the river part is left out. */
  function fineCell(i, k) {
    const parts = step / FINE
    const [x0, z0] = at(i, k)
    // A side that touches a coarse cell must be as straight as the side of that cell.
    const edgeHeight = (a, b) => {
      const [u, w] = [a / parts, b / parts]
      const between = (p, q, t) => terrain.surface(...at(...p)) * (1 - t) + terrain.surface(...at(...q)) * t
      if (a === 0 && i > 0 && !isFine(i - 1, k)) return between([i, k], [i, k + 1], w)
      if (a === parts && i < n - 1 && !isFine(i + 1, k)) return between([i + 1, k], [i + 1, k + 1], w)
      if (b === 0 && k > 0 && !isFine(i, k - 1)) return between([i, k], [i + 1, k], u)
      if (b === parts && k < n - 1 && !isFine(i, k + 1)) return between([i, k + 1], [i + 1, k + 1], u)
    }
    for (let b = 0; b < parts; b++) {
      for (let a = 0; a < parts; a++) {
        const corners = [[a, b], [a + 1, b], [a, b + 1], [a + 1, b + 1]]
        const points = corners.map(([p, q]) => [x0 + p * FINE, z0 + q * FINE])
        const places = points.map((p) => terrain.banks.at(...p))
        if (places.some((p) => p && Math.abs(p.d) < NEAR)) cut(points, places)
        else if (points.some((p) => terrain.cuttings.near(...p, NEAR))) around(points)
        else quad(...points.map((p, j) => vertex(...p, terrain.surface, edgeHeight(...corners[j]))))
      }
    }
  }

  function fan(piece, height) {
    const corners = piece.map((v) => vertex(...v, height))
    for (let j = 1; j < corners.length - 1; j++) index.push(corners[0], corners[j], corners[j + 1])
  }

  function around([p, q, r, s]) {
    for (const triangle of [[p, r, q], [q, r, s]]) for (const piece of terrain.cuttings.cut(triangle)) fan(piece, terrain.surface)
  }

  function cut([p, q, r, s], places) {
    const walls = new Set(places.filter(Boolean).flatMap(({ line, segment }) => {
      const j = line.segments.indexOf(segment)
      return line.segments.slice(Math.max(0, j - 1), j + 2)
    }))
    for (const triangle of [[p, r, q], [q, r, s]]) {
      let pieces = [triangle]
      for (const { a, land } of walls) {
        const c = land[0] * a[0] + land[1] * a[1]
        pieces = pieces.flatMap((piece) => [clipHalfPlane(piece, ...land, c), clipHalfPlane(piece, -land[0], -land[1], -c)]).filter((piece) => piece.length)
      }
      for (const piece of pieces) {
        const [x, z] = [0, 1].map((axis) => piece.reduce((sum, v) => sum + v[axis], 0) / piece.length)
        if (terrain.banks.at(x, z)?.d < 0) continue
        fan(piece, terrain.land)
      }
    }
  }
}
