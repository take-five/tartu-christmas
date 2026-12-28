import { noise } from './noise.js'
import { face, strip } from './wind.js'

/** Snow stays on faces that are at least this level. The number is the height of the normal. */
const LEVEL = 0.34
const [SNOW, SHADE] = [[0.8, 0.82, 0.92], [0.46, 0.46, 0.74]]
/** Snow on a broad roof is this thick, and on a narrow ledge a share of its width. In metres. */
const [THICK, SHARE] = [0.46, 0.55]
/** Smaller patches of snow stay as they are. */
const [NARROW, SMALL] = [0.035, 0.012]
/** The soft edge: how far out and up each row lies, as shares of the overhang and of the thickness. */
const EDGE = [[0, 1, 1], [0.48, 0.94, 1], [0.86, 0.7, 1], [1, 0.32, 0.96], [0.84, -0.06, 0.6], [0.36, -0.2, 0.15], [-0.25, -0.12, 0]]
/** The rows that are left: for wide snow, for small things, from afar, and for ledges from afar, where the snow is thinner than two pixels. */
const ROWS = [EDGE, [0, 2, 4, 6].map((i) => EDGE[i]), [0, 3, 6].map((i) => EDGE[i]), [0, 4].map((i) => EDGE[i])]
/** Snow that is narrower than this is a ledge, in metres. */
const LEDGE = 0.25
/** Narrower snow than this looks the same with fewer rows, also from close up. In metres. */
const SLIM = 0.24
/** The edge gets a new point after this many metres, on small things after the second one, and from afar after the third. */
const STEPS = [2.1, 4, 6]
/** Snow that is wider than this has all rows of its edge, in metres. */
const FINE = 0.8
/** Two faces that meet at a larger angle have a soft roll of snow on their ridge. */
const RIDGE = 0.94
/** Two faces that meet at a smaller angle look like one round surface. The number is the cosine. */
const SOFT = 0.9

const mix = (a, b, t) => a + (b - a) * t
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l) }

/** The faces of a builder that can carry snow, with shared corners. */
function faces({ position: p, normal: n, index }, [start, end]) {
  const ids = new Map()
  const corners = []
  const corner = (k) => {
    const key = `${Math.round(p[k] * 40)},${Math.round(p[k + 1] * 40)},${Math.round(p[k + 2] * 40)}`
    let id = ids.get(key)
    if (id === undefined) {
      ids.set(key, (id = corners.length))
      corners.push([p[k], p[k + 1], p[k + 2]])
    }
    return id
  }
  const list = []
  for (let i = start; i < end; i += 3) {
    const [k, l, m] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3]
    if (Math.max(n[k + 1], n[l + 1], n[m + 1]) < LEVEL) continue
    // The corners of a round thing have different normals. With those, two triangles of one plane would get steps in their snow.
    const flat = unit([0, 1, 2].map((c) => { const [e, f] = [(c + 1) % 3, (c + 2) % 3]; return (p[l + e] - p[k + e]) * (p[m + f] - p[k + f]) - (p[l + f] - p[k + f]) * (p[m + e] - p[k + e]) }))
    const side = Math.sign(flat[0] * n[k] + flat[1] * n[k + 1] + flat[2] * n[k + 2]) || 1
    const normal = flat.map((c) => c * side)
    if (normal[1] < LEVEL) continue
    const abc = [corner(k), corner(l), corner(m)]
    if (abc[0] === abc[1] || abc[1] === abc[2] || abc[0] === abc[2]) continue
    const [a, b, c] = abc.map((id) => corners[id])
    const size = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2
    list.push({ abc, size, normal })
  }
  return { corners, list }
}

