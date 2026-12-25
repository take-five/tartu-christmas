/** Smaller sides than this, in metres, get their light at the corners and not in the texture. */
const SMALL = 0.12

/** The parts of a mesh that share corners, each as a list of its corners. */
export function partsOf(count, index) {
  const parent = Int32Array.from({ length: count }, (_, i) => i)
  const root = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) parent[root(index[i + k])] = root(index[i])
  const parts = new Map()
  for (let i = 0; i < count; i++) {
    const r = root(i)
    if (!parts.has(r)) parts.set(r, [])
    parts.get(r).push(i)
  }
  return [...parts.values()]
}

const minus = (a, b) => a.map((v, k) => v - b[k])
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => a.map((v) => v / Math.hypot(...a))

/**
 * The place of each corner of a part on a flat sheet in metres, or null for a part that is small or round.
 * A `bent` part has its metres in `uv` already.
 */
export function flatten(corners, { position, normal, uv }, bent) {
  const at = (data, i, n = 3) => data.slice(i * n, i * n + n)
  let places
  if (bent) places = corners.map((i) => at(uv, i, 2))
  else {
    const n = at(normal, corners[0])
    if (corners.some((i) => dot(at(normal, i), n) < 0.999)) return null
    const points = corners.map((i) => at(position, i))
    // The side that gives the smallest rectangle lies along the texture.
    const sides = points.map((p, i) => minus(points[(i + 1) % points.length], p)).filter((side) => Math.hypot(...side) > 1e-4).map(unit)
    const lay = (along) => {
      const up = cross(n, along)
      const flat = points.map((p) => [dot(minus(p, points[0]), along), dot(minus(p, points[0]), up)])
      const [w, h] = [0, 1].map((k) => Math.max(...flat.map((p) => p[k])) - Math.min(...flat.map((p) => p[k])))
      return { flat, area: w * h, long: Math.max(w, h) }
    }
    if (!sides.length) return null
    const best = sides.map(lay).reduce((a, b) => (b.area < a.area - 1e-9 ? b : a))
    if (best.long < SMALL) return null
    places = best.flat
  }
  const low = [0, 1].map((k) => Math.min(...places.map((p) => p[k])))
  return places.map((p) => p.map((v, k) => v - low[k]))
}

/** Puts rectangles of [width, height] texels in rows on a square with this side. Returns their places, or null when they do not fit. */
export function pack(sizes, side) {
  const places = []
  let [x, y, row] = [0, 0, 0]
  for (const i of sizes.map((_, i) => i).sort((a, b) => sizes[b][1] - sizes[a][1])) {
    const [w, h] = sizes[i]
    if (w > side) return null
    if (x + w > side) [x, y, row] = [0, y + row, 0]
    if (y + h > side) return null
    places[i] = [x, y]
    x += w
    row = Math.max(row, h)
  }
  return places
}

/** Lays the flat parts on a texture with as many texels for each metre as fit. Returns { density, uvs }, with a list of places from 0 to 1 for each part. */
export function layOut(flats, side) {
  // A part starts and ends in the middle of a texel, and one texel around it keeps the light of its neighbours out.
  const boxes = flats.map((places) => [0, 1].map((k) => Math.max(...places.map((p) => p[k]))))
  const turned = boxes.map(([w, h]) => h > w)
  for (let density = 80; density > 5; density *= 0.97) {
    const cells = boxes.map(([w, h], i) => (turned[i] ? [h, w] : [w, h]).map((v) => Math.max(1, Math.round(v * density))))
    const found = pack(cells.map((c) => c.map((v) => v + 3)), side)
    if (!found) continue
    const uvs = flats.map((places, i) => places.map((p) => {
      const size = turned[i] ? [boxes[i][1], boxes[i][0]] : boxes[i]
      const q = turned[i] ? [p[1], p[0]] : p
      return q.map((v, k) => (found[i][k] + 1.5 + (v / Math.max(size[k], 1e-6)) * cells[i][k]) / side)
    }))
    return { density, uvs }
  }
  throw new Error('The parts of the room do not fit into the texture')
}
