import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { lettering, widthOf } from '../../landmarks/parts/lettering.js'
import { addKinds } from '../furniture.js'
import { box, disc, lump, plot, post, put } from '../shapes.js'
import { COVER } from './surfaces.js'

const [STONE, BRASS, OAK, STEEL, DARK, LEAF, LEAF_DARK, POT, WHITE, RED, GOLD, FIR, FIR_DARK, CARPET] = ['#c9b394', '#b98f4a', '#a9713f', '#9a9c9d', '#1f1e1d', '#4f7a3c', '#355c2c', '#d9d6cf', '#e8e5de', '#b0282a', '#c9a24a', '#2c5a37', '#1e4229', '#8e1f24'].map(rgb)
const SPARK = [3.8, 2.7, 1.4]
const PACKED = [['#b0282a', '#e3c069'], ['#e9e2d2', '#b0282a'], ['#24573a', '#e3c069'], ['#c9a24a', '#8e1f24'], ['#2d4a6e', '#e9e2d2']].map((pair) => pair.map(rgb))

const covered = (builder, cover, draw) => {
  builder.surface = cover
  draw()
  builder.surface = COVER.plain
}
/** Things that look the same at each visit. */
const spread = (n) => (Math.sin(n * 78.233) * 43758.5453) % 1

/** A lamp of a chain. It is a few pixels wide, so eight sides are enough. */
export const spark = (builder, f, r, at) => put(builder, f, new THREE.OctahedronGeometry(r), at, SPARK)

/** A small bunch of fir needles. Many of them in a row make a garland. */
export function tuft(builder, f, at, n, size = 1) {
  for (const k of [0, 1]) {
    const branch = new THREE.ConeGeometry(0.036 * size, 0.2 * size, 4, 1, true).translate(0, 0.05 * size, 0).rotateX(0.5 + 2.2 * Math.abs(spread(n * 2 + k))).rotateY(n * 2.4 + k * 3)
    put(builder, f, branch, at, (n + k) % 3 ? FIR : FIR_DARK)
  }
}

function gift(builder, f, s, d, size, y, k) {
  const [paper, ribbon] = PACKED[k % PACKED.length]
  const h = size * (0.6 + (k % 3) * 0.2)
  box(builder, f, s, size, y, y + h, d - size / 2, d + size / 2, paper)
  box(builder, f, s, size * 0.16, y, y + h + 0.006, d - size / 2 - 0.006, d + size / 2 + 0.006, ribbon)
  box(builder, f, s, size + 0.012, y, y + h + 0.004, d - size * 0.08, d + size * 0.08, ribbon)
  for (const side of [-1, 1]) lump(builder, f, [size * 0.16, size * 0.09], [s + side * size * 0.13, y + h + size * 0.07, d], ribbon)
}

/** A Christmas flower in a pot of plants. */
function poinsettia(builder, f, s, y, d, seed) {
  for (let k = 0; k < 22; k++) {
    const isRed = k > 9
    const leaf = new THREE.ConeGeometry(isRed ? 0.036 : 0.042, isRed ? 0.13 : 0.18, 4, 1, true).scale(1, 1, 0.25).translate(0, 0.07, 0).rotateX(isRed ? 1.05 + (k % 3) * 0.16 : 1.4).rotateY(k * 2.4 + seed)
    put(builder, f, leaf, [s, y + (isRed ? 0.27 + (k % 2) * 0.025 : 0.1 + (k % 4) * 0.04), d], isRed ? RED : k % 2 ? LEAF : LEAF_DARK)
  }
  lump(builder, f, [0.018, 0.018], [s, y + 0.31, d], GOLD)
}

function smallFir(builder, f, s, y, h = 1.25) {
  for (let n = 0; n < 130; n++) {
    const up = n / 130
    const branch = new THREE.ConeGeometry(0.05, 0.24, 4, 1, true).scale(1, 1, 0.5).rotateX(1.9).translate(0, 0, 0.3 * (1 - up)).rotateY(n * 2.39996)
    put(builder, f, branch, [s, y + 0.08 + up * h, 0], n % 3 ? FIR : FIR_DARK)
    if (n % 5 === 0) spark(builder, f, 0.013, [s + Math.cos(n * 2.39996) * (0.41 * (1 - up) + 0.02), y + 0.06 + up * h, Math.sin(n * 2.39996) * (0.41 * (1 - up) + 0.02)])
  }
}

