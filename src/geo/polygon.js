// Rings are arrays of [x, z] with positive shoelace area, so the outward
// normal of edge (dx, dz) is (dz, -dx).

export const area = (ring) => ring.reduce((sum, [x, z], i) => {
  const [nx, nz] = ring[(i + 1) % ring.length]
  return sum + x * nz - nx * z
}, 0) / 2

export function inside(ring, x, z) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i]
    const [xj, zj] = ring[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit
  }
  return hit
}

/**
 * The same test as `inside` for a ring that does not change. The edges are sorted into bands
 * along z, because the river has many edges and people ask about it in every frame.
 */
export function insideOf(ring) {
  const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])]
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  const size = (z1 - z0) / ring.length || 1
  const band = (z) => Math.floor((z - z0) / size)
  const bands = Array.from({ length: band(z1) + 1 }, () => [])
  ring.forEach((b, i) => {
    const a = ring[(i + ring.length - 1) % ring.length]
    for (let k = band(Math.min(a[1], b[1])); k <= band(Math.max(a[1], b[1])); k++) bands[k].push([b, a])
  })
  return (x, z) => {
    if (!(x >= x0 && x <= x1 && z >= z0 && z <= z1)) return false
    let hit = false
    for (const [[xi, zi], [xj, zj]] of bands[band(z)]) {
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit
    }
    return hit
  }
}

export function edge(ring, i) {
  const a = ring[i]
  const b = ring[(i + 1) % ring.length]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const dir = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  return { a, b, length, dir, normal: [dir[1], -dir[0]] }
}

export const isConvex = (ring) => ring.every((_, i) => {
  const a = edge(ring, i).dir
  const b = edge(ring, (i + 1) % ring.length).dir
  return a[0] * b[1] - a[1] * b[0] > -0.02
})

export function offset(ring, distance) {
  return ring.map((p, i) => {
    const before = edge(ring, (i + ring.length - 1) % ring.length).normal
    const after = edge(ring, i).normal
    // The limit stops very sharp corners from producing long spikes.
    const k = distance / Math.max(0.35, 1 + before[0] * after[0] + before[1] * after[1])
    return [p[0] + (before[0] + after[0]) * k, p[1] + (before[1] + after[1]) * k]
  })
}

export function clipHalfPlane(points, a, b, c) {
  const out = []
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]
    const dp = a * p[0] + b * p[1] - c
    const dq = a * q[0] + b * q[1] - c
    if (dp <= 0) out.push(p)
    if (dp < 0 !== dq < 0 && dp !== 0 && dq !== 0) {
      const t = dp / (dp - dq)
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
    }
  })
  return out.length < 3 ? [] : out
}

export function closestOnSegment(x, z, a, b) {
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)))
  return [a[0] + dx * t, a[1] + dz * t]
}

export function distanceToSegment(x, z, a, b) {
  const [cx, cz] = closestOnSegment(x, z, a, b)
  return Math.hypot(x - cx, z - cz)
}

export function simplify(ring, tolerance = 0.12) {
  let out = ring.filter((p, i) => {
    const q = ring[(i + ring.length - 1) % ring.length]
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > tolerance
  })
  for (let i = 0; i < out.length && out.length > 3;) {
    const a = out[(i + out.length - 1) % out.length]
    const b = out[(i + 1) % out.length]
    if (distanceToSegment(...out[i], a, b) < tolerance) out = out.filter((_, j) => j !== i)
    else i++
  }
  return out
}

/** Returns the corrected position of a circle that overlaps the ring, or null. */
export function pushOut(ring, x, z, radius) {
  let best = Infinity
  let nearest
  let normal
  for (let i = 0; i < ring.length; i++) {
    const e = edge(ring, i)
    const p = closestOnSegment(x, z, e.a, e.b)
    const d = Math.hypot(x - p[0], z - p[1])
    if (d < best) [best, nearest, normal] = [d, p, e.normal]
  }
  const within = inside(ring, x, z)
  if (!within && best >= radius) return null
  if (within || best < 1e-6) return [nearest[0] + normal[0] * radius, nearest[1] + normal[1] * radius]
  return [nearest[0] + ((x - nearest[0]) / best) * radius, nearest[1] + ((z - nearest[1]) / best) * radius]
}
