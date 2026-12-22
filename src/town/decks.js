/** Cuts a line into parts of at most `longest` metres. */
export function piecesOf(line, longest) {
  const out = []
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / longest))
    const at = (k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]
    for (let k = 0; k < n; k++) out.push([at(k), at(k + 1)])
  }
  return out
}

/** The segments of a line inside a box. Two neighbour boxes together have the whole line. */
export function insideBox(line, [x0, x1, z0, z1]) {
  const out = []
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    let [s, e] = [0, 1]
    for (const [k, low, high] of [[0, x0, x1], [1, z0, z1]]) {
      const d = b[k] - a[k]
      if (!d) {
        if (a[k] < low || a[k] >= high) e = -1
        continue
      }
      const [p, q] = [(low - a[k]) / d, (high - a[k]) / d]
      s = Math.max(s, Math.min(p, q))
      e = Math.min(e, Math.max(p, q))
    }
    if (e > s) out.push([s, e].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]))
  }
  return out
}

/** Parts of a deck overlap by this much where it bends. */
const JOINT = 0.4

/** Height of a bridge at a point, or null beside it. */
export function deckHeight({ line, heights, left, right, box }, x, z) {
  if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) return null
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (!length) continue
    const [rx, rz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    const [dx, dz] = [x - a[0], z - a[1]]
    const s = dx * rx + dz * rz
    const d = dz * rx - dx * rz
    if (s < -JOINT || s > length + JOINT || d > left || d < -right) continue
    const t = Math.max(0, Math.min(1, s / length))
    return heights[i - 1] + (heights[i] - heights[i - 1]) * t
  }
  return null
}
