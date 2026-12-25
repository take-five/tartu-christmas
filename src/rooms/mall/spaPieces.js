import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { lettering } from '../../landmarks/parts/lettering.js'
import { addKinds } from '../furniture.js'
import { box, disc, lathe, leaf, leg, lump, plot, post, put } from '../shapes.js'
import { spark } from './pieces.js'
import { COVER } from './surfaces.js'

/** The furniture of the lobby of V Spa, after photos of its other rooms. */
const [CREAM, PLUM, GOLD, GOLD_LIGHT, DARK, WOOD, LEAF, LEAF_DARK, STEM, WHITE, OLIVE, WICKER, FLOWER, EARTH] =
  ['#ddd2bd', '#5d2f45', '#8a763a', '#c2a550', '#1d1a1a', '#4a3226', '#3f6b35', '#2c5029', '#5d7a3c', '#ece9e2', '#8c9a4e', '#6d4d33', '#d9762b', '#2a211b'].map(rgb)
const BOOKS = ['#8c9a4e', '#5d2f45', '#c2a550', '#3f5d73', '#ddd2bd'].map(rgb)
const STONES = [[1.5, 0.62, 0.2], [1.25, 0.46, 0.13], [1.7, 0.8, 0.32], [1.05, 0.36, 0.1]]
const [GLOW, TEXT] = [[2.4, 1.5, 0.7], [2.2, 1.85, 1.2]]
const BUBBLE = [0.75, 0.62, 0.44]

/** Things that look the same at each visit. */
const spread = (n) => Math.abs((Math.sin(n * 78.233) * 43758.5453) % 1)
const onWall = (builder, f, shape, at, colour) => put(builder, f, shape.rotateX(Math.PI / 2), at, colour)

/** The V of the spa in a gold ring. */
function roundV(builder, f, s, y, r, d) {
  onWall(builder, f, new THREE.CylinderGeometry(r, r, 0.02, 32), [s, y, d], PLUM)
  put(builder, f, new THREE.TorusGeometry(r, r * 0.07, 6, 32), [s, y, d + 0.01], GOLD_LIGHT)
  for (const side of [-1, 1]) leg(builder, f, [s, y - r * 0.5, d + 0.02], [s + side * r * 0.4, y + r * 0.5, d + 0.02], r * 0.07, GOLD_LIGHT)
}

/** Rolled towels in a row. */
function towels(builder, f, s0, s1, y, d) {
  const count = Math.floor((s1 - s0) / 0.15)
  for (let k = 0; k < count; k++) onWall(builder, f, new THREE.CylinderGeometry(0.068, 0.068, 0.26, 10), [s0 + (k + 0.5) * ((s1 - s0) / count), y + 0.07, d], k % 4 === 3 ? OLIVE : WHITE)
}