/** Joins faces that share an edge, and measures each patch. */
function patches({ corners, list }) {
  const edges = new Map()
  const count = corners.length
  list.forEach((own, f) => {
    own.patch = f
    own.abc.forEach((a, i) => {
      const b = own.abc[(i + 1) % 3]
      const id = a < b ? a * count + b : b * count + a
      const edge = edges.get(id)
      if (edge) edge.faces.push(f)
      else edges.set(id, { a, b, faces: [f] })
    })
  })
  const root = (f) => {
    while (list[f].patch !== f) f = list[f].patch = list[list[f].patch].patch
    return f
  }
  for (const { faces } of edges.values()) for (const f of faces.slice(1)) list[root(f)].patch = root(faces[0])
  const sizes = new Map()
  const of = (f) => {
    const id = root(f)
    if (!sizes.has(id)) sizes.set(id, { size: 0, border: 0 })
    return sizes.get(id)
  }
  list.forEach(({ size }, f) => { of(f).size += size })
  for (const { a, b, faces } of edges.values()) if (faces.length === 1) of(faces[0]).border += Math.hypot(corners[a][0] - corners[b][0], corners[a][2] - corners[b][2])
  return { edges: [...edges.values()], of }
}

/**
 * Lays thick snow with a soft edge over all level faces of `from` between two places of its index, and adds it to `to`.
 * `most(x, y, z, width)` limits the thickness at a place. Returns the lower edges, where icicles can grow:
 * { a, b, out, over } with the direction away from the roof and the overhang there.
 */
