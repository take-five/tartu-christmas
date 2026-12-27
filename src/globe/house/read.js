/** Where each list of a context ends now. What a house adds comes after these places. */
export const markOf = (ctx) => ({
  builders: Object.values(ctx.builders).map((b) => ({ b, vertex: b.position.length / 3, index: b.index.length })),
  bulbs: ctx.bulbs.position.length,
  lights: ctx.field.lights.length,
})

export const startIn = (mark, builder) => mark.builders.find(({ b }) => b === builder)

/** A point of the world as [along, height, out] of a wall. */
export function measure(wall) {
  const [x0, , z0] = wall.at(0, 0, 0)
  const { r, n } = wall
  return (x, y, z) => [(x - x0) * r[0] + (z - z0) * r[1], y, (x - x0) * n[0] + (z - z0) * n[1]]
}

const merge = (box, [s, y, d]) => { box.s0 = Math.min(box.s0, s); box.s1 = Math.max(box.s1, s); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y); box.d = Math.max(box.d, d) }
const empty = () => ({ s0: Infinity, s1: -Infinity, y0: Infinity, y1: -Infinity, d: -Infinity })

/** The windows on a wall: { s0, s1, y0, y1, first, count } with their corners in the list of the window mesh. */
export function windowsOn(ctx, mark, wall) {
  const { window } = ctx.builders
  const { position: p, normal, win } = window
  const to = measure(wall)
  const list = []
  let last = null
  for (let v = startIn(mark, window).vertex; v < p.length / 3; v++) {
    const at = to(p[v * 3], p[v * 3 + 1], p[v * 3 + 2])
    const isHere = normal[v * 3] * wall.n[0] + normal[v * 3 + 2] * wall.n[1] > 0.95 && Math.abs(at[2]) < 0.7 && at[0] > -0.1 && at[0] < wall.length + 0.1
    if (!isHere) { last = null; continue }
    // Each opening has its own seed.
    const id = `${win[v * 4]},${win[v * 4 + 1]},${win[v * 4 + 2]}`
    if (!last || last.id !== id) list.push((last = { ...empty(), id, first: v, count: 0 }))
    last.count++
    merge(last, at)
  }
  return list
}

/** Boxes around all triangles that stand out of a wall by 0.07 to 1.6 m. */
export function partsOn(ctx, mark, wall) {
  const to = measure(wall)
  const parts = []
  for (const { b, index } of mark.builders) {
    if (b === ctx.builders.window || b === ctx.builders.roof) continue
    for (let i = index; i < b.index.length; i += 3) {
      const box = empty()
      for (let k = 0; k < 3; k++) { const v = b.index[i + k] * 3; merge(box, to(b.position[v], b.position[v + 1], b.position[v + 2])) }
      if (box.s1 < 0 || box.s0 > wall.length || box.d < -0.4 || box.d > 1.6) continue
      if (box.d > 0.07) parts.push(box)
    }
  }
  return parts
}

export const overlaps = (a, b) => a.s0 < b.s1 && a.s1 > b.s0 && a.y0 < b.y1 && a.y1 > b.y0

/** The height of the surface that the house added to `builder`, at a place, or null. */
export function heightOver(builder, from, x, z) {
  const { position: p, index } = builder
  let high = null
  for (let i = from; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3]
    const [ux, uz, vx, vz, wx, wz] = [p[b] - p[a], p[b + 2] - p[a + 2], p[c] - p[a], p[c + 2] - p[a + 2], x - p[a], z - p[a + 2]]
    const size = ux * vz - uz * vx
    if (Math.abs(size) < 1e-6) continue
    const [s, t] = [(wx * vz - wz * vx) / size, (ux * wz - uz * wx) / size]
    if (s < -1e-4 || t < -1e-4 || s + t > 1.0002) continue
    const y = p[a + 1] + (p[b + 1] - p[a + 1]) * s + (p[c + 1] - p[a + 1]) * t
    if (high === null || y > high) high = y
  }
  return high
}
