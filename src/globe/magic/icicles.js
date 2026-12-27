import { rng } from '../../random.js'
import { noise } from './noise.js'

/** Blue above 1 marks ice for the snow material, see ../look.js. */
export const ICE = [0.5, 0.74, 1.06]
/** The least height of a roof edge above the ground, in metres. A person must fit below. */
const HIGH = 2.4
const LONGEST = 1.5

/** One icicle that hangs from a point. */
export function icicle(to, [x, y, z], length, radius, sides) {
  const base = to.position.length / 3
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2
    const [n, m] = [Math.cos(a), Math.sin(a)]
    to.position.push(x + n * radius, y, z + m * radius)
    to.normal.push(n * 0.98, -0.1, m * 0.98)
  }
  to.position.push(x, y - length, z)
  to.normal.push(0, -1, 0)
  for (let i = 0; i <= sides; i++) {
    to.color.push(...ICE)
    to.uv.push(x, z)
    if (i < sides) to.index.push(base + i, base + sides, base + ((i + 1) % sides))
  }
}

/** Icicles below the snow of the level roof edges from layBlanket(). They stand in groups, with long ones in the middle. */
export function growIcicles(lines, to, { near, ground, seed = 1 }) {
  const random = rng(seed)
  for (const { a, b, out, over, thick } of lines) {
    const flat = Math.hypot(b[0] - a[0], b[2] - a[2])
    if (flat < 0.3 || Math.abs(b[1] - a[1]) > flat * 0.3) continue
    const height = Math.min(a[1], b[1]) - ground((a[0] + b[0]) / 2, (a[2] + b[2]) / 2)
    if (height < HIGH) continue
    for (let s = random() * 0.3; s < flat; s += (near ? 0.12 : 0.6) + random() * (near ? 0.3 : 0.8)) {
      const t = s / flat
      const [x, y, z] = [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t)
      const group = Math.max(0, noise(x * 0.45 + 31, z * 0.45) * 1.9 - 0.62)
      if (group < 0.12) continue
      const length = Math.min(LONGEST, height * 0.3, 0.12 + group * group * (0.35 + random() * 1.15))
      if (!near && length < 0.4) continue
      const o = over * (0.15 + random() * 0.6)
      icicle(to, [x + out[0] * o, y - thick * 0.1, z + out[1] * o], length, 0.022 + length * 0.055, near ? 5 : 3)
    }
  }
}
