const CELL = 2
const RAY_CELL = 2
const FAR = 60
const TOUCH = 1e-3
/** Both sides of these are drawn. */
const TWO_SIDED = ['fabric', 'pane', 'water']
/** The picture of these depends on more than the colour. */
const LOOK = ['win', 'surf']
const PRINTED = ['paint', 'printed']

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const along = (p, d, t) => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t]
const mean = (points) => [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length)

export function trianglesOf(parts) {
  const all = []
  for (const [name, part] of Array.isArray(parts) ? parts : Object.entries(parts)) {
    const { position, index } = part
    if (!index || !position) continue
    for (let i = 0; i < index.length; i += 3) {
      const p = [0, 1, 2].map((j) => [0, 1, 2].map((k) => position[index[i + j] * 3 + k]))
      const c = cross(minus(p[1], p[0]), minus(p[2], p[0]))
      const size = Math.hypot(...c)
      if (size > 1e-6) all.push({ name, part, i, p, n: c.map((v) => v / size), area: size / 2 })
    }
  }
  return all
}

/** The cells of a grid that the box around a triangle touches. */
function cells({ p }, size, visit) {
  const [lo, hi] = [Math.min, Math.max].map((f) => [0, 1, 2].map((k) => Math.floor(f(p[0][k], p[1][k], p[2][k]) / size)))
  for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) visit(x, y, z)
}
const cellKey = (x, y, z) => ((x + 4096) * 512 + y + 128) * 8192 + z + 4096
const into = (map, key, value) => {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}

/** Values next to a rounding border get both numbers, so that two equal walls share at least one. */
function facings(n) {
  const near = n.map((v) => {
    const [a, b] = [Math.round(v * 20 - 0.01), Math.round(v * 20 + 0.01)]
    return a === b ? [a] : [a, b]
  })
  return near[0].flatMap((x) => near[1].flatMap((y) => near[2].map((z) => (x * 50 + y) * 50 + z)))
}

const attribute = ({ part, i }, name, size, j) => {
  const at = part.index[i + j] * size
  return Array.from(part[name].subarray ? part[name].subarray(at, at + size) : part[name].slice(at, at + size))
}

/** The picture coordinates of a triangle at a point in its plane. */
function uvAt(t, point) {
  const [a, b, c] = t.p
  const [u, v, w] = [minus(b, a), minus(c, a), minus(point, a)]
  const [uu, uv, vv, wu, wv] = [dot(u, u), dot(u, v), dot(v, v), dot(w, u), dot(w, v)]
  const d = uu * vv - uv * uv
  const [s, r] = [(vv * wu - uv * wv) / d, (uu * wv - uv * wu) / d]
  const [A, B, C] = [0, 1, 2].map((j) => attribute(t, 'uv', 2, j))
  return [0, 1].map((k) => A[k] + s * (B[k] - A[k]) + r * (C[k] - A[k]))
}

function sameLook(a, b, point) {
  if (a.name !== b.name) return false
  if (!a.part.color) return true
  const [c, d] = [a, b].map((t) => attribute(t, 'color', 3, 0))
  if (c.some((v, k) => Math.abs(v - d[k]) >= 0.03)) return false
  for (const name of LOOK) {
    if (!a.part[name]?.length) continue
    const [e, f] = [a, b].map((t) => attribute(t, name, name === 'win' ? 4 : 2, 0))
    // The second number of a surface is water on the wall, which changes from corner to corner.
    if (name === 'surf' ? e[0] !== f[0] : e.some((v, k) => Math.abs(v - f[k]) > 1e-3)) return false
  }
  if (!PRINTED.includes(a.name) || !a.part.uv?.length) return true
  const [e, f] = [uvAt(a, point), uvAt(b, point)]
  // Plain paint has UVs in metres and hardly a pattern. Text has its own range.
  if (a.name === 'paint' && Math.max(e[1], f[1]) < 900) return true
  return e.every((v, k) => Math.abs(v - f[k]) < 2e-3)
}

/** The part of outline `o` on the left of a line from `a` to `b`. */
function cut(o, a, b) {
  const side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
  return o.flatMap((p, i) => {
    const q = o[(i + 1) % o.length]
    const [s, t] = [side(p), side(q)]
    const between = (s > 0 && t < 0) || (s < 0 && t > 0) ? [[p[0] + ((q[0] - p[0]) * s) / (s - t), p[1] + ((q[1] - p[1]) * s) / (s - t)]] : []
    return s >= 0 ? [p, ...between] : between
  })
}
const flatArea = (o) => o.reduce((sum, a, i) => sum + a[0] * o[(i + 1) % o.length][1] - a[1] * o[(i + 1) % o.length][0], 0) / 2

/** The common part of two triangles that lie in about one plane: { area, points }, or null. */
function common(a, b) {
  const size = a.n.map(Math.abs)
  const drop = size.indexOf(Math.max(...size))
  const [k, l] = [0, 1, 2].filter((v) => v !== drop)
  const flat = (t) => {
    const o = t.p.map((p) => [p[k], p[l]])
    return flatArea(o) < 0 ? o.reverse() : o
  }
  const other = flat(b)
  let o = flat(a)
  for (let i = 0; i < 3 && o.length; i++) o = cut(o, other[i], other[(i + 1) % 3])
  const area = o.length > 2 ? Math.abs(flatArea(o)) / size[drop] : 0
  if (area < 1e-5) return null
  const lift = (p) => {
    const q = [0, 0, 0]
    q[k] = p[0]
    q[l] = p[1]
    q[drop] = a.p[0][drop] - (a.n[k] * (p[0] - a.p[0][k]) + a.n[l] * (p[1] - a.p[0][l])) / a.n[drop]
    return q
  }
  return { area, points: o.map(lift) }
}

