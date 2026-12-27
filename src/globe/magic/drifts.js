import { noise } from './noise.js'
import { face, strip } from './wind.js'

const SNOW = [0.82, 0.84, 0.93]

/** A soft heap of snow around a post or a tree. */
export function heap(to, [x, z], ground, radius, height) {
  const [rings, sides] = [4, 11]
  const base = to.position.length / 3
  for (let r = 0; r <= rings; r++) for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2
    const t = r / rings
    const far = radius * t * (0.75 + 0.5 * noise(x + Math.cos(a) * 1.7 + 50, z + Math.sin(a) * 1.7))
    const [px, pz] = [x + Math.cos(a) * far, z + Math.sin(a) * far]
    const up = height * (Math.cos(t * Math.PI) * 0.5 + 0.5)
    const slope = (height / radius) * Math.sin(t * Math.PI) * 1.5
    const l = Math.hypot(1, slope)
    to.position.push(px, ground(px, pz) + up - 0.03 * t, pz)
    to.normal.push((Math.cos(a) * slope) / l, 1 / l, (Math.sin(a) * slope) / l)
    to.color.push(...SNOW)
    to.uv.push(px, pz)
    if (!r) continue
    const [p, q] = [base + (r - 1) * sides + i, base + (r - 1) * sides + ((i + 1) % sides)]
    face(to, p, q, p + sides)
    face(to, q, q + sides, p + sides)
  }
}

/** Snow that the wind has blown against the foot of a wall. `isFree(x, z)` is false where a door or a gate must stay open. */
export function drift(to, ring, ground, isFree) {
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length < 1.5) return
    const r = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    // Outlines run so that their outside is on this hand, see geo/polygon.js.
    const n = isOutside(ring, a, b, r) ? [r[1], -r[0]] : [-r[1], r[0]]
    const parts = Math.ceil(length / 1.1)
    let last = null
    for (let k = 0; k <= parts; k++) {
      const [x, z] = [a[0] + (r[0] * length * k) / parts, a[1] + (r[1] * length * k) / parts]
      const size = Math.max(0, noise(x * 0.21 + 9, z * 0.21) * 1.7 - 0.45) * (isFree(x + n[0], z + n[1]) ? 1 : 0)
      const row = [[0.02, 1], [0.3, 0.62], [0.75, 0.2], [1.3, -0.04]].map(([out, up], j) => {
        const [px, pz] = [x + n[0] * out * (0.5 + size), z + n[1] * out * (0.5 + size)]
        to.position.push(px, ground(px, pz) + up * 0.55 * size - (size ? 0 : 0.05), pz)
        const lie = [0.75, 0.6, 0.35, 0.1][j]
        to.normal.push(n[0] * lie, Math.sqrt(1 - lie * lie), n[1] * lie)
        to.color.push(...SNOW)
        to.uv.push(px, pz)
        return to.position.length / 3 - 1
      })
      if (last && size) strip(to, last, row)
      last = row
    }
  })
}

const isOutside = (ring, a, b, r) => {
  let area = 0
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    area += p[0] * q[1] - q[0] * p[1]
  })
  return area > 0
}
