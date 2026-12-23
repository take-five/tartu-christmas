import { SKULL } from './sculpture.js'

// The pattern of a tabby cat with a white bib. The two coats use the same pattern with other colours.

const { sin, abs, max, min, hypot, PI } = Math
const smooth = (a, b, v) => {
  const t = min(1, max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const waves = (x, y, z) => sin(x * 71 + 1.3) * sin(y * 83 + 0.4) * sin(z * 67 + 2.1)
/** 1 in the middle of a stripe. The stripes repeat after `every` metres. */
const stripe = (v, every, wide = 0.15) => smooth(-wide, wide + 0.35, sin((v / every) * PI * 2))

function face(x, y, z) {
  const [u, v, w] = [abs(x), y - SKULL[1], z - SKULL[2]]
  const brow = stripe(u + 0.0045, 0.0125) * smooth(0.012, 0.02, v) * smooth(0.031, 0.024, u) * smooth(-0.03, -0.01, w)
  const cheek = stripe(v + u * 0.35 + 0.003, 0.0165) * smooth(0.026, 0.034, u) * smooth(0.012, 0.004, v)
  const crown = stripe(x, 0.017) * smooth(-0.002, -0.014, w) * smooth(-0.02, 0, v)
  const neck = stripe(y * 1.2 - z * 0.3, 0.027) * smooth(-0.05, -0.066, v) * smooth(0.012, -0.01, w)
  const muzzle = smooth(0.027, 0.0195, hypot(x * 0.95, v + 0.0225, w - 0.041))
  // A narrow white line goes up from the nose, and the throat is white.
  const line = smooth(0.0065, 0.003, u + max(0, v) * 0.16) * smooth(0.026, 0.012, v) * smooth(0.02, 0.034, w)
  const throat = smooth(0.036, 0.022, u) * smooth(-0.026, -0.036, v) * smooth(-0.022, -0.004, w)
  const nose = smooth(0.0068, 0.0052, hypot(x * 0.95, (v + 0.0075) * 1.25, w - 0.0535))
  const ear = smooth(0.03, 0.04, v) * smooth(0.021, 0.026, u) * smooth(-0.006, -0.002, w)
  // The line of the mouth goes down from the nose and out to both sides.
  const lips = smooth(0.0019, 0.0007, abs(v + 0.0215 + 0.0045 * sin(min(1, u / 0.0135) * PI))) * smooth(0.0145, 0.009, u)
  const split = smooth(0.0016, 0.0006, u) * smooth(-0.0225, -0.021, v) * smooth(-0.009, -0.011, v)
  const mouth = max(lips, split) * smooth(0.036, 0.042, w) * 0.55
  return { dark: max(brow, cheek, crown, neck, mouth) * (1 - ear), white: max(muzzle, line, throat) * (1 - mouth), pink: max(nose, ear * 0.6) }
}

function trunk(x, y, z) {
  const u = abs(x)
  const wobble = waves(x, y, z) * 0.011 + waves(z * 2.1, x * 1.7, y * 2.3) * 0.006
  const front = smooth(0.028, 0.048, z)
  const leg = front * smooth(0.15, 0.13, y)
  const side = stripe(y * 0.55 - z + wobble, 0.034) * (1 - leg)
  const spine = smooth(0.016, 0.006, u) * smooth(-0.03, -0.055, z + (y - 0.15) * -0.35)
  const rings = stripe(y + wobble * 0.5, 0.026) * leg * smooth(0.04, 0.06, y)
  const bib = smooth(0.034, 0.024, u + abs(y - 0.215) * 0.16 + wobble) * smooth(0.036, 0.052, z) * smooth(0.12, 0.15, y)
  const paws = smooth(0.046, 0.034, y + wobble) * smooth(0.02, 0.04, z)
  return { dark: max(side * 0.78, spine, rings * 0.75), white: max(bib, paws), pink: 0 }
}

/** How much a point has the dark colour of the stripes, the white and the pink: { dark, white, pink }, from 0 to 1. `along` is the place on the tail. */
export function coatAt(part, [x, y, z], along = 0) {
  if (part === 'head') return face(x, y, z)
  if (part === 'body') return trunk(x, y, z)
  return { dark: max(stripe(along + 0.02, 0.052), smooth(0.36, 0.4, along)), white: 0, pink: 0 }
}
