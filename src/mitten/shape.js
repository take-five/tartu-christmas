import * as THREE from 'three'
import { AROUND, ROWS, THUMB } from './pattern.js'

// The mitten as two knitted tubes. Lying and held it is flat. On the post of a fence its cuff is stretched around the post,
// and the empty end leans over.

const [LENGTH, WIDE] = [0.262, 0.055]
/** Half the thickness of an empty mitten. */
const FLAT = 0.0125
const [UP, SIDES, THUMB_UP, THUMB_SIDES] = [44, 40, 14, 18]
/** A post has half this width, and the cuff goes down this far below its top. The rail of the fence is below. */
const [POST, DOWN] = [0.035, 0.082]
const mix = (a, b, t) => a + (b - a) * t
const ease = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Half the width of the flat hand. The tip has two straight edges. */
function halfWidth(t) {
  const hand = mix(WIDE * 0.86, WIDE, ease(0.2, 0.42, t)) + 0.004 * ease(0.06, 0, t)
  return t < 0.76 ? hand : hand * Math.max(0.05, 1 - ((t - 0.76) / 0.24) ** 1.15 * 0.97)
}

/** The middle of the hand at a share of its length, with the direction to the tip and to the back of the hand. */
const LINES = {
  flat: (t) => {
    // The snow below is not even, so the cuff and the tip lie a little higher.
    const bend = 0.02 * (t - 0.45) ** 2 * 4
    return { at: [0, t * LENGTH, bend], lean: -(t - 0.45) * 0.16 }
  },
  post: (() => {
    // The end leans forward from the top of the post on.
    const steps = 60
    const line = [[0, -DOWN, 0]]
    const lean = (t) => 0.85 * ease(0.33, 0.85, t)
    for (let i = 1; i <= steps; i++) {
      const [, y, z] = line[i - 1]
      const a = lean((i - 0.5) / steps)
      line.push([0, y + (Math.cos(a) * LENGTH) / steps, z + (Math.sin(a) * LENGTH) / steps])
    }
    return (t) => {
      const f = Math.min(steps - 1e-6, t * steps)
      const i = Math.floor(f)
      return { at: line[i].map((v, k) => mix(v, line[i + 1][k], f - i)), lean: lean(t) }
    }
  })(),
}

/** Half the size of the opening to a side and to the back, and how square it is. */
function section(kind, t) {
  const wide = halfWidth(t)
  const thick = FLAT * Math.min(1, wide / 0.02) * (1 - 0.25 * ease(0.8, 1, t)) + 0.0025 * ease(0.1, 0, t)
  if (kind === 'flat') return { wide, thick, power: 2.6 }
  const empty = ease(0.31, 0.5, t)
  return { wide: mix(POST + 0.0075, wide, empty), thick: mix(POST + 0.0075, thick, empty), power: mix(7, 2.6, empty) }
}

function ring(angle, { wide, thick, power }) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  const r = (Math.abs(c) ** power + Math.abs(s) ** power) ** (-1 / power)
  return [c * r * wide, s * r * thick]
}

function tube(rows, sides, point, stitch, target) {
  const base = target.position.length / 3
  for (let i = 0; i <= rows; i++) for (let k = 0; k <= sides; k++) {
    target.position.push(...point(i / rows, (k / sides) * Math.PI * 2))
    target.stitch.push(...stitch(i / rows, k / sides))
  }
  for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) {
    const a = base + i * (sides + 1) + k
    target.index.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1)
  }
}

/** `kind` is flat or post. y goes from the edge to the tip, +x to the thumb, and +z is the back of the hand. On a post y = 0 is its top. */
export function mittenShape(kind) {
  const target = { position: [], stitch: [], index: [] }
  const line = LINES[kind]
  const hand = (t, angle, out = 0) => {
    const { at, lean } = line(t)
    const [x, d] = ring(angle, section(kind, t))
    const depth = d + out
    // Soft wool is never even.
    const dent = kind === 'flat' ? 0.0022 * Math.sin(t * 13 + x * 40) * Math.sin(x * 55 + 1) : 0.002 * Math.sin(t * 17 + angle * 2)
    return [at[0] + x, at[1] - Math.sin(lean) * (depth + dent), at[2] + Math.cos(lean) * (depth + dent)]
  }
  tube(UP, SIDES, hand, (t, a) => [a * AROUND, t * ROWS], target)
  // The rolled edge of the cuff has an inner side, or a view from below would go through the wool.
  tube(5, SIDES, (t, angle) => {
    const [x, y, z] = hand(t * 0.16, angle)
    const { at } = line(t * 0.16)
    const share = 1 - 0.0035 / Math.hypot(x - at[0], z - at[2])
    return [at[0] + (x - at[0]) * share, y, at[2] + (z - at[2]) * share]
  }, (t, a) => [a * AROUND, t * ROWS * 0.16], target)

  const root = 0.47
  const { at, lean } = line(root)
  const { wide } = section(kind, root)
  const long = 0.078
  tube(THUMB_UP, THUMB_SIDES, (t, angle) => {
    const size = 0.0185 * (1 - 0.12 * t) * Math.sqrt(Math.max(0.0008, 1 - Math.max(0, (t - 0.62) / 0.38) ** 2.4))
    const [x, d] = ring(angle, { wide: size, thick: size * 0.62, power: 2.3 })
    const turn = -0.62 + 0.25 * t
    // The root of the thumb is inside the hand.
    const along = t * long - 0.012
    const [px, py] = [wide - 0.012 + x * Math.cos(turn) - along * Math.sin(turn), x * Math.sin(turn) + along * Math.cos(turn)]
    const drop = kind === 'flat' ? 0 : 0.2 * Math.max(0, along)
    return [at[0] + px, at[1] + py * Math.cos(lean) - Math.sin(lean) * d - drop, at[2] + py * Math.sin(lean) + Math.cos(lean) * d]
  }, (t, a) => [a * 24, ROWS + 0.01 + t * (THUMB - 0.02)], target)

  const geometry = new THREE.BufferGeometry().setIndex(target.index)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(target.position, 3))
  geometry.setAttribute('stitch', new THREE.Float32BufferAttribute(target.stitch, 2))
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}