addKinds({
  column: {
    draw(builder, f, { w = 0.7, h, floor }) {
      covered(builder, COVER.stucco, () => box(builder, f, 0, w, 0, h, -w / 2, w / 2, STONE))
      covered(builder, COVER.brass, () => {
        for (const s of [-1, 1]) for (const d of [-1, 1]) box(builder, f, (s * w) / 2, 0.05, 0, h, (d * w) / 2 - 0.025, (d * w) / 2 + 0.025, BRASS)
        box(builder, f, 0, w + 0.08, h - 0.75, h - 0.28, -w / 2 - 0.04, w / 2 + 0.04, BRASS)
        box(builder, f, 0, w + 0.06, 0, 0.14, -w / 2 - 0.03, w / 2 + 0.03, BRASS)
      })
      if (floor) lettering(builder, f, floor, { s: 0, y: h - 0.66, height: 0.29, weight: 0.17, d: w / 2 + 0.045, depth: 0.01, colour: DARK, sides: false })
    },
    collider: (f, { w = 0.7 }) => plot(f, w + 0.06, -w / 2 - 0.03, w / 2 + 0.03),
  },
  /** A bench of wood with a pot of plants at each end. */
  mallBench: {
    draw(builder, f, { w = 2 }) {
      for (let k = 0; k < 5; k++) box(builder, f, 0, w, 0.41, 0.45, -0.25 + k * 0.105, -0.17 + k * 0.105, OAK)
      for (const s of [-w / 2 + 0.2, w / 2 - 0.2]) box(builder, f, s, 0.06, 0, 0.41, -0.22, 0.22, DARK)
      for (const [k, s] of [-w / 2 - 0.4, w / 2 + 0.4].entries()) {
        box(builder, f, s, 0.62, 0, 0.55, -0.31, 0.31, POT, rgb('#3a2c20'))
        if (k) smallFir(builder, f, s, 0.5)
        else for (const [n, x] of [-0.17, 0.17].entries()) for (const [m, d] of [-0.15, 0.15].entries()) poinsettia(builder, f, s + x, 0.52, d, n + m)
      }
    },
    collider: (f, { w = 2 }) => plot(f, w + 1.45, -0.31, 0.31),
  },
  /** A dark mat behind the doors. */
  mat: { draw: (builder, f, { w, d }) => box(builder, f, 0, w, 0, 0.012, -d / 2, d / 2, rgb('#3a3836')) },
  wreath: {
    draw(builder, f, { y, r = 0.3 }) {
      for (let n = 0; n < 34; n++) {
        const t = (n / 34) * Math.PI * 2
        lump(builder, f, [0.075, 0.075], [Math.cos(t) * r, y + Math.sin(t) * r, 0.08 + (n % 3) * 0.02], n % 2 ? FIR : FIR_DARK)
        if (n % 4 === 0) lump(builder, f, [0.04, 0.04], [Math.cos(t) * r, y + Math.sin(t) * r, 0.17], n % 8 ? RED : GOLD)
        if (n % 4 === 2) spark(builder, f, 0.014, [Math.cos(t) * r, y + Math.sin(t) * r, 0.18])
      }
      for (const side of [-1, 1]) lump(builder, f, [0.09, 0.05], [side * 0.08, y - r, 0.18], RED)
    },
  },
  /** A lit poster in a frame on a wall: a fir tree below snow. */
  poster: {
    draw(builder, f, { text, w = 1.3, colour = '#8e1f24' }) {
      box(builder, f, 0, w + 0.1, 0.65, 2.65, 0, 0.05, DARK)
      covered(builder, COVER.screen, () => {
        box(builder, f, 0, w, 0.7, 2.6, 0.05, 0.055, rgb(colour).map((v) => v * 1.3))
        for (let k = 0; k < 4; k++) {
          const half = w * (0.34 - k * 0.065)
          const at = (s, y) => f.at(s, 1.12 + k * 0.25 + y, 0.057 + k * 0.001)
          builder.poly([at(-half, 0), at(half, 0), at(0, 0.42)], [f.n[0], 0, f.n[1]], WHITE)
        }
        box(builder, f, 0, w * 0.07, 1.0, 1.12, 0.055, 0.057, WHITE)
        for (let n = 0; n < 30; n++) box(builder, f, spread(n) * w * 0.46, 0.022, 0.78 + ((n * 0.37) % 1.7), 0.802 + ((n * 0.37) % 1.7), 0.055, 0.062, GOLD)
      })
      lettering(builder, f, text, { s: 0, y: 0.82, height: 0.1, width: w * 0.8, d: 0.06, depth: 0.004, colour: [1.15, 1.05, 0.8], sides: false })
    },
  },
  /** A stand with a lit picture on both sides. */
  totem: {
    draw(builder, f, { text = '', colour = '#8e1f24' }) {
      box(builder, f, 0, 0.95, 0, 2.05, -0.09, 0.09, DARK)
      covered(builder, COVER.screen, () => {
        box(builder, f, 0, 0.83, 0.22, 1.95, -0.095, 0.095, rgb(colour).map((v) => v * 1.4))
        for (let n = 0; n < 16; n++) for (const d of [-0.099, 0.099]) box(builder, f, spread(n) * 0.36, 0.022, 0.35 + ((n * 0.37) % 1.5), 0.372 + ((n * 0.37) % 1.5), d - 0.001, d + 0.001, WHITE)
      })
      if (text) lettering(builder, f, text, { s: 0, y: 1.05, height: 0.15, width: Math.min(0.7, widthOf(text) * 0.15), d: 0.102, depth: 0.004, colour: [1.9, 1.7, 1.3], sides: false })
    },
    collider: (f) => plot(f, 0.95, -0.09, 0.09),
  },
  /** Closed steel doors in a wall, with a lit word above them. */
  closedDoor: {
    draw(builder, f, { w = 1.9, text }) {
      box(builder, f, 0, w + 0.14, 0, 2.22, 0, 0.03, DARK)
      for (const side of [-1, 1]) {
        box(builder, f, (side * w) / 4, w / 2 - 0.02, 0.02, 2.15, 0.03, 0.05, STEEL)
        box(builder, f, side * 0.12, 0.14, 1, 1.03, 0.05, 0.1, DARK)
      }
      box(builder, f, 0, Math.max(w, 1.4), 2.34, 2.7, 0, 0.08, DARK)
      lettering(builder, f, text, { s: 0, y: 2.44, height: 0.16, width: widthOf(text) * 0.16, weight: 0.17, d: 0.082, depth: 0.004, colour: [2, 2, 1.9], sides: false })
    },
  },
  /** A counter in the hall with its name in front. */
  desk: {
    draw(builder, f, { w = 2.4, text, gifts }) {
      box(builder, f, 0, w, 0, 1.0, -0.35, 0.3, OAK)
      covered(builder, COVER.stucco, () => box(builder, f, 0, w + 0.08, 1.0, 1.05, -0.38, 0.36, WHITE))
      covered(builder, COVER.brass, () => box(builder, f, 0, w, 0, 0.1, 0.3, 0.315, BRASS))
      lettering(builder, f, text, { s: 0, y: 0.52, height: 0.17, width: Math.min(w - 0.3, widthOf(text) * 0.17), weight: 0.16, d: 0.305, depth: 0.012, colour: [2, 1.8, 1.4], sides: false })
      if (gifts) for (let k = 0; k < 4; k++) gift(builder, f, -w / 2 + 0.35 + k * 0.5, -0.05, 0.27 + (k % 2) * 0.06, 1.05, k)
      else {
        box(builder, f, w * 0.25, 0.5, 1.2, 1.5, -0.1, -0.07, DARK)
        box(builder, f, w * 0.25, 0.05, 1.05, 1.2, -0.1, -0.07, DARK)
      }
    },
    collider: (f, { w = 2.4 }) => plot(f, w, -0.38, 0.36),
  },
  /** A cash machine or another machine in a wall. */
  machine: {
    draw(builder, f, { text, colour = '#3a7d3a' }) {
      box(builder, f, 0, 0.95, 0, 2.05, 0, 0.42, rgb(colour))
      box(builder, f, 0, 0.7, 0.85, 1.5, 0.42, 0.425, DARK)
      covered(builder, COVER.screen, () => box(builder, f, -0.08, 0.36, 1.13, 1.42, 0.425, 0.43, [0.25, 0.6, 0.9]))
      box(builder, f, -0.08, 0.34, 0.95, 1.05, 0.425, 0.44, STEEL)
      lettering(builder, f, text, { s: 0, y: 1.68, height: 0.2, width: Math.min(0.75, widthOf(text) * 0.2), weight: 0.17, d: 0.425, depth: 0.01, colour: [2.2, 2.2, 2.2], sides: false })
    },
    collider: (f) => plot(f, 0.95, 0, 0.42),
  },
  /** The shaft of a lift from the floor to the height `h`, with its doors on each floor. */
  lift: {
    draw(builder, f, { w = 2.1, h, floors }) {
      covered(builder, COVER.stucco, () => box(builder, f, 0, w, 0, h, -w / 2, w / 2, STONE))
      covered(builder, COVER.brass, () => {
        for (const s of [-1, 1]) for (const d of [-1, 1]) box(builder, f, (s * w) / 2, 0.08, 0, h, (d * w) / 2 - 0.04, (d * w) / 2 + 0.04, BRASS)
        for (const y of floors) box(builder, f, 0, 1.3, y, y + 2.3, w / 2, w / 2 + 0.03, BRASS)
      })
      for (const y of floors) {
        for (const s of [-0.275, 0.275]) box(builder, f, s, 0.535, y + 0.02, y + 2.15, w / 2 + 0.03, w / 2 + 0.036, STEEL)
        box(builder, f, 0.85, 0.09, y + 1.05, y + 1.3, w / 2, w / 2 + 0.03, STEEL)
        lump(builder, f, [0.018, 0.018], [0.85, y + 1.18, w / 2 + 0.035], [3.5, 1.6, 0.5])
      }
    },
    collider: (f, { w = 2.1 }) => plot(f, w, -w / 2, w / 2),
  },
  /** The tall tree in the opening between the floors, with presents around it. */
  hallTree: {
    draw(builder, f, { h = 6.4, r = 1.55 }) {
      covered(builder, COVER.plain, () => disc(builder, f, r + 0.75, 0, 0.03, CARPET))
      disc(builder, f, 0.42, 0.03, 0.55, RED)
      disc(builder, f, 0.1, 0.5, 1.2, rgb('#4a3222'))
      disc(builder, f, r * 0.34, 0.9, h * 0.5, FIR_DARK)
      const count = 900
      for (let n = 0; n < count; n++) {
        const up = (n / count) ** 1.25
        const reach = r * (1 - up) * (0.86 + 0.2 * Math.abs(spread(n))) + 0.05
        const branch = new THREE.ConeGeometry(0.105 * (1 - up * 0.45), 0.55 * (1 - up * 0.5), 5, 1, true).scale(1, 1, 0.55).rotateX(1.85 + 0.3 * spread(n + 9)).translate(0, 0, reach - 0.22).rotateY(n * 2.39996)
        put(builder, f, branch, [0, 0.75 + up * (h - 0.95), 0], n % 3 ? FIR : FIR_DARK)
      }
      const around = (n, up, out) => [Math.cos(n * 2.39996) * (r * (1 - up) + out), 0.68 + up * (h - 0.95), Math.sin(n * 2.39996) * (r * (1 - up) + out)]
      for (let n = 0; n < 230; n++) spark(builder, f, 0.019, around(n + 0.5, (n / 230) ** 1.2, 0.09))
      for (let n = 0; n < 84; n++) put(builder, f, new THREE.SphereGeometry(0.062 + (n % 3) * 0.016, 10, 7), around(n * 1.7, (n / 84) ** 1.2, 0.06), [RED, GOLD, WHITE][Math.floor(Math.abs(spread(n)) * 2.99)])
      for (let k = 0; k < 5; k++) put(builder, f, new THREE.ConeGeometry(0.075, 0.3, 4, 1, true).translate(0, 0.15, 0).rotateZ((k * Math.PI * 2) / 5), [0, h - 0.05, 0], [3.2, 2.2, 0.9])
      for (let k = 0; k < 15; k++) gift(builder, f, Math.cos(k * 0.42 + 0.2) * (r + 0.1 + (k % 2) * 0.33), Math.sin(k * 0.42 + 0.2) * (r + 0.1 + (k % 2) * 0.33), 0.3 + (k % 4) * 0.07, 0.03, k)
    },
    collider: (f, { r = 1.55 }) => post(f, r + 0.35),
  },
  /** An arch of fir branches and lamps, to stand below for a photo. */
  arch: {
    draw(builder, f, { r = 1.15, foot = 1.35 }) {
      for (let n = 0; n <= 360; n++) {
        const t = n / 360
        const long = Math.PI * r + 2 * foot
        const at = t * long
        const [s, y] = at < foot ? [-r, at] : at > long - foot ? [r, long - at] : [-Math.cos((at - foot) / r) * r, foot + Math.sin((at - foot) / r) * r]
        tuft(builder, f, [s, y + 0.05, (n % 3) * 0.05 - 0.05], n, 1.5)
        if (n % 6 === 0) spark(builder, f, 0.016, [s, y + 0.05, n % 4 ? 0.17 : -0.17])
        if (n % 36 === 16) lump(builder, f, [0.075, 0.075], [s, y + 0.05, 0.12], n % 72 === 16 ? RED : GOLD)
      }
    },
  },
  /** An armchair for photos. */
  armchair: {
    draw(builder, f) {
      box(builder, f, 0, 0.8, 0.12, 0.46, -0.35, 0.38, RED)
      box(builder, f, 0, 0.8, 0.46, 1.25, -0.4, -0.22, RED)
      for (const s of [-0.42, 0.42]) box(builder, f, s, 0.14, 0.08, 0.68, -0.36, 0.38, RED)
      covered(builder, COVER.brass, () => {
        box(builder, f, 0, 0.98, 1.25, 1.3, -0.41, -0.21, BRASS)
        for (const s of [-0.4, 0.4]) box(builder, f, s, 0.07, 0, 0.12, -0.32, 0.34, BRASS)
      })
    },
    collider: (f) => plot(f, 1, -0.4, 0.38),
  },
  /** Stars, balls and lamps on threads. `w` by `d` metres, from `y` down to `low`. */
  hanging: {
    draw(builder, f, { w, d, y, low, count = 40 }) {
      for (let n = 0; n < count; n++) {
        const [s, e] = [(((n * 0.618) % 1) - 0.5) * w, (((n * 0.4142) % 1) - 0.5) * d]
        const h = low + (y - low) * 0.8 * Math.abs(spread(n + 3))
        box(builder, f, s, 0.006, h, y, e - 0.003, e + 0.003, STEEL)
        if (n % 3) lump(builder, f, [0.1 + (n % 4) * 0.02, 0.1 + (n % 4) * 0.02], [s, h, e], [GOLD, RED, WHITE][n % 3 ? (n >> 1) % 3 : 0])
        else for (let k = 0; k < 6; k++) put(builder, f, new THREE.ConeGeometry(0.045, 0.24, 4, 1, true).translate(0, 0.12, 0).rotateZ((k * Math.PI) / 3).rotateY(n), [s, h, e], [2.9, 2.3, 1.4])
      }
    },
  },
  /** A line of lamps and fir branches across a passage below the ceiling. */
  crossing: {
    draw(builder, f, { w, y, sag = 0.4 }) {
      const count = Math.round(w / 0.06)
      for (let n = 0; n <= count; n++) {
        const t = n / count
        const h = y - sag * Math.sin(((t * 3) % 1) * Math.PI)
        tuft(builder, f, [(t - 0.5) * w, h, 0], n)
        if (n % 4 === 1) for (const d of [-0.075, 0.075]) spark(builder, f, 0.014, [(t - 0.5) * w, h - 0.03, d])
      }
      for (const t of [-1 / 6, 1 / 6]) {
        for (let k = 0; k < 8; k++) put(builder, f, new THREE.ConeGeometry(0.05, k % 2 ? 0.2 : 0.34, 4, 1, true).translate(0, k % 2 ? 0.1 : 0.17, 0).rotateZ((k * Math.PI) / 4), [t * w, y - 0.42, 0], [3, 2.4, 1.5])
        box(builder, f, t * w, 0.008, y - 0.42, y, -0.004, 0.004, GOLD)
      }
    },
  },
})
