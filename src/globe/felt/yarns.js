import * as THREE from 'three'
import { rng } from '../../random.js'

/** Texels along each side of a picture, and the stitches that it shows along a side. Lengths of cloth are counted in stitches too. */
const SIZE = 256
export const STITCHES = 8
const CELL = SIZE / STITCHES

/** The kinds of surface by number. `gloss` is for buttons, beads and noses, and it has no picture. */
export const YARNS = Object.fromEntries(['felt', 'knit', 'rib', 'curls', 'strands', 'gloss'].map((name, i) => [name, i]))
/** How strongly each picture bends the normals. */
const DEPTH = { felt: 1.3, knit: 5.5, rib: 6, curls: 5, strands: 5, gloss: 0 }
/** The points of a stitch lie this much lower than its shoulders, in stitches. The material moves the colours of a chart by the same amount. */
export const POINT = 0.55

const wrap = (v) => ((v % SIZE) + SIZE) % SIZE

/** Draws a thin soft line into a picture that repeats: `lay(value, share)` mixes the height at a texel with the new one. */
function hair(map, random, { x, y, angle, length, bend, height, wide = 1 }) {
  for (let s = 0; s < length; s++) {
    const share = Math.sin((s / length) * Math.PI)
    for (let k = -wide; k <= wide; k++) {
      const i = wrap(Math.round(y + Math.cos(angle) * k)) * SIZE + wrap(Math.round(x - Math.sin(angle) * k))
      map[i] += (height - map[i]) * share * (k ? 0.35 : 0.8)
    }
    x += Math.cos(angle)
    y += Math.sin(angle)
    angle += bend
  }
}

const HEIGHTS = {
  /** Short fibres in all directions, pressed flat. */
  felt(random) {
    const map = new Float32Array(SIZE * SIZE).fill(0.5)
    for (let n = 0; n < 5200; n++) hair(map, random, { x: random() * SIZE, y: random() * SIZE, angle: random() * 7, length: random.range(8, 34), bend: random.range(-0.09, 0.09), height: random.range(0.15, 1), wide: random() < 0.25 ? 1 : 0 })
    return map
  },
  /** Two slanted legs make one stitch. */
  knit: (random) => stitches(random, () => 1),
  /** Two columns of stitches stand out, and two lie behind them. */
  rib: (random) => stitches(random, (u) => 0.28 + 0.72 * Math.max(0, Math.sin((u * Math.PI) / 2)) ** 0.5),
  /** Loops of thick wool, as on a sheep or a pompon. */
  curls(random) {
    const map = new Float32Array(SIZE * SIZE).fill(0.05)
    for (let n = 0; n < 520; n++) {
      const [x, y, r, way] = [random() * SIZE, random() * SIZE, random.range(5, 10), random() < 0.5 ? 1 : -1]
      const height = random.range(0.55, 1)
      for (let s = 0; s < 44; s++) {
        const [a, d] = [way * s * 0.17, r * (1 - s / 70)]
        const [cx, cy] = [x + Math.cos(a) * d, y + Math.sin(a) * d]
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          const round = 1 - (dx * dx + dy * dy) / 11
          if (round <= 0) continue
          const i = wrap(Math.round(cy + dy)) * SIZE + wrap(Math.round(cx + dx))
          map[i] = Math.max(map[i] * (s < 3 ? 0.9 : 1), height * Math.sqrt(round))
        }
      }
    }
    return map
  },
  /** Threads of twisted yarn side by side, for hair. They run along v. */
  strands(random) {
    const map = new Float32Array(SIZE * SIZE)
    const shifts = Array.from({ length: STITCHES * 2 }, () => random())
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const u = (x / CELL) * 2
      const f = u - Math.floor(u)
      const twist = Math.sin((y / CELL) * 2 * Math.PI + f * 4 + shifts[Math.floor(u)] * 7)
      map[y * SIZE + x] = Math.sin(f * Math.PI) ** 0.6 * (0.82 + 0.18 * twist)
    }
    return map
  },
  gloss: () => new Float32Array(SIZE * SIZE).fill(1),
}

/** Rows of stitches with a few fibres that stand out. `high(u)` is the height of a column. */
function stitches(random, high) {
  const map = new Float32Array(SIZE * SIZE)
  const swell = Array.from({ length: STITCHES * STITCHES }, () => random.range(0.9, 1))
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const [u, v] = [(x + 0.5) / CELL, (y + 0.5) / CELL]
    const f = u - Math.floor(u)
    // The legs lean to each other, so the row is higher at the sides of the stitch.
    const way = v - Math.abs(f - 0.5) * 2 * POINT
    const row = Math.floor(way)
    const t = way - row
    const leg = Math.sin(((f * 2) % 1) * Math.PI) ** 0.55
    const twist = 0.07 * Math.sin((t * 3 + (f < 0.5 ? f : -f) * 4) * Math.PI * 2)
    map[y * SIZE + x] = high(u) * (0.18 + 0.82 * leg * (Math.sin(t * Math.PI) ** 0.42) * (0.93 + twist)) * swell[(((row + STITCHES) % STITCHES) * STITCHES + Math.floor(u)) % swell.length]
  }
  for (let n = 0; n < 420; n++) hair(map, random, { x: random() * SIZE, y: random() * SIZE, angle: random() * 7, length: random.range(8, 26), bend: random.range(-0.12, 0.12), height: random.range(0.6, 1), wide: 0 })
  return map
}

/** One texture with a layer for each kind of yarn: the slopes in red and green, the height in blue, and the lightness of single fibres in alpha. */
export function yarnTexture() {
  const random = rng(4)
  const names = Object.keys(YARNS)
  const data = new Uint8Array(SIZE * SIZE * 4 * names.length)
  names.forEach((name, layer) => {
    const map = HEIGHTS[name](random)
    const shade = new Float32Array(SIZE * SIZE).fill(0.5)
    if (name !== 'gloss') for (let n = 0; n < 2600; n++) hair(shade, random, { x: random() * SIZE, y: random() * SIZE, angle: random() * 7, length: random.range(6, 30), bend: random.range(-0.1, 0.1), height: random(), wide: 0 })
    for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i++) {
      const slope = (dx, dy) => (map[wrap(y - dy) * SIZE + wrap(x - dx)] - map[wrap(y + dy) * SIZE + wrap(x + dx)]) * DEPTH[name]
      const n = [slope(1, 0), slope(0, 1)].map((s) => Math.max(-0.96, Math.min(0.96, s / Math.hypot(1, s))))
      data.set([n[0] * 127.5 + 127.5, n[1] * 127.5 + 127.5, map[i] * 255, shade[i] * 255], (layer * SIZE * SIZE + i) * 4)
    }
  })
  const texture = new THREE.DataArrayTexture(data, SIZE, SIZE, names.length)
  return Object.assign(texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true })
}
