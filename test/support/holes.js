import { MeshBuilder } from '../../src/geo/MeshBuilder.js'

// Cell size of the pictures, and the depth behind a back face that must be empty before it counts.
// Mouldings and boxes are open where they touch a wall, and the wall is then close behind them.
const CELL = 0.2
const DEPTH = 1
const DOUBLE_SIDED = ['fabric', 'pane', 'glow', 'water']

const view = (azimuth, elevation) => {
  const [a, e] = [azimuth, elevation].map((v) => (v * Math.PI) / 180)
  const d = [Math.cos(a) * Math.cos(e), -Math.sin(e), Math.sin(a) * Math.cos(e)]
  const u = [-Math.sin(a), 0, Math.cos(a)]
  return { name: `${azimuth}/${elevation}`, d, u, v: [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]] }
}
const ring = (elevation, turn) => Array.from({ length: 6 }, (_, k) => view(k * 60 + turn, elevation))
/** From the street (a negative elevation looks up), from the windows of other houses, and from above. */
export const VIEWS = [...ring(-20, 10), ...ring(4, 37), ...ring(40, 23), view(0, 89)]

const dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z

/** Draws one triangle into the depth pictures. */
function draw(p, solid, pic) {
  const { w, h, any, back, front } = pic
  const area = (p[3] - p[0]) * (p[7] - p[1]) - (p[4] - p[1]) * (p[6] - p[0])
  if (Math.abs(area) < 1e-7) return
  const [x0, x1] = [Math.max(0, Math.ceil(Math.min(p[0], p[3], p[6]) - 1e-3)), Math.min(w - 1, Math.floor(Math.max(p[0], p[3], p[6]) + 1e-3))]
  const [y0, y1] = [Math.max(0, Math.ceil(Math.min(p[1], p[4], p[7]) - 1e-3)), Math.min(h - 1, Math.floor(Math.max(p[1], p[4], p[7]) + 1e-3))]
  const faces = solid || area < 0
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const b = ((x - p[0]) * (p[7] - p[1]) - (y - p[1]) * (p[6] - p[0])) / area
      const c = ((p[3] - p[0]) * (y - p[1]) - (p[4] - p[1]) * (x - p[0])) / area
      if (b < -1e-3 || c < -1e-3 || b + c > 1.001) continue
      const depth = p[2] + b * (p[5] - p[2]) + c * (p[8] - p[2])
      const i = y * w + x
      if (depth < any[i] - (faces ? -1e-3 : 1e-3)) {
        any[i] = depth
        back[i] = faces ? 0 : 1
      }
      if (faces && depth < front[i]) front[i] = depth
    }
  }
}

/**
 * Looks at closed bodies from outside. Where the first surface on a ray shows its back, the page
 * draws nothing, and the player sees through the wall. `ground` is the height of the soil.
 * Returns the views with a hole: { view, size in m², at, points }.
 */
export function holesOf(builders, { ground = () => 0, views = VIEWS } = {}) {
  const parts = Object.entries(builders).filter(([, b]) => b.index.length)
  let [lo, hi] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]
  for (const [, { position }] of parts) for (let i = 0; i < position.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3], position[i])
    hi[i % 3] = Math.max(hi[i % 3], position[i])
  }
  const soil = new MeshBuilder()
  const STEP = 4
  for (let x = lo[0] - 60; x < hi[0] + 60; x += STEP) for (let z = lo[2] - 60; z < hi[2] + 60; z += STEP) {
    soil.poly([[x, z], [x + STEP, z], [x + STEP, z + STEP], [x, z + STEP]].map(([a, b]) => [a, ground(a, b), b]), [0, 1, 0], [1, 1, 1])
  }
  const found = []
  for (const look of views) {
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1 ? lo[0] : hi[0], k & 2 ? lo[1] : hi[1], k & 4 ? lo[2] : hi[2]])
    const span = (axis) => corners.map((c) => dot(axis, ...c))
    const [u0, v0] = [Math.min(...span(look.u)), Math.min(...span(look.v))]
    // The odd offset keeps the rays off the exact edges of the faces.
    const [ou, ov] = [u0 - 0.0317, v0 - 0.0423]
    const w = Math.ceil((Math.max(...span(look.u)) - u0) / CELL) + 2
    const h = Math.ceil((Math.max(...span(look.v)) - v0) / CELL) + 2
    const pic = { w, h, any: new Float32Array(w * h).fill(1e9), back: new Uint8Array(w * h), front: new Float32Array(w * h).fill(1e9) }
    for (const [name, { position, index }] of [...parts, ['soil', soil]]) {
      const flat = new Float64Array(position.length)
      for (let i = 0; i < position.length; i += 3) {
        const [x, y, z] = [position[i], position[i + 1], position[i + 2]]
        flat[i] = (dot(look.u, x, y, z) - ou) / CELL
        flat[i + 1] = (dot(look.v, x, y, z) - ov) / CELL
        flat[i + 2] = dot(look.d, x, y, z)
      }
      const solid = name === 'soil' || DOUBLE_SIDED.includes(name)
      const p = new Float64Array(9)
      for (let i = 0; i < index.length; i += 3) {
        for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) p[k * 3 + c] = flat[index[i + k] * 3 + c]
        draw(p, solid, pic)
      }
    }
    const open = (i) => pic.back[i] === 1 && pic.front[i] - pic.any[i] > DEPTH
    const points = []
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      // A slit of one cell does not count. A player cannot see it from the street.
      if (!open(i) || !open(i - 1) || !open(i + 1) || !open(i - w) || !open(i + w)) continue
      const point = [0, 1, 2].map((k) => look.u[k] * (x * CELL + ou) + look.v[k] * (y * CELL + ov) + look.d[k] * pic.any[i])
      if (point[1] < ground(point[0], point[2]) + 0.05) continue
      points.push(point)
    }
    if (points.length) found.push({ view: look.name, size: points.length * CELL * CELL, at: points[0].map((c) => Math.round(c * 10) / 10), points })
  }
  return found
}

// Square metres in one view. Smaller ones are the open ends of mouldings and roof edges, where the next house stands.
export const LIMIT = 1.2

/** The largest hole, or 0. */
export const worst = (holes) => holes.reduce((m, h) => Math.max(m, h.size), 0)
