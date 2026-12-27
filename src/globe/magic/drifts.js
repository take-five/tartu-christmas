import { noise } from './noise.js'
import { face } from './wind.js'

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
  }
  for (let k = 0; k < rings * sides; k++) {
    const [p, q] = [base + k, base + k - (k % sides) + ((k + 1) % sides)]
    face(to, p, q, p + sides)
    face(to, q, q + sides, p + sides)
  }
}