export function layBlanket(from, to, { range = [0, from.index.length], near = true, most = () => Infinity } = {}) {
  const shape = faces(from, range)
  const { corners, list } = shape
  const { edges, of } = patches(shape)
  const widthOf = ({ size, border }) => (2 * size) / Math.max(border, 0.01)
  const thickAt = (id, patch) => {
    const [x, y, z] = corners[id]
    const width = widthOf(patch)
    return Math.min(THICK, width * SHARE, most(x, y, z, width)) * (0.72 + 0.56 * noise(x * 0.7, z * 0.7))
  }
  // A patch where people walk keeps its snow of before, because a second layer close to it would flicker.
  list.forEach(({ abc: [id] }, f) => { of(f).isPath ??= most(...corners[id], widthOf(of(f))) <= 0 })
  const isCovered = (patch) => patch.size > SMALL && widthOf(patch) > NARROW && !patch.isPath
  const push = (p, n, colour) => {
    to.position.push(...p)
    to.normal.push(...n)
    to.color.push(...colour)
    to.uv.push(p[0], p[2])
    if (to.surfaces) to.surf.push(0, 0)
    return to.position.length / 3 - 1
  }

  // Faces that meet at a corner have one height of snow there and, on a round form, one normal. Without that the snow has a step at each edge.
  const around = corners.map(() => [])
  list.forEach(({ abc, normal }) => abc.forEach((id) => around[id].push(normal)))
  const steepAt = (id) => Math.min(1, (around[id].reduce((sum, n) => sum + n[1], 0) / around[id].length - LEVEL) / 0.3 + 0.35)
  const softAt = (id, normal) => unit(around[id].filter((n) => n[0] * normal[0] + n[1] * normal[1] + n[2] * normal[2] > SOFT).reduce((sum, n) => sum.map((v, k) => v + n[k]), [0, 0, 0]))

  // The top of the snow. Corners are shared inside one face only, because a roof has edges.
  list.forEach(({ abc, normal }, f) => {
    const patch = of(f)
    if (!isCovered(patch)) return
    const [a, b, c] = abc.map((id) => {
      const [x, y, z] = corners[id]
      return push([x, y + thickAt(id, patch) * steepAt(id), z], softAt(id, normal), SNOW)
    })
    face(to, a, b, c)
  })

  // Directions away from the snow at the ends of the outer edges, so that the soft edges meet at a corner.
  const outer = []
  const ends = new Map()
  for (const { a, b, faces: own } of edges) {
    const patch = of(own[0])
    if (!isCovered(patch)) continue
    if (own.length > 1) {
      if (near && own.length === 2 && widthOf(patch) > 0.8) ridge(corners[a], corners[b], ...own.map((f) => list[f]), thickAt(a, patch))
      continue
    }
    const { abc, normal } = list[own[0]]
    const [pa, pb, pc] = [a, b, abc.find((id) => id !== a && id !== b)].map((id) => corners[id])
    const [dx, dz] = [pb[0] - pa[0], pb[2] - pa[2]]
    const flat = Math.hypot(dx, dz)
    if (flat < 0.02) continue
    let out = [-dz / flat, dx / flat]
    if (out[0] * (pc[0] - pa[0]) + out[1] * (pc[2] - pa[2]) > 0) out = [-out[0], -out[1]]
    outer.push({ a, b, out, patch, normal })
    for (const id of [a, b]) ends.set(id, [...(ends.get(id) ?? []), out])
  }
  const cornerOut = (id, own) => {
    const all = ends.get(id)
    if (all.length !== 2) return own
    const sum = [all[0][0] + all[1][0], all[0][1] + all[1][1]]
    const length = Math.hypot(...sum)
    // A sharp corner would send its snow far away.
    return length < 0.8 ? own : sum.map((v) => (v / length) * Math.min(1.5, 2 / length))
  }
  const lines = []
  for (const { a, b, out, patch, normal } of outer) {
    const [pa, pb] = [corners[a], corners[b]]
    const length = Math.hypot(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2])
    // Most of the triangles would be in the snow on window ledges and other small things.
    const isFine = near && widthOf(patch) > FINE
    const parts = Math.max(1, Math.round(length / STEPS[near ? (isFine ? 0 : 1) : 2]))
    const [ta, tb] = [thickAt(a, patch) * steepAt(a), thickAt(b, patch) * steepAt(b)]
    const [oa, ob] = [cornerOut(a, out), cornerOut(b, out)]
    const rows = ROWS[isFine ? 0 : near && widthOf(patch) > SLIM ? 1 : near || widthOf(patch) > LEDGE ? 2 : 3]
    let last = null
    for (let k = 0; k <= parts; k++) {
      const t = k / parts
      const [x, y, z] = [0, 1, 2].map((i) => mix(pa[i], pb[i], t))
      const thick = mix(ta, tb, t)
      const inner = k === 0 ? oa : k === parts ? ob : out
      const wild = noise(x * 1.1 + 7, z * 1.1)
      const over = thick * (0.55 + 0.75 * wild)
      const sag = thick * (wild - 0.45) * 0.5
      const row = rows.map(([o, u, light], i) => {
        const angle = (i / (rows.length - 1)) * 2.7
        const n = unit([out[0] * Math.sin(angle) + normal[0] * Math.max(0, 1 - angle), Math.cos(angle), out[1] * Math.sin(angle) + normal[2] * Math.max(0, 1 - angle)])
        return push([x + inner[0] * o * over, y + u * thick - (o > 0.4 ? sag * o : 0), z + inner[1] * o * over], n, SNOW.map((c, j) => mix(SHADE[j], c, light)))
      })
      if (last) strip(to, last, row)
      last = row
    }
    if (widthOf(patch) > 0.25) lines.push({ a: pa, b: pb, out, over: mix(ta, tb, 0.5) * 0.8, thick: mix(ta, tb, 0.5) })
  }
  return lines

  function ridge(a, b, one, two, thick) {
    const [n, m] = [one.normal, two.normal]
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > RIDGE) return
    // In a valley the third corner of one face is above the plane of the other.
    const third = corners[two.abc.find((id) => corners[id] !== a && corners[id] !== b)]
    if (n[0] * (third[0] - a[0]) + n[1] * (third[1] - a[1]) + n[2] * (third[2] - a[2]) > -0.01) return
    const middle = unit([n[0] + m[0], n[1] + m[1], n[2] + m[2]])
    const parts = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (STEPS[0] * 1.4)))
    let last = null
    for (let k = 0; k <= parts; k++) {
      const t = k / parts
      const at = [0, 1, 2].map((i) => mix(a[i], b[i], t))
      const r = 0.24 + 0.2 * noise(at[0] * 0.9, at[2] * 0.9 + 3)
      const row = [0, 0.25, 0.5, 0.75, 1].map((s) => {
        const d = unit([0, 1, 2].map((i) => mix(n[i], m[i], s)))
        return push(at.map((v, i) => v + d[i] * r - middle[i] * r * 0.62 + (i === 1 ? thick * 0.9 : 0)), d, SNOW)
      })
      if (last) strip(to, last, row)
      last = row
    }
  }
}
