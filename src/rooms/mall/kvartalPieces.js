import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { lettering, widthOf } from '../../landmarks/parts/lettering.js'
import { addKinds } from '../furniture.js'
import { box, disc, leg, lump, plot, post, put } from '../shapes.js'
import { heightAt } from './escalator.js'
import { bar } from './frames.js'
import { spark } from './pieces.js'
import { COVER } from './surfaces.js'

const [CONCRETE, BLACK, GOLD, WOOD, STEEL, LEAF, LEAF_DARK, BARK, POT, WHITE, RED, CREAM] = ['#a59d92', '#1b1c1d', '#a58a4c', '#5a3320', '#a9a9a6', '#5d7040', '#3f5230', '#5a4433', '#3a2620', '#ecebe8', '#8e1f24', '#e6dcc4'].map(rgb)
const [YELLOW, SOCK_RED, OAK, FLOWER] = ['#e2c22a', '#a8202a', '#c79a62', '#b06a5a'].map(rgb)
const SOCKS = ['#2f5fa8', '#c23a4a', '#e2a92f', '#3f7f52', '#6a3f8a', '#e6e2d8', '#20232a', '#d9709a'].map(rgb)
/** The escalator that Sokisahtel stands below, as in ../kvartal.js. */
const RISE = { run: 12.76, rise: 4.8 }
const GLOBE = [1.45, 1.38, 1.25]
const TEXT = [2, 1.95, 1.8]

/** Things that look the same at each visit. */
const spread = (n) => Math.abs((Math.sin(n * 78.233) * 43758.5453) % 1)
const globe = (builder, f, r, at) => put(builder, f, new THREE.SphereGeometry(r, 14, 10), at, GLOBE)

function leaves(builder, f, count, at, size, seed = 0) {
  for (let n = 0; n < count; n++) {
    const leaf = new THREE.ConeGeometry(size * 0.4, size * 2, 3, 1, true).scale(1, 1, 0.3).rotateX(spread(n + seed) * 3).rotateY(n * 2.4)
    put(builder, f, leaf, at(n), n % 3 ? LEAF : LEAF_DARK)
  }
}

/** Clocks and wrist watches on one counter of a stand, `e` metres from its middle. All show ten past ten. */
function watches(builder, f, w, e) {
  const face = (s, y, r, d, rim) => {
    const round = (size, deep, at, colour) => put(builder, f, new THREE.CylinderGeometry(size, size, deep, 20).rotateX(Math.PI / 2), [s, y, d + at], colour)
    round(r, r * 0.4, 0, rim)
    round(r * 0.86, 0.004, r * 0.2 + 0.002, WHITE)
    for (const [turn, long] of [[-0.95, 0.5], [1.05, 0.72]]) {
      const hand = new THREE.BoxGeometry(r * 0.09, r * long, 0.003).translate(0, (r * long) / 2, 0).rotateZ(-turn)
      put(builder, f, hand, [s, y, d + r * 0.2 + 0.006], BLACK)
    }
  }
  const count = Math.floor((w - 0.3) / 0.13)
  for (let n = 0; n < count; n++) {
    const s = ((n + 0.5) / count - 0.5) * (w - 0.3)
    if (n % 5 === 2) {
      box(builder, f, s, 0.1, 1.07, 1.1, e - 0.06, e + 0.03, WOOD)
      face(s, 1.2, 0.1, e - 0.02, n % 2 ? GOLD : STEEL)
      continue
    }
    // A watch hangs around a small cushion.
    box(builder, f, s, 0.055, 1.07, 1.2, e - 0.03, e + 0.03, CREAM)
    box(builder, f, s, 0.022, 1.07, 1.205, e - 0.034, e + 0.034, [BLACK, WOOD, STEEL][n % 3])
    face(s, 1.14, 0.026, e + 0.036, n % 2 ? GOLD : STEEL)
  }
}