/** Finds the first surface on a ray. */
export class Rays {
  grid = new Map()

  constructor(triangles) {
    if (triangles.some((t) => t.name !== 'ground')) this.soil = new Rays(triangles.filter((t) => t.name === 'ground'))
    // Glass hides nothing.
    for (const t of triangles) if (t.name !== 'pane') cells(t, RAY_CELL, (x, y, z) => into(this.grid, cellKey(x, y, z), t))
  }

  first(from, d) {
    const at = from.map((v) => Math.floor(v / RAY_CELL))
    const step = d.map(Math.sign)
    const next = from.map((v, k) => (d[k] ? ((at[k] + (d[k] > 0 ? 1 : 0)) * RAY_CELL - v) / d[k] : Infinity))
    const size = d.map((v) => (v ? RAY_CELL / Math.abs(v) : Infinity))
    let best = null
    for (let t = 0; t < FAR; ) {
      const end = Math.min(...next)
      for (const s of this.grid.get(cellKey(...at)) ?? []) {
        const facing = dot(s.n, d)
        if (Math.abs(facing) < 1e-6) continue
        const distance = dot(s.n, minus(s.p[0], from)) / facing
        // Where a body stands on another one, the back of the lower one counts.
        if (distance < 0 || distance > (best ? best.distance + (facing > 0 ? TOUCH : -TOUCH) : FAR)) continue
        const q = along(from, d, distance)
        if ([0, 1, 2].every((j) => dot(cross(minus(s.p[(j + 1) % 3], s.p[j]), minus(q, s.p[j])), s.n) >= 0)) best = { distance, facing, at: q, name: s.name }
      }
      if (best && best.distance <= end) return best
      const k = next.indexOf(end)
      at[k] += step[k]
      t = end
      next[k] += size[k]
    }
    return best
  }

  /** True when a person outside can see the point. Inside a solid body each ray meets the back of a face. */
  sees(point, n) {
    const from = along(point, n, 0.004)
    if (this.soil.first(from, [0, 1, 0])) return false
    // Nobody looks at the lower side of a thing that lies almost on the ground.
    if (n[1] < -0.9 && (this.first(from, [0, -1, 0])?.distance ?? FAR) < 0.5) return false
    const [u] = [cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])].map((v) => v.map((q) => q / Math.hypot(...v)))
    const w = cross(n, u)
    for (const [tilt, count] of [[0, 1], [0.6, 6], [1.15, 6]]) for (let k = 0; k < count; k++) {
      const a = (k / count) * 2 * Math.PI + tilt
      const [c, s] = [Math.cos(tilt), Math.sin(tilt)]
      const d = n.map((v, j) => v * c + (u[j] * Math.cos(a) + w[j] * Math.sin(a)) * s)
      const hit = this.first(from, d)
      if (!hit) {
        if (d[1] > -0.02) return true
        continue
      }
      if (hit.facing > 0 || hit.distance < 0.03) continue
      // The space in front can be the inside of a hollow house, which has no floor or roof of its own.
      const eye = along(hit.at, d, -0.05)
      const up = this.first(eye, [0, 1, 0])
      if ((!up || up.facing < 0) && !this.soil.first(eye, [0, 1, 0])) return true
    }
    return false
  }
}

/**
 * Finds visible surfaces with different looks that overlap in one plane. Such surfaces flicker when the camera moves,
 * because the rounding of the depth decides for each pixel which one is in front.
 * `parts` are named typed arrays from MeshBuilder, as an object or as [name, arrays] pairs. `gap` is the largest distance between the planes, in metres.
 * `least` is the smallest area in m². Returns [{ area, gap, at, a, b }] with the largest first, where a and b are { name, part, i }.
 */
export function samePlane(parts, { gap = 0.0025, least = 0.004, hidden = false } = {}) {
  const triangles = trianglesOf(parts)
  const buckets = new Map()
  triangles.forEach((t, id) => {
    if (t.area < least) return
    t.id = id
    const ways = TWO_SIDED.includes(t.name) ? [t.n, t.n.map((v) => -v)] : [t.n]
    for (const facing of ways.flatMap(facings)) cells(t, CELL, (x, y, z) => into(buckets, facing * 4e10 + cellKey(x, y, z), t))
  })
  const seen = new Set()
  const found = []
  let rays = null
  for (const list of buckets.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const [a, b] = [list[i], list[j]]
    const turn = dot(a.n, b.n)
    if (Math.abs(turn) < 0.99999 || (a.name === b.name && a.name === 'ground')) continue
    if (Math.abs(dot(a.n, minus(b.p[0], a.p[0]))) > gap + 0.05) continue
    const key = Math.min(a.id, b.id) * 1e7 + Math.max(a.id, b.id)
    if (seen.has(key)) continue
    seen.add(key)
    const both = common(a, b)
    if (!both || both.area < least) continue
    const middle = mean(both.points)
    const distance = Math.abs(dot(b.n, minus(middle, b.p[0])))
    if (distance > gap || sameLook(a, b, middle)) continue
    if (!hidden) {
      rays ??= new Rays(triangles)
      const inner = both.points.map((p) => along(p, minus(middle, p), 0.3))
      const outward = turn < 0 && TWO_SIDED.includes(a.name) ? b.n : a.n
      const seenPoints = [middle, ...inner].filter((p) => rays.sees(along(p, outward, distance), outward)).length
      both.area *= seenPoints / (inner.length + 1)
      if (both.area < least) continue
    }
    found.push({ area: both.area, gap: distance, at: middle, a: { name: a.name, part: a.part, i: a.i }, b: { name: b.name, part: b.part, i: b.i } })
  }
  return found.sort((p, q) => q.area - p.area)
}

export const areaOf = (pairs) => pairs.reduce((sum, { area }) => sum + area, 0)