addKinds({
  /** The wall behind the desk: gold plaster, the name in light, and shelves with towels on both sides. */
  spaBackdrop: {
    draw(builder, f, { w, h = 3.2 }) {
      builder.surface = COVER.stucco
      box(builder, f, 0, w, 0.1, h, 0, 0.05, GOLD)
      builder.surface = COVER.plain
      box(builder, f, 0, w, h, h + 0.03, 0, 0.12, DARK)
      box(builder, f, 0, w - 0.1, h - 0.03, h, 0.07, 0.1, GLOW)
      roundV(builder, f, 0, 2.62, 0.3, 0.06)
      lettering(builder, f, 'V SPA', { s: 0, y: 1.86, height: 0.3, width: 1.3, weight: 0.13, d: 0.05, depth: 0.03, colour: TEXT, sides: false })
      for (const side of [-1, 1]) {
        const s = side * (w / 2 - 0.5)
        for (const y of [1.05, 1.5, 1.95]) {
          box(builder, f, s, 0.84, y, y + 0.03, 0.05, 0.36, WOOD)
          box(builder, f, s, 0.8, y - 0.012, y, 0.07, 0.09, GLOW)
          towels(builder, f, s - 0.4, s + 0.4, y + 0.03, 0.2)
        }
      }
    },
  },
  /** Gold plaster on a wall with rings of gold, `w` metres wide. */
  spaRelief: {
    draw(builder, f, { w, h = 2.5 }) {
      builder.surface = COVER.stucco
      box(builder, f, 0, w, 0.35, 0.35 + h, 0, 0.04, GOLD)
      builder.surface = COVER.plain
      const count = Math.max(1, Math.round(w / 1.1))
      for (let k = 0; k < count; k++) roundV(builder, f, ((k + 0.5) / count - 0.5) * w, 1.75 + (k % 2 ? 0.35 : -0.1), 0.2 + 0.09 * (k % 2), 0.05)
    },
  },
  /** Blocks of salt with light behind them, in a dark frame. */
  saltWall: {
    draw(builder, f, { w, h = 1.7, y = 0.75 }) {
      box(builder, f, 0, w + 0.16, y - 0.08, y + h + 0.08, 0, 0.06, DARK)
      const [rows, wide] = [Math.round(h / 0.17), 0.31]
      for (let row = 0; row < rows; row++) {
        for (let s = -w / 2 - (row % 2) * wide * 0.5, k = 0; s < w / 2; s += wide, k++) {
          const [a, b] = [Math.max(-w / 2, s), Math.min(w / 2, s + wide)]
          if (b - a > 0.02) box(builder, f, (a + b) / 2, b - a - 0.012, y + (row / rows) * h, y + ((row + 1) / rows) * h - 0.012, 0.06, 0.085 + 0.03 * spread(row * 17 + k), STONES[Math.floor(spread(row * 7 + k * 3) * STONES.length)])
        }
      }
    },
  },
  /** A dark lamp on a wall with light above and below it. */
  wallGlow: {
    draw(builder, f) {
      box(builder, f, 0, 0.13, 1.75, 2.15, 0.02, 0.12, DARK)
      for (const y of [1.744, 2.15]) box(builder, f, 0, 0.1, y, y + 0.006, 0.03, 0.11, GLOW)
    },
  },
  spaChair: {
    draw(builder, f) {
      box(builder, f, 0, 0.6, 0.2, 0.36, -0.3, 0.36, CREAM)
      box(builder, f, 0, 0.56, 0.36, 0.43, -0.24, 0.35, CREAM)
      box(builder, f, 0, 0.8, 0.2, 0.86, -0.42, -0.27, CREAM)
      for (const side of [-1, 1]) {
        box(builder, f, side * 0.355, 0.11, 0.2, 0.62, -0.28, 0.34, CREAM)
        for (const d of [-0.36, 0.3]) leg(builder, f, [side * 0.34, 0, d], [side * 0.32, 0.2, d], 0.022, DARK)
      }
      lump(builder, f, [0.19, 0.15, 0.06], [0.1, 0.62, -0.21], PLUM)
    },
    collider: (f) => plot(f, 0.84, -0.42, 0.36),
  },
  /** A low round table with tea and a candle. */
  teaTable: {
    draw(builder, f) {
      disc(builder, f, 0.36, 0.4, 0.44, WOOD)
      disc(builder, f, 0.05, 0.02, 0.4, DARK)
      disc(builder, f, 0.22, 0, 0.02, DARK)
      for (const [s, d] of [[-0.18, 0.05], [0.17, -0.08]]) {
        lathe(builder, f, [[0.001, 0.004], [0.07, 0.01], [0.068, 0.014], [0.001, 0.014]], [s, 0.44, d], WHITE, 14)
        lathe(builder, f, [[0.02, 0.014], [0.04, 0.07], [0.036, 0.07], [0.001, 0.05]], [s, 0.44, d], WHITE, 12)
      }
      lump(builder, f, [0.075, 0.065], [0, 0.505, 0.18], OLIVE)
      disc(builder, f, 0.035, 0.44, 0.49, PLUM)
      spark(builder, f, 0.016, [0, 0.51, 0])
    },
    collider: (f) => post(f, 0.36),
  },
  /** A round seat of wicker on a rope from the ceiling, which is `top` metres above the floor. */
  wickerSeat: {
    draw(builder, f, { top }) {
      const [r, y] = [0.52, 0.95]
      // The open side of the ball looks to the front.
      const at = (turn, up) => [Math.sin(turn) * Math.cos(up) * r, y + Math.sin(up) * r * 1.15, -Math.cos(turn) * Math.cos(up) * r]
      const cane = (points) => put(builder, f, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 12, 0.012, 3), [0, 0, 0], WICKER)
      const steps = [-4, -3, -2, -1, 0, 1, 2, 3, 4]
      for (let k = -8; k <= 8; k++) cane(steps.map((j) => at(k * 0.225, j * 0.38)))
      for (let j = -4; j <= 4; j++) cane(steps.map((k) => at(k * 0.45, j * 0.3)))
      leg(builder, f, [0, y + r * 1.13, 0], [0, top, 0], 0.012, DARK)
      disc(builder, f, 0.42, 0.52, 0.62, CREAM)
      lump(builder, f, [0.19, 0.15, 0.07], [0.08, 0.8, -0.3], PLUM)
    },
    collider: (f) => post(f, 0.52),
  },
  /** Shelves on a wall in the form of a tree, with books. */
  treeShelf: {
    draw(builder, f) {
      leg(builder, f, [0, 0, 0.12], [0.04, 2.5, 0.12], 0.07, WOOD)
      for (const [n, [side, y, long]] of [[-1, 0.95, 0.75], [1, 1.25, 0.8], [-1, 1.6, 0.7], [1, 1.9, 0.6], [-1, 2.25, 0.45]].entries()) {
        leg(builder, f, [0, y - 0.35, 0.12], [side * long * 0.6, y, 0.12], 0.035, WOOD)
        box(builder, f, side * (long / 2), long, y, y + 0.035, 0.02, 0.24, WOOD)
        for (let k = 0; k * 0.045 < long - 0.3; k++) box(builder, f, side * (0.14 + k * 0.045), 0.036, y + 0.035, y + 0.2 + 0.07 * spread(k + n * 9), 0.05, 0.2, BOOKS[Math.floor(spread(k * 3 + n) * BOOKS.length)])
      }
    },
    collider: (f) => plot(f, 0.4, 0, 0.26),
  },
  /** A bird of paradise, a plant with broad leaves on long stems, in a dark square pot. */
  paradisePlant: {
    draw(builder, f, { h = 1.9, seed = 0 }) {
      box(builder, f, 0, 0.44, 0, 0.5, -0.22, 0.22, DARK)
      box(builder, f, 0, 0.38, 0.5, 0.505, -0.19, 0.19, EARTH)
      for (let k = 0; k < 15; k++) {
        const [turn, tall, lean] = [k * 2.39996 + seed, h * (0.62 + 0.38 * spread(k + seed)) - 0.35, 0.12 + 0.26 * spread(k * 5 + seed)]
        const tip = [Math.cos(turn) * lean, tall, Math.sin(turn) * lean]
        leg(builder, f, [tip[0] * 0.2, 0.5, tip[2] * 0.2], tip, 0.011, STEM)
        const blade = new THREE.SphereGeometry(1, 6, 6).scale(0.1, 0.27, 0.012).translate(0, 0.24, 0).rotateX(0.25 + lean * 1.6).rotateY(Math.PI / 2 - turn)
        put(builder, f, blade, tip, k % 3 ? LEAF : LEAF_DARK)
        if (k % 6 === 2) for (const n of [0, 1, 2]) put(builder, f, leaf(0.025, 0.2).translate(0, 0.1, 0).rotateX(0.5 + n * 0.35).rotateY(-turn), [tip[0] * 0.5, tall * 0.9, tip[2] * 0.5], FLOWER)
      }
    },
    collider: (f) => plot(f, 0.44, -0.22, 0.22),
  },
  /** A lamp of many glass balls on threads. `top` is the height of the ceiling. */
  bubbleLamp: {
    draw(builder, f, { top, r = 0.75 }) {
      disc(builder, f, r * 0.8, top - 0.05, top, DARK)
      for (let k = 0; k < 34; k++) {
        const [far, turn] = [r * Math.sqrt((k + 0.5) / 34), k * 2.39996]
        const [s, d, y] = [Math.cos(turn) * far, Math.sin(turn) * far, top - 0.4 - 0.75 * (1 - far / r) - 0.35 * spread(k)]
        box(builder, f, s * 0.8, 0.005, y, top - 0.05, d * 0.8 - 0.0025, d * 0.8 + 0.0025, DARK)
        put(builder, f, new THREE.SphereGeometry(0.05 + 0.045 * spread(k + 4), 10, 8), [s * 0.8, y, d * 0.8], k % 3 ? BUBBLE : GLOW)
      }
    },
  },
})