/** A pair of socks on a hook, with stripes and a black card above them. */
function sock(builder, f, s, y, d, n) {
  const [a, b] = [0, 5].map((k) => SOCKS[Math.floor(spread(n + k) * SOCKS.length)])
  const part = (y0, y1, colour) => builder.box(f, s - 0.05, s + 0.05, y + y0, y + y1, d - 0.02, d + 0.02, colour, { bottom: false })
  for (const [k, colour] of [a, b, a].entries()) part(k * 0.08, (k + 1) * 0.08, colour)
  part(0.24, 0.31, BLACK)
}

addKinds({
  /** A grooved column of raw concrete with four white globes at each height in `globes`. */
  lampColumn: {
    draw(builder, f, { h, w = 0.62, globes }) {
      builder.surface = COVER.fluted
      box(builder, f, 0, w, 0, h, -w / 2, w / 2, CONCRETE)
      builder.surface = COVER.plain
      box(builder, f, 0, w + 0.05, 0, 0.12, -w / 2 - 0.025, w / 2 + 0.025, GOLD)
      const arm = w / 2 + 0.42
      for (const y of globes) for (const [s, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const across = s ? 0.035 : 0.07
        box(builder, f, s * (w / 2 + 0.02), s ? 0.04 : 0.09, y - 0.28, y + 0.1, d * (w / 2 + 0.02) - (d ? 0.02 : 0.045), d * (w / 2 + 0.02) + (d ? 0.02 : 0.045), BLACK)
        leg(builder, f, [s * w * 0.5, y - 0.1, d * w * 0.5], [s * arm, y - 0.1, d * arm], across, BLACK)
        disc(builder, f, 0.07, y - 0.14, y + 0.03, BLACK, s * arm, d * arm)
        globe(builder, f, 0.19, [s * arm, y + 0.2, d * arm])
      }
    },
    collider: (f, { w = 0.62 }) => plot(f, w + 0.06, -w / 2 - 0.03, w / 2 + 0.03),
  },
  lampPost: {
    draw(builder, f, { h = 2.7 }) {
      disc(builder, f, 0.16, 0, 0.12, BLACK)
      disc(builder, f, 0.09, 0.12, 0.5, BLACK)
      disc(builder, f, 0.04, 0.5, h - 0.2, BLACK)
      disc(builder, f, 0.09, h - 0.26, h - 0.18, BLACK)
      globe(builder, f, 0.2, [0, h, 0])
    },
    collider: (f) => post(f, 0.18),
  },
  /** Two rows of dark wooden slats with a low board between them, so that people sit back to back. */
  slatBench: {
    draw(builder, f, { w }) {
      for (const side of [-1, 1]) {
        const shift = side * 0.18
        for (let k = 0; k < 5; k++) box(builder, f, shift, w - 0.36, 0.36, 0.45, side * (0.09 + k * 0.085) - 0.028, side * (0.09 + k * 0.085) + 0.028, WOOD)
        for (const s of [-w / 2 + 0.4, w / 2 - 0.4]) {
          box(builder, f, shift + s, 0.07, 0, 0.03, side * 0.25 - 0.2, side * 0.25 + 0.2, STEEL)
          for (const d of [0.07, 0.43]) box(builder, f, shift + s, 0.07, 0.03, 0.36, side * d - 0.01, side * d + 0.01, STEEL)
        }
      }
      box(builder, f, 0, w * 0.55, 0.6, 0.74, -0.035, 0.035, WOOD)
      for (const s of [-w * 0.2, w * 0.2]) box(builder, f, s, 0.05, 0.45, 0.6, -0.02, 0.02, STEEL)
    },
    collider: (f, { w }) => plot(f, w, -0.46, 0.46),
  },
  oliveTree: {
    draw(builder, f, { h = 2.6 }) {
      put(builder, f, new THREE.CylinderGeometry(0.3, 0.24, 0.55, 18), [0, 0.275, 0], POT)
      leg(builder, f, [0, 0.5, 0], [0.04, h * 0.55, 0.02], 0.07, BARK)
      for (let k = 0; k < 6; k++) leg(builder, f, [0.04, h * 0.5, 0.02], [Math.cos(k * 1.05) * 0.4, h * (0.68 + 0.05 * (k % 3)), Math.sin(k * 1.05) * 0.4], 0.025, BARK)
      const at = (n, out) => {
        const [up, turn] = [1 - (2 * (n + 0.5)) / 420, n * 2.39996]
        const r = out * Math.sqrt(1 - up * up)
        return [Math.cos(turn) * r, h * 0.75 + up * 0.62, Math.sin(turn) * r]
      }
      leaves(builder, f, 420, (n) => at(n, 0.36 + 0.3 * spread(n)), 0.085)
      for (let n = 0; n < 420; n += 12) spark(builder, f, 0.013, at(n, 0.68))
    },
    collider: (f) => post(f, 0.32),
  },
  bin: {
    draw(builder, f) {
      disc(builder, f, 0.22, 0, 0.85, POT)
      disc(builder, f, 0.17, 0.85, 0.86, BLACK)
    },
    collider: (f) => post(f, 0.24),
  },
  /** A golden box high across the hall, with ivy that hangs down from it. */
  planter: {
    draw(builder, f, { w, y }) {
      box(builder, f, 0, w, y, y + 0.75, -0.24, 0.24, GOLD)
      box(builder, f, 0, w - 0.1, y + 0.75, y + 0.76, -0.2, 0.2, POT)
      const count = Math.round(w * 95)
      leaves(builder, f, count, (n) => {
        const s = (((n * 0.618034) % 1) - 0.5) * w
        const long = 0.15 + 0.75 * spread(Math.round(s * 3.2))
        const down = spread(n + 5) * long
        return n % 4 === 0 ? [s, y + 0.8 + spread(n) * 0.12, (spread(n + 2) - 0.5) * 0.4] : [s, y + 0.8 - down, (n % 2 ? 1 : -1) * (0.27 + 0.04 * spread(n))]
      }, 0.05)
      for (let n = 0; n < w * 5; n++) spark(builder, f, 0.013, [(n / (w * 5) - 0.5) * w, y + 0.7 - 0.4 * spread(n), n % 2 ? 0.32 : -0.32])
    },
  },
  /** The black stairs behind the glass to Aleksandri street. They are closed. */
  blackStairs: {
    draw(builder, f, { up = 4.8 }) {
      const steps = 14
      for (const [s, from] of [[-0.72, 0], [0.72, 1]]) for (let k = 0; k < steps; k++) {
        const t = (k + from * steps) / (steps * 2)
        const d = (from ? -1 : 1) * ((k + 0.5) / steps - 0.5) * 4.4
        box(builder, f, s, 1.25, up * t + 0.12, up * t + 0.17, d - 0.16, d + 0.16, BLACK)
      }
      box(builder, f, 0, 2.7, up / 2 - 0.02, up / 2 + 0.1, 2.2, 2.95, BLACK)
      for (const [s, y0, d0, y1, d1] of [[-1.37, 0, -2.2, up / 2, 2.2], [-0.07, 0, -2.2, up / 2, 2.2], [0.07, up / 2, 2.2, up, -2.2], [1.37, up / 2, 2.2, up, -2.2]]) {
        leg(builder, f, [s, y0 + 0.08, d0], [s, y1 + 0.08, d1], 0.08, BLACK)
        leg(builder, f, [s, y0 + 1.1, d0], [s, y1 + 1.1, d1], 0.022, GOLD)
      }
      // A rope closes the lower end.
      for (const s of [-1.3, 0]) disc(builder, f, 0.025, 0, 0.95, GOLD, s, -2.5)
      leg(builder, f, [-1.3, 0.85, -2.5], [0, 0.85, -2.5], 0.02, BLACK)
    },
    collider: (f) => plot(f, 2.9, -2.55, 2.95),
  },
  /** The frame of an inner glass wall between two doors that stand open. */
  glassScreen: {
    draw(builder, f, { w, h = 4.2 }) {
      for (const s of [-w / 2 + 0.04, w / 2 - 0.04]) box(builder, f, s, 0.08, 0, h, -0.05, 0.05, BLACK)
      for (const y of [0, 2.42]) box(builder, f, 0, w, y, y + 0.08, -0.05, 0.05, BLACK)
    },
    collider: (f, { w }) => plot(f, w, -0.05, 0.05),
  },
  /** Tables of a restaurant with red chairs, behind low screens with golden feet. */
  terrace: {
    draw(builder, f, { w = 4.7, d = 2.2 }) {
      for (const e of [-d / 2, d / 2]) {
        box(builder, f, 0, w, 0.12, 0.95, e - 0.012, e + 0.012, WHITE)
        for (const s of [-w / 2 + 0.3, 0, w / 2 - 0.3]) box(builder, f, s, 0.3, 0, 0.14, e - 0.13, e + 0.13, GOLD)
      }
      for (const s of [-0.9, 1.1]) {
        disc(builder, f, 0.05, 0, 0.72, STEEL, s)
        disc(builder, f, 0.36, 0.72, 0.75, WHITE, s)
        put(builder, f, new THREE.CylinderGeometry(0.06, 0.045, 0.09, 10), [s, 0.795, 0], rgb('#a8583a'))
        leaves(builder, f, 26, (n) => [s + (spread(n) - 0.5) * 0.18, 0.88 + spread(n + 9) * 0.08, (spread(n + 4) - 0.5) * 0.18], 0.035)
        for (const side of [-1, 1]) {
          const c = s + side * 0.75
          box(builder, f, c, 0.5, 0.3, 0.46, -0.27, 0.27, RED)
          box(builder, f, c + side * 0.25, 0.1, 0.3, 0.86, -0.3, 0.3, RED)
          for (const [p, q] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) box(builder, f, c + p, 0.04, 0, 0.3, q - 0.02, q + 0.02, WOOD)
        }
      }
    },
    collider: (f, { w = 4.7, d = 2.2 }) => plot(f, w, -d / 2 - 0.13, d / 2 + 0.13),
  },
  /** A stand with counters on all sides and its name on a board above the front and the back. With `goods: 'watches'` it has clocks and wrist watches in the place of cups. */
  kiosk: {
    draw(builder, f, { w, d, text, colour, goods }) {
      const [body, t] = [rgb(colour), 0.45]
      for (const e of [-d / 2 + t / 2, d / 2 - t / 2]) {
        box(builder, f, 0, w, 0.08, 1.02, e - t / 2, e + t / 2, WHITE)
        box(builder, f, 0, w + 0.06, 1.02, 1.07, e - t / 2 - 0.03, e + t / 2 + 0.03, WOOD)
      }
      if (d > 2) for (const s of [-w / 2 + t / 2, w / 2 - t / 2]) box(builder, f, s, t, 0.08, 1.05, -d / 2 + t, d / 2 - t, WHITE)
      for (const s of [-w / 2 + 0.06, w / 2 - 0.06]) for (const e of [-d / 2 + 0.06, d / 2 - 0.06]) box(builder, f, s, 0.06, 1.05, 2.35, e - 0.03, e + 0.03, BLACK)
      box(builder, f, 0, w, 2.35, 2.75, -d / 2, d / 2, body)
      box(builder, f, 0, w - 0.4, 2.33, 2.345, -d / 2 + 0.25, d / 2 - 0.25, [1.5, 1.42, 1.25])
      const size = 0.22
      const back = { ...f, r: f.r.map((v) => -v), n: f.n.map((v) => -v), at: (s, y, e = 0) => f.at(-s, y, -e) }
      for (const g of [f, back]) lettering(builder, g, text, { s: 0, y: 2.44, height: size, width: Math.min(w - 0.4, widthOf(text) * size), weight: 0.17, d: d / 2 + 0.004, depth: 0.012, colour: TEXT, sides: false })
      if (goods === 'watches') {
        for (const g of [f, back]) watches(builder, g, w, d / 2 - 0.16)
        return
      }
      // Glasses, cups and boxes on the counters.
      for (let n = 0; n < w * 4; n++) {
        const [s, e] = [((n + 0.5) / (w * 4) - 0.5) * (w - 0.3), (n % 2 ? 1 : -1) * (d / 2 - 0.16)]
        const tall = 0.1 + 0.16 * spread(n)
        if (n % 5) put(builder, f, new THREE.CylinderGeometry(0.04, 0.035, tall, 8), [s, 1.07 + tall / 2, e], [CREAM, body, WHITE, rgb('#b5652f')][n % 4])
        else box(builder, f, s, 0.2, 1.07, 1.35, e - 0.1, e + 0.1, n % 10 ? STEEL : BLACK)
      }
    },
    collider: (f, { w, d }) => plot(f, w + 0.06, -d / 2 - 0.03, d / 2 + 0.03),
  },
  /** Lockers for parcels. */
  lockers: {
    draw(builder, f, { w, text, colour = '#e8a21c', ink = '#1b1c1d' }) {
      box(builder, f, 0, w, 0, 2.1, 0, 0.55, rgb(colour))
      const count = Math.round(w / 0.5)
      for (let k = 0; k <= count; k++) box(builder, f, -w / 2 + (w * k) / count, 0.015, 0.05, 1.8, 0.55, 0.556, BLACK)
      for (let k = 0; k < 8; k++) box(builder, f, 0, w, 0.05 + k * 0.25, 0.065 + k * 0.25, 0.55, 0.556, BLACK)
      box(builder, f, 0, 0.5, 0.85, 1.65, 0.55, 0.57, BLACK)
      lettering(builder, f, text, { s: -w * 0.28, y: 1.87, height: 0.17, width: widthOf(text) * 0.17, weight: 0.18, d: 0.552, depth: 0.004, colour: rgb(ink), sides: false })
    },
    collider: (f, { w }) => plot(f, w, 0, 0.55),
  },
  /** The doors of three lifts beside each other in a wall. */
  liftDoors: {
    draw(builder, f, { w, count = 3 }) {
      for (let k = 0; k < count; k++) {
        const s = ((k + 0.5) / count - 0.5) * w
        box(builder, f, s, 1.3, 0, 2.3, 0, 0.02, BLACK)
        for (const side of [-0.27, 0.27]) box(builder, f, s + side, 0.53, 0.02, 2.2, 0.02, 0.03, STEEL)
        box(builder, f, s + 0.85, 0.09, 1.05, 1.3, 0, 0.02, STEEL)
        lump(builder, f, [0.018, 0.018], [s + 0.85, 1.18, 0.025], [3.5, 1.6, 0.5])
      }
      box(builder, f, 0, 0.62, 2.55, 2.95, 0, 0.03, BLACK)
      lettering(builder, f, 'LIFT', { s: 0, y: 2.67, height: 0.16, width: widthOf('LIFT') * 0.16, d: 0.032, depth: 0.004, colour: TEXT, sides: false })
    },
  },
  /** A small merry-go-round for children, which stands still. */
  carousel: {
    draw(builder, f, { r = 1.75, h = 3.1 }) {
      const parts = 16
      disc(builder, f, r, 0, 0.22, RED)
      disc(builder, f, r - 0.06, 0.22, 0.24, WOOD)
      disc(builder, f, 0.3, 0.24, h - 0.5, CREAM)
      for (let k = 0; k < parts; k++) {
        const [a, b] = [k, k + 1].map((i) => (i * Math.PI * 2) / parts)
        const at = (t, out, y) => f.at(Math.cos(t) * out, y, Math.sin(t) * out)
        const colour = k % 2 ? CREAM : RED
        const n = [Math.cos((a + b) / 2), Math.sin((a + b) / 2)]
        const way = [f.r[0] * n[0] + f.n[0] * n[1], f.r[1] * n[0] + f.n[1] * n[1]]
        builder.poly([at(a, r, h - 0.55), at(b, r, h - 0.55), at(b, 0.05, h), at(a, 0.05, h)], [way[0] * 0.3, 0.95, way[1] * 0.3], colour)
        builder.poly([at(a, r, h - 0.55), at(b, r, h - 0.55), at(b, 0.05, h - 0.3), at(a, 0.05, h - 0.3)], [0, -1, 0], CREAM)
        builder.poly([at(a, r, h - 0.8), at(b, r, h - 0.8), at(b, r, h - 0.55), at(a, r, h - 0.55)], [way[0], 0, way[1]], k % 2 ? RED : GOLD)
        for (const e of [0, 0.5]) spark(builder, f, 0.028, [Math.cos(a + (b - a) * e) * (r + 0.02), h - 0.68, Math.sin(a + (b - a) * e) * (r + 0.02)])
      }
      for (let k = 0; k < 6; k++) {
        const t = (k * Math.PI) / 3
        const [s, d, y] = [Math.cos(t) * (r - 0.5), Math.sin(t) * (r - 0.5), 0.85 + (k % 2) * 0.22]
        disc(builder, f, 0.018, 0.24, h - 0.5, GOLD, s, d)
        const [ws, wd] = [-Math.sin(t), Math.cos(t)]
        const part = (size, along, up, colour) => put(builder, f, new THREE.SphereGeometry(1, 9, 6).scale(...size).rotateY(-t), [s + ws * along, y + up, d + wd * along], colour)
        const coat = [WHITE, rgb('#7a4a2c'), rgb('#3a3432')][k % 3]
        part([0.11, 0.13, 0.32], 0, 0, coat)
        part([0.06, 0.2, 0.08], 0.28, 0.17, coat)
        part([0.05, 0.07, 0.14], 0.38, 0.33, coat)
        part([0.115, 0.05, 0.12], 0, 0.11, RED)
        for (const e of [-0.2, 0.2]) for (const side of [-0.06, 0.06]) leg(builder, f, [s + ws * e + wd * side, y - 0.06, d + wd * e - ws * side], [s + ws * (e + 0.1) + wd * side, y - 0.42, d + wd * (e + 0.1) - ws * side], 0.028, coat)
      }
    },
    collider: (f, { r = 1.75 }) => post(f, r),
  },
  /** The mailbox for letters to Santa. */
  mailbox: {
    draw(builder, f, { text }) {
      box(builder, f, 0, 0.62, 0, 1.15, -0.25, 0.25, RED)
      put(builder, f, new THREE.CylinderGeometry(0.31, 0.31, 0.5, 18, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), [0, 1.15, 0], RED)
      box(builder, f, 0, 0.4, 1.08, 1.13, 0.25, 0.256, BLACK)
      box(builder, f, 0, 0.5, 0.72, 0.94, 0.25, 0.256, CREAM)
      lettering(builder, f, text, { s: 0, y: 0.79, height: 0.09, width: Math.min(0.44, widthOf(text) * 0.09), d: 0.257, depth: 0.003, colour: RED, sides: false })
      for (let n = 0; n <= 14; n++) lump(builder, f, [0.045, 0.035], [(n / 14 - 0.5) * 0.66, 1.17, 0.25], WHITE)
    },
    collider: (f) => plot(f, 0.66, -0.27, 0.27),
  },
  /** Strings of small white lamps that hang from a high ceiling, as the curtains of light do on the front of the house. */
  lightDrop: {
    draw(builder, f, { w, d, y, low }) {
      const strings = Math.round(w * d * 0.5)
      for (let k = 0; k < strings; k++) {
        const [s, e] = [(((k * 0.618034) % 1) - 0.5) * w, (((k * 0.414214) % 1) - 0.5) * d]
        const end = low + (y - low) * 0.45 * spread(k + 3)
        box(builder, f, s, 0.004, end, y, e - 0.002, e + 0.002, STEEL)
        for (let h = y - 0.3 * spread(k); h > end; h -= 0.42) spark(builder, f, 0.022, [s, h, e])
      }
    },
  },
  /**
   * The front of Sokisahtel in the space below the first escalator. The piece stands at the foot of the escalator and looks to its
   * side. White boards close the low part, and the shop has glass on the side and at the end.
   */
  sockShop: {
    draw(builder, f, { text }) {
      const below = (s) => heightAt(RISE, s) - 0.75
      const [low, open, end, deep] = [2.85, 6.5, 9.24, 3.33]
      const board = (points, n) => builder.poly(points, n, WHITE)
      board([[low, 0], [open, 0], [open, below(open)], [low, below(low)]].map(([s, y]) => f.at(s, y, 0)), [f.n[0], 0, f.n[1]])
      for (const s of [open, (open + end) / 2, end]) box(builder, f, s, 0.06, 0, below(s), -0.06, 0, BLACK)
      const side = { r: f.n, n: f.r, at: (s, y, d = 0) => f.at(d, y, s) }
      bar(builder, side, -0.06, 0, [[open, below(open)], [end, below(end)]], -0.12, 0, BLACK)
      box(builder, f, (open + end) / 2, end - open, 0, 0.08, -0.06, 0, BLACK)
      // The end with the door. The posts of the door have long steel handles.
      const front = { r: f.n.map((v) => -v), n: f.r, at: (s, y, d = 0) => f.at(end + d, y, -s) }
      const high = below(end)
      for (const s of [0.9, 1.05, 1.95, deep - 0.03]) box(builder, front, s, 0.05, 0, high, -0.05, 0, BLACK)
      for (const y of [0, 2.2, high - 0.08]) box(builder, front, deep / 2, deep, y, y + 0.08, -0.05, 0, BLACK)
      box(builder, front, 1.2, 0.03, 0.8, 1.6, 0.02, 0.05, STEEL)
      box(builder, front, deep / 2, 2.4, 2.36, 2.8, 0, 0.12, CREAM)
      lettering(builder, front, text, { s: deep / 2, y: 2.48, height: 0.2, width: 2, weight: 0.17, d: 0.122, depth: 0.004, colour: RED, sides: false })
      // The red counter behind the glass.
      box(builder, front, 2.55, 0.95, 0.1, 1.05, -0.75, -0.25, SOCK_RED)
      box(builder, front, 2.55, 1, 1.05, 1.09, -0.78, -0.22, SOCK_RED)
      box(builder, front, 2.55, 0.72, 0.62, 0.9, -0.25, -0.24, CREAM)
      lettering(builder, front, text, { s: 2.55, y: 0.72, height: 0.08, width: 0.62, weight: 0.16, d: -0.238, depth: 0.003, colour: SOCK_RED, sides: false })
    },
    // The sides of the escalator are obstacles up to here. People ride higher than this one reaches.
    collider: (f) => plot({ ...f, at: (s, y, d) => f.at(s + 8.88, y, d) }, 0.76, -3.33, 0.02),
  },
  /** Rows of packed socks on a wall. */
  sockWall: {
    draw(builder, f, { w, n: first }) {
      box(builder, f, 0, w, 0, 2.5, 0, 0.03, BLACK)
      box(builder, f, 0, w, 0, 0.45, 0.03, 0.4, WOOD)
      for (let row = 0; row < 5; row++) for (let k = 0; k * 0.15 < w - 0.15; k++) sock(builder, f, -w / 2 + 0.12 + k * 0.15, 0.55 + row * 0.38, 0.07, row * 31 + k + first * 7)
    },
  },
  /** What stands in front of Sokisahtel: a rack with socks on wheels, a yellow table, a floor lamp and a chair with flowers on it, and a rug. */
  sockCorner: {
    draw(builder, f) {
      box(builder, f, 1.05, 1.5, 0, 0.012, 0.75, 1.15, SOCK_RED)
      box(builder, f, 1.05, 1.3, 0.012, 0.016, 0.8, 1.1, CREAM)
      // The rack.
      for (const s of [-1.85, -1.05]) box(builder, f, s, 0.04, 0.1, 1.75, 0.38, 0.42, BLACK)
      for (const s of [-1.85, -1.05]) box(builder, f, s, 0.05, 0.05, 0.1, 0.1, 0.7, BLACK)
      for (const [row, y] of [0.5, 0.95, 1.4].entries()) {
        box(builder, f, -1.45, 0.84, y + 0.32, y + 0.34, 0.38, 0.42, BLACK)
        for (let k = 0; k < 6; k++) for (const d of [0.3, 0.5]) sock(builder, f, -1.78 + k * 0.13, y, d, row * 17 + k * 3 + d * 10)
      }
      // The table.
      disc(builder, f, 0.36, 0.66, 0.72, YELLOW, -0.45, 0.42)
      disc(builder, f, 0.3, 0.56, 0.66, YELLOW, -0.45, 0.42)
      disc(builder, f, 0.24, 0.18, 0.21, YELLOW, -0.45, 0.42)
      for (const [s, d] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) leg(builder, f, [-0.45 + s, 0, 0.42 + d], [-0.45 + s, 0.6, 0.42 + d], 0.03, YELLOW)
      for (const k of [0, 1, 2]) sock(builder, f, -0.6 + k * 0.15, 0.72, 0.36 + (k % 2) * 0.12, k * 5 + 2)
      // The lamp.
      for (const k of [0, 1, 2]) leg(builder, f, [0.25 + Math.cos(k * 2.1) * 0.24, 0, 0.38 + Math.sin(k * 2.1) * 0.24], [0.25, 1.25, 0.38], 0.02, OAK)
      put(builder, f, new THREE.CylinderGeometry(0.16, 0.26, 0.3, 16, 1, true), [0.25, 1.42, 0.38], GLOBE)
      // The chair.
      const flowers = (s, w, y0, y1, d0, d1) => {
        box(builder, f, s, w, y0, y1, d0, d1, BLACK)
        for (let k = 0; k < w * (y1 - y0) * 70; k++) lump(builder, f, [0.03, 0.025], [s + (spread(k + s) - 0.5) * (w - 0.08), y0 + 0.04 + spread(k * 3 + 1) * (y1 - y0 - 0.08), d1], k % 3 ? FLOWER : LEAF)
      }
      flowers(1.05, 0.74, 0.14, 0.46, 0.12, 0.78)
      flowers(1.05, 0.74, 0.46, 1.15, 0.06, 0.22)
      for (const s of [0.68, 1.42]) flowers(s, 0.14, 0.14, 0.66, 0.12, 0.76)
    },
    collider: (f) => plot({ ...f, at: (s, y, d) => f.at(s - 0.2, y, d) }, 3.4, 0, 0.82),
  },
  /** A lower ceiling that goes down with a passage. */
  slopedCeiling: {
    draw(builder, f, { w, run, y, rise }) {
      bar(builder, f, -w / 2, w / 2, [[0, y], [run, y + rise]], -0.12, 0, WHITE)
      for (let d = 1.6; d < run; d += 2.4) bar(builder, f, -0.5, 0.5, [d - 0.08, d + 0.08].map((e) => [e, y + (rise * e) / run]), -0.13, -0.12, GLOBE)
    },
  },
})
