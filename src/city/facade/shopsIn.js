import SHOPS from '../../data/shops.json' with { type: 'json' }
import { inside } from '../../geo/polygon.js'

/** The survey puts some shops on the pavement in front of their house. */
const NEAR = 1.5

/** The shops of OpenStreetMap in a house, as [x, z, kind]. */
export function shopsIn(ring) {
  const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]))
  const [x0, x1, z0, z1] = [Math.min(...xs) - NEAR, Math.max(...xs) + NEAR, Math.min(...zs) - NEAR, Math.max(...zs) + NEAR]
  return SHOPS.filter(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1 && (inside(ring, x, z) || distance(ring, x, z) < NEAR))
}

/** The kind of the shop that is nearest to a window, or null where no shop is known. */
export function kindAt(shops, x, z) {
  let [best, kind] = [Infinity, null]
  for (const [a, b, name] of shops) {
    const d = Math.hypot(a - x, b - z)
    if (d < best) [best, kind] = [d, name]
  }
  return kind
}

function distance(ring, x, z) {
  return Math.min(...ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length]
    const [dx, dz] = [bx - ax, bz - az]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(x - ax - dx * t, z - az - dz * t)
  }))
}
