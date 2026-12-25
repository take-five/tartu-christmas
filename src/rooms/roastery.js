import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { IRON, MILK } from './cafe.js'
import { COVER } from './covers.js'
import { placed } from './models.js'
import { box, disc, lathe, leg, lump, plot, post, put, write } from './shapes.js'
import { sheet } from './sheet.js'

const [OAK, TOP, PALE] = ['#a8713f', '#cf9c62', '#d9ae78'].map(rgb)
/** The planks of the counter are not of one colour. */
const PLANKS = ['#9c7048', '#875f3c', '#aa7d52', '#93683f', '#7a5534', '#a37748'].map(rgb)
const [STEEL, GLASS_EDGE, WHITE, PAPER_BAG, SLATE] = ['#a9adaf', '#5f8f80', '#cbc6bb', '#dcd6ca', '#4a4d50'].map(rgb)
const LABELS = ['#b5653f', '#c98a86', '#7d4a6b', '#5b7f86', '#c9a24a'].map(rgb)
const FLASKS = ['#1f5f6b', '#c9a03a', '#d8d2c4', '#6e4a35', '#2a2b2d', '#b98a86', '#54635a'].map(rgb)
const DRINKS = ['#d99a3a', '#6b1f2a', '#c9b45a', '#a8323a', '#d8823a'].map(rgb)
const [FIR, BERRY] = [['#234a2e', '#1b3a25', '#2f5a38'].map(rgb), rgb('#a8302a')]
const SPARK = [3.4, 2.4, 1.2]

/** A box of oak. The grain goes along `way`: 's' along the piece, 'y' up or 'd' to the front. */
function oak(builder, f, [s0, s1], [y0, y1], [d0, d1], colour, way = 's') {
  const before = builder.surface
  builder.surface = COVER.wood
  const [r, n] = [[f.r[0], 0, f.r[1]], [f.n[0], 0, f.n[1]]]
  const side = (corners, normal) => builder.poly(corners.map((p) => f.at(...p)), normal, colour, corners.map(([s, y, d]) => (way === 's' ? [y + d, s] : way === 'y' ? [s + d, y] : [s + y, d])))
  for (const [d, k] of [[d1, 1], [d0, -1]]) side([[s0, y0, d], [s1, y0, d], [s1, y1, d], [s0, y1, d]], n.map((v) => v * k))
  for (const [s, k] of [[s1, 1], [s0, -1]]) side([[s, y0, d0], [s, y0, d1], [s, y1, d1], [s, y1, d0]], r.map((v) => v * k))
  for (const [y, k] of [[y1, 1], [y0, -1]]) side([[s0, y, d0], [s1, y, d0], [s1, y, d1], [s0, y, d1]], [0, k, 0])
  builder.surface = before
}

const plaster = (builder, draw) => {
  const before = builder.surface
  builder.surface = COVER.plaster
  draw()
  builder.surface = before
}

/** A low cup of grey and pale clay without a handle. */
const clay = (builder, f, [s, y, d], k) => {
  lathe(builder, f, [[0.03, 0], [0.041, 0.012], [0.043, 0.034]], [s, y, d], k % 3 ? WHITE : rgb('#c3a596'), 12)
  lathe(builder, f, [[0.043, 0.034], [0.042, 0.052], [0.039, 0.064], [0.036, 0.064], [0.036, 0.05], [0, 0.05]], [s, y, d], rgb('#8f877c'), 12)
}

/** Things on a tray or in a case, by the name of their model. The simple forms are for a page without models. */
function bite(builder, f, name, at, turn) {
  if (placed(builder, f, name, at, turn)) return
  if (name === 'muffin') lathe(builder, f, [[0.026, 0], [0.036, 0.045], [0.042, 0.055], [0.025, 0.08], [0, 0.085]], at, rgb('#4a2a1a'))
  else if (name === 'sandwich') box(builder, f, at[0], 0.1, at[1], at[1] + 0.06, at[2] - 0.04, at[2] + 0.04, PALE)
  else disc(builder, f, 0.05, at[1], at[1] + 0.035, rgb('#8a5429'), at[0], at[2])
}

const bottle = (builder, f, [s, y, d], colour) => {
  lathe(builder, f, [[0.029, 0], [0.031, 0.01], [0.031, 0.11], [0.014, 0.17], [0.013, 0.2]], [s, y, d], colour, 14)
  lathe(builder, f, [[0.0325, 0.025], [0.0325, 0.095]], [s, y, d], WHITE, 14)
  lathe(builder, f, [[0.016, 0.195], [0.016, 0.212], [0, 0.212]], [s, y, d], STEEL, 10)
}

const flask = (builder, f, [s, y, d], colour) => {
  lathe(builder, f, [[0.036, 0], [0.038, 0.008], [0.038, 0.15], [0.034, 0.162]], [s, y, d], colour, 16)
  lathe(builder, f, [[0.034, 0.162], [0.034, 0.195], [0.028, 0.203], [0, 0.203]], [s, y, d], SLATE, 16)
  lathe(builder, f, [[0.0385, 0.05], [0.0385, 0.1]], [s, y, d], WHITE, 16)
}

/** A bag of roasted coffee with a label. */
function bag(builder, f, [s, y, d], colour) {
  if (!placed(builder, f, 'bag', [s, y, d])) box(builder, f, s, 0.13, y, y + 0.27, d - 0.035, d + 0.035, PAPER_BAG)
  box(builder, f, s, 0.085, y + 0.06, y + 0.15, d + 0.041, d + 0.043, colour)
}

/** The parts of the cafe of a coffee roastery: white walls with round arches, oak, and the machines on the counter. */
export const ROASTERY = {
  /** A part of a thick inner wall. */
  pier: {
    draw(builder, f, { w, thick, h, colour }) {
      const [s, d] = [w / 2, thick / 2]
      plaster(builder, () => builder.box(f, -s, s, 0, h, -d, d, colour ? rgb(colour) : MILK, { back: true, bottom: false }))
    },
    collider: (f, { w, thick }) => plot(f, w, -thick / 2, thick / 2),
    block: [0, 3],
  },
  /** The wall above an opening with a round upper edge. It starts at the height `spring` and is `rise` higher in the middle. */
  archway: {
    draw(builder, f, { w, thick, h, spring, rise }) {
      // More corners near the ends, where an ellipse is steep.
      const [s, low] = [(i) => (-Math.cos(i * Math.PI) * w) / 2, (i) => spring + rise * Math.sin(i * Math.PI)]
      plaster(builder, () => {
        for (const k of [1, -1]) sheet(builder, 24, 1, { at: (i, j) => f.at(s(i), low(i) + (h - low(i)) * j, (k * thick) / 2), uv: (i, j) => [s(i), low(i) + (h - low(i)) * j], n: [f.n[0] * k, 0, f.n[1] * k] }, MILK)
        sheet(builder, 24, 4, { at: (i, j) => f.at(s(i), low(i), (j - 0.5) * thick), uv: (i, j) => [s(i), j * thick], n: [0, -1, 0], isFlat: false }, MILK)
      })
    },
  },
  /** White boards that hang below the ceiling. */
  panelCeiling: {
    draw(builder, f, { w, long, y, seams = [] }) {
      let from = -long / 2
      for (const to of [...seams, long / 2]) {
        box(builder, f, 0, w, y, y + 0.03, from, to - 0.008, WHITE)
        from = to
      }
    },
  },
  /** A counter with a front of upright oak planks. */
  planks: {
    draw(builder, f, { w, h = 1 }) {
      box(builder, f, 0, w - 0.02, 0, h - 0.04, -0.33, 0.29, PLANKS[1])
      let s = -w / 2
      for (let k = 0; s < w / 2 - 0.01; k++) {
        const to = Math.min(w / 2, s + 0.16 + ((k * 5) % 4) * 0.035)
        oak(builder, f, [s + 0.002, to - 0.002], [0.005, h - 0.04], [0.29, 0.31], PLANKS[(k * 5 + (k % 3)) % PLANKS.length], 'y')
        s = to
      }
      oak(builder, f, [-w / 2, w / 2 + 0.03], [h - 0.04, h], [-0.35, 0.36], TOP)
    },
    collider: (f, { w }) => plot(f, w, -0.35, 0.36),
  },
  /** A high box of oak on the end of the counter, with glasses, a carafe and fir twigs. */
  oakBox: {
    draw(builder, f, { w, y, h = 0.52 }) {
      const top = y + h
      oak(builder, f, [-w / 2, w / 2], [y, top - 0.03], [-0.3, 0.24], PALE, 'y')
      oak(builder, f, [-w / 2, w / 2 + 0.02], [top - 0.03, top], [-0.32, 0.27], TOP)
      disc(builder, f, 0.17, top, top + 0.012, SLATE, -w * 0.22, 0)
      for (let k = 0; k < 4; k++) lathe(builder, f, [[0.03, 0], [0.034, 0.09], [0.031, 0.09], [0.028, 0.01], [0, 0.01]], [-w * 0.33 + (k % 2) * 0.08, top + 0.012, k > 1 ? 0.05 : -0.04], rgb(k % 2 ? '#8a6a48' : '#a58a68'))
      lathe(builder, f, [[0.045, 0], [0.047, 0.12], [0.02, 0.19], [0.026, 0.23]], [-w * 0.1, top + 0.012, 0.02], rgb('#b9c4c2'), 16)
      const at = [w * 0.27, top, 0.02]
      lathe(builder, f, [[0.04, 0], [0.048, 0.02], [0.044, 0.17], [0.05, 0.19]], at, rgb('#93a39e'), 16)
      for (let k = 0; k < 11; k++) {
        const [turn, out, up] = [k * 2.4, 0.07 + ((k * 7) % 5) * 0.022, 0.34 + ((k * 3) % 5) * 0.03]
        const end = [at[0] + Math.cos(turn) * out * 1.3, top + up, at[2] + Math.sin(turn) * out]
        leg(builder, f, [at[0], top + 0.12, at[2]], end, 0.004, PLANKS[4])
        for (let n = 1; n < 6; n++) {
          const t = 0.4 + n * 0.12
          const place = [at[0] + (end[0] - at[0]) * t, top + 0.12 + (up - 0.12) * t, at[2] + (end[2] - at[2]) * t]
          lump(builder, f, [0.026, 0.012, 0.022], place, FIR[(k + n) % 3])
        }
        if (k % 3 === 0) lump(builder, f, [0.022, 0.022], [end[0], end[1] - 0.05, end[2] + 0.015], BERRY)
      }
    },
  },
  /** A coffee grinder of steel with a high dark hopper full of beans. */
  hopper: {
    draw(builder, f, { y }) {
      lathe(builder, f, [[0.1, 0], [0.105, 0.02], [0.085, 0.05], [0.085, 0.2], [0.1, 0.23], [0.1, 0.27], [0, 0.27]], [0, y, 0], STEEL, 24)
      lathe(builder, f, [[0.05, 0.27], [0.06, 0.3], [0.115, 0.42], [0.12, 0.52]], [0, y, 0], rgb('#3a2117'), 24)
      lathe(builder, f, [[0.123, 0.515], [0.123, 0.535], [0.02, 0.545], [0, 0.545]], [0, y, 0], IRON, 24)
      box(builder, f, 0, 0.05, y + 0.12, y + 0.17, 0.08, 0.1, IRON)
    },
  },
  lemonades: { draw: (builder, f, { y }) => DRINKS.forEach((c, k) => bottle(builder, f, [(k - 2) * 0.078, y, (k % 2) * 0.03], c)) },
  /** A coffee machine from behind: blue mirrors, a dark foot, and cups of clay on top. */
  mirrors: {
    draw(builder, f, { y, w = 0.78 }) {
      box(builder, f, 0, w - 0.1, y, y + 0.09, -0.26, 0.2, IRON)
      // The mirror shows the bright room in bands.
      const bands = ['#2b3d55', '#3a5473', '#4f6f92', '#6e8dad', '#8fa9c2', '#7893ad']
      const lean = (t) => 0.2 + t * 0.05
      bands.forEach((c, k) => {
        const [low, high] = [k / bands.length, (k + 1) / bands.length]
        builder.poly([[-w / 2, low], [w / 2, low], [w / 2, high], [-w / 2, high]].map(([s, t]) => f.at(s, y + 0.09 + t * 0.35, lean(t))), [f.n[0], 0, f.n[1]], rgb(c))
      })
      box(builder, f, 0, w, y + 0.09, y + 0.44, -0.28, 0.195, STEEL)
      box(builder, f, 0, w + 0.02, y + 0.44, y + 0.455, -0.3, 0.265, WHITE.map((v) => v * 0.7))
      for (const s of [-0.2, 0.2]) {
        box(builder, f, s, 0.08, y + 0.18, y + 0.28, -0.36, -0.28, STEEL)
        leg(builder, f, [s, y + 0.18, -0.36], [s, y + 0.19, -0.5], 0.016, IRON)
      }
      for (let k = 0; k < 14; k++) clay(builder, f, [-w * 0.05 + (k % 5) * 0.09 + (k > 9 ? 0.045 : 0), y + 0.455 + (k > 9 ? 0.062 : 0), 0.17 - (Math.floor(k / 5) % 2) * 0.09], k)
      // Paper cups in two piles.
      for (const [s, count] of [[-w * 0.38, 7], [-w * 0.25, 5]]) for (let n = 0; n < count; n++) lathe(builder, f, [[0.03, 0], [0.04, 0.09], [0.042, 0.092], [0.038, 0.09]], [s, y + 0.455 + n * 0.016, 0.1], n % 2 ? WHITE : MILK, 14)
    },
  },
  /** A small reader for cards, and a screen that looks at the staff. */
  reader: {
    draw(builder, f, { y }) {
      put(builder, f, new THREE.BoxGeometry(0.085, 0.03, 0.17).rotateX(0.18), [0.17, y + 0.03, 0.12], IRON)
      put(builder, f, new THREE.BoxGeometry(0.06, 0.004, 0.05).rotateX(0.18), [0.17, y + 0.054, 0.08], [0.3, 1.05, 0.7])
      put(builder, f, new THREE.BoxGeometry(0.25, 0.18, 0.012).rotateX(-0.5), [-0.05, y + 0.1, -0.05], SLATE)
      put(builder, f, new THREE.PlaneGeometry(0.23, 0.16).rotateY(Math.PI).rotateX(-0.5), [-0.05, y + 0.103, -0.0585], [0.5, 0.75, 1.15])
    },
  },
  /** A flat white box with cards for a present. */
  giftBox: {
    draw(builder, f, { y, w = 0.42 }) {
      // It lies right below a spot, and a whiter lid would dazzle.
      const [side, lid] = [0.75, 0.62].map((k) => WHITE.map((v) => v * k))
      box(builder, f, 0, w, y, y + 0.11, -0.13, 0.13, side)
      box(builder, f, 0, w + 0.008, y + 0.075, y + 0.115, -0.134, 0.134, side, lid)
      // A red ribbon for Christmas.
      box(builder, f, -w * 0.2, 0.025, y, y + 0.117, -0.136, 0.136, BERRY)
      for (const k of [-1, 1]) lump(builder, f, [0.035, 0.012, 0.018], [-w * 0.2 + k * 0.03, y + 0.127, 0], BERRY)
    },
  },
  /** A glass case with muffins and sandwiches above and buns below. Only the edges of the glass are visible. */
  glassCase: {
    draw(builder, f, { y, w = 0.74, h = 0.58 }) {
      const [s, d0, d1] = [w / 2, -0.22, 0.24]
      oak(builder, f, [-s, s], [y, y + 0.015], [d0, d1], TOP)
      for (const up of [0.3, h]) {
        for (const d of [d0, d1]) box(builder, f, 0, w, y + up - 0.008, y + up, d - 0.004, d + 0.004, GLASS_EDGE)
        for (const k of [-s, s]) box(builder, f, k, 0.008, y + up - 0.008, y + up, d0, d1, GLASS_EDGE)
      }
      for (const k of [-s, s]) for (const d of [d0, d1]) box(builder, f, k, 0.008, y, y + h, d - 0.004, d + 0.004, GLASS_EDGE)
      const tray = (from, to, up) => box(builder, f, (from + to) / 2, to - from, y + up, y + up + 0.012, -0.17, 0.19, PLANKS[2])
      tray(-s + 0.04, s - 0.04, 0.02)
      for (let n = 0; n < 5; n++) for (const [row, d] of [-0.1, 0.01, 0.12].entries()) bite(builder, f, 'Kaneelirull', [-s + 0.12 + n * 0.125, y + 0.032, d], n * 2.4 + row)
      tray(-s + 0.04, -0.04, 0.3)
      for (let n = 0; n < 3; n++) for (const d of [-0.1, 0, 0.1]) bite(builder, f, 'muffin', [-s + 0.1 + n * 0.095, y + 0.312, d], n + d * 9)
      tray(0.02, s - 0.03, 0.3)
      for (let n = 0; n < 2; n++) for (const [row, d] of [-0.1, 0.03].entries()) for (let k = 0; k < 2 - row; k++) bite(builder, f, 'sandwich', [0.1 + n * 0.15, y + 0.312 + k * 0.064, d + 0.03], (n + k) % 2 ? 0.12 : -0.08)
      // A basket with fir and small balls on the glass.
      const top = y + h
      lathe(builder, f, [[0.07, 0], [0.095, 0.07], [0.09, 0.07], [0.065, 0.01], [0, 0.01]], [s * 0.45, top, 0], PLANKS[3], 16)
      for (let k = 0; k < 22; k++) {
        const [turn, r] = [k * 2.4, 0.088 * Math.sqrt((k + 0.5) / 22)]
        const at = [s * 0.45 + Math.cos(turn) * r, top + 0.1 - r * 0.35, Math.sin(turn) * r]
        lump(builder, f, k % 4 ? [0.03, 0.02] : [0.018, 0.018], at, k % 4 ? FIR[k % 3] : k % 8 ? BERRY : rgb('#c9a24a'))
      }
    },
  },
  /** A tall black grinder for bags of coffee. */
  tallGrinder: {
    draw(builder, f, { y }) {
      lathe(builder, f, [[0.12, 0], [0.12, 0.03], [0.08, 0.05], [0.055, 0.12], [0.055, 0.36]], [0, y, 0], IRON, 20)
      put(builder, f, new THREE.CylinderGeometry(0.1, 0.1, 0.24, 24, 1).rotateX(Math.PI / 2), [0, y + 0.44, 0.02], IRON)
      put(builder, f, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20, 1).rotateX(Math.PI / 2), [0, y + 0.44, 0.15], SLATE)
      lathe(builder, f, [[0.04, 0.53], [0.085, 0.6], [0.09, 0.66], [0.086, 0.66]], [0, y, 0], rgb('#9aa5a5'), 20)
      disc(builder, f, 0.093, y + 0.66, y + 0.675, IRON)
    },
  },
  /** Low cupboards of oak at a wall. */
  cupboard: {
    draw(builder, f, { w, h = 0.9 }) {
      oak(builder, f, [-w / 2, w / 2], [0.06, h - 0.03], [0, 0.5], OAK, 'y')
      oak(builder, f, [-w / 2 - 0.01, w / 2 + 0.01], [h - 0.03, h], [0, 0.53], TOP)
      const count = Math.max(1, Math.round(w / 0.6))
      for (let k = 0; k < count; k++) {
        const s = -w / 2 + ((k + 0.5) * w) / count
        oak(builder, f, [s - w / count / 2 + 0.01, s + w / count / 2 - 0.01], [0.08, h - 0.05], [0.5, 0.515], k % 2 ? PALE : TOP, 'y')
      }
    },
    collider: (f, { w }) => plot(f, w, 0, 0.53),
  },
  /** A menu of loose letters between thin rails, and the grid of an air duct beside it. `columns` has the words. */
  letterMenu: {
    draw(builder, f, { w, y, step = 0.095, columns }) {
      const wide = w / columns.length
      columns.forEach((words, i) => {
        const from = -w / 2 + i * wide
        for (let k = 0; k <= words.length; k++) box(builder, f, from + wide / 2, wide - 0.12, y - k * step, y - k * step + 0.007, 0, 0.014, rgb('#4a2329'))
        words.forEach((word, k) => write(builder, f, word, [from + 0.07, y - (k + 1) * step - 0.012, 0.012], step * 0.98, wide - 0.14))
      })
      box(builder, f, w / 2 + 0.22, 0.16, y - 0.34, y - 0.1, 0, 0.012, WHITE)
      for (let k = 0; k < 24; k++) box(builder, f, w / 2 + 0.17 + (k % 4) * 0.034, 0.018, y - 0.325 + Math.floor(k / 4) * 0.036, y - 0.307 + Math.floor(k / 4) * 0.036, 0.012, 0.0135, SLATE)
    },
  },
  /** A closed door in an inner wall. With `glass` it has a grey frame and a pane. */
  innerDoor: {
    draw(builder, f, { w = 0.9, h = 2.08, glass }) {
      const c = glass ? rgb('#8d9190') : OAK
      for (const s of [-w / 2 - 0.04, w / 2 + 0.04]) box(builder, f, s, 0.08, 0, h + 0.08, 0, 0.05, c)
      box(builder, f, 0, w, h, h + 0.08, 0, 0.05, c)
      if (!glass) for (let k = 0; k < 4; k++) oak(builder, f, [-w / 2 + (k * w) / 4 + 0.002, -w / 2 + ((k + 1) * w) / 4 - 0.002], [0.01, h], [0.004, 0.03], k % 2 ? rgb('#b57f4b') : OAK, 'y')
      else {
        box(builder, f, 0, w, 0.01, h, 0.004, 0.012, rgb('#6f6a60'))
        for (const s of [-w / 2 + 0.05, w / 2 - 0.05]) box(builder, f, s, 0.1, 0.01, h, 0.012, 0.035, c)
        for (const y of [0.01, h - 0.1]) box(builder, f, 0, w, y, y + 0.1, 0.012, 0.035, c)
      }
      box(builder, f, w / 2 - 0.09, 0.12, 1.02, 1.04, 0.05, 0.07, glass ? STEEL : IRON)
      box(builder, f, w / 2 - 0.05, 0.02, 1.02, 1.04, 0.03, 0.07, glass ? STEEL : IRON)
    },
  },
  /** Oak boards in an arched recess: bags of coffee, white boxes, flasks and a plant. */
  coffeeShelf: {
    draw(builder, f, { w, depth = 0.34 }) {
      const [flasks, boxes, bags, top] = [0.86, 1.2, 1.56, 2.1]
      for (const y of [flasks, boxes, bags, top]) oak(builder, f, [-w / 2, w / 2], [y - 0.035, y], [0, depth], TOP)
      const row = (from, to, step, draw) => { for (let n = 0, s = from; s < to; n++, s += step) draw(s, n) }
      const end = w / 2 - 0.1
      row(-end, end, 0.105, (s, n) => n % 9 !== 7 && flask(builder, f, [s, flasks, 0.2 + (n % 2) * 0.03], FLASKS[(n * 3) % FLASKS.length]))
      row(-end, end, 0.13, (s, n) => {
        box(builder, f, s, 0.115, boxes, boxes + 0.19, 0.12, 0.24, WHITE)
        box(builder, f, s, 0.06, boxes + 0.05, boxes + 0.09, 0.24, 0.242, LABELS[Math.floor(n / 3) % LABELS.length])
      })
      row(-end, end, 0.165, (s, n) => bag(builder, f, [s, bags, 0.21], LABELS[Math.floor(n / 2) % LABELS.length]))
      const s = w * 0.2
      for (let k = 0; k < 3; k++) box(builder, f, -w * 0.1 - k * 0.008, 0.3, top + k * 0.07, top + 0.066 + k * 0.07, 0.06, 0.28, k % 2 ? WHITE : rgb('#5b4a78'))
      lathe(builder, f, [[0.055, 0], [0.075, 0.12], [0.07, 0.12], [0.06, 0.1], [0, 0.1]], [s, top, 0.18], MILK, 18)
      for (let k = 0; k < 26; k++) {
        const [turn, r, up] = [k * 2.4, 0.04 + ((k * 5) % 7) * 0.018, 0.17 + ((k * 3) % 8) * 0.018]
        const at = [s + Math.cos(turn) * r, top + up, 0.18 + Math.sin(turn) * r * 0.8]
        leg(builder, f, [s, top + 0.1, 0.18], at, 0.0025, FIR[2])
        lump(builder, f, [0.03, 0.007, 0.026], at, rgb(k % 2 ? '#4f7a3a' : '#3f6a34'))
      }
    },
    collider: (f, { w, depth = 0.34 }) => plot(f, w, 0, depth),
  },
  /** A bench of oak with upright slats at its front. */
  oakBench: {
    draw(builder, f, { w, h = 0.46, depth = 0.42 }) {
      oak(builder, f, [-w / 2, w / 2], [h - 0.035, h], [0, depth], TOP)
      box(builder, f, 0, w - 0.06, 0.04, h - 0.035, 0, depth - 0.06, PLANKS[4].map((v) => v * 0.6))
      const count = Math.round(w / 0.06)
      for (let k = 0; k < count; k++) {
        const s = -w / 2 + ((k + 0.5) * w) / count
        oak(builder, f, [s - 0.017, s + 0.017], [0, h - 0.035], [depth - 0.055, depth - 0.025], PALE, 'y')
      }
    },
    collider: (f, { w, depth = 0.42 }) => plot(f, w, 0, depth),
  },
  /** A square table of oak. */
  oakTable: {
    draw(builder, f, { side = 0.66, h = 0.74, cups = 0, twig }) {
      const s = side / 2
      if (!placed(builder, f, 'oakTable')) {
        oak(builder, f, [-s, s], [h - 0.035, h], [-s, s], TOP)
        for (const a of [-1, 1]) for (const b of [-1, 1]) oak(builder, f, [a * (s - 0.045) - 0.022, a * (s - 0.045) + 0.022], [0, h - 0.035], [b * (s - 0.045) - 0.022, b * (s - 0.045) + 0.022], PALE, 'y')
      }
      for (let k = 0; k < cups; k++) {
        const [a, b] = [(k % 2 ? 1 : -1) * s * 0.55, k > 1 ? 0.12 : -0.08 + (k % 2) * 0.12]
        disc(builder, f, 0.07, h, h + 0.01, rgb('#8f877c'), a, b)
        clay(builder, f, [a, h + 0.01, b], k + 1)
      }
      if (!twig) return
      // A small candle between fir twigs.
      for (let k = 0; k < 9; k++) lump(builder, f, k % 4 ? [0.034, 0.014, 0.026] : [0.014, 0.014], [Math.cos(k * 0.7) * 0.055, h + 0.014, Math.sin(k * 0.7) * 0.055], k % 4 ? FIR[k % 3] : BERRY)
      disc(builder, f, 0.024, h, h + 0.07, MILK)
      lump(builder, f, [0.005, 0.012], [0, h + 0.088, 0], SPARK)
    },
    collider: (f, { side = 0.66 }) => plot(f, side, -side / 2, side / 2),
    block: [0.7, 0.74],
  },
  /** A square stool of oak, high or `low`. */
  oakStool: {
    draw(builder, f, { low }) {
      if (placed(builder, f, low ? 'lowStool' : 'oakStool')) return
      const h = low ? 0.465 : 0.645
      oak(builder, f, [-0.17, 0.17], [h - 0.035, h], [-0.17, 0.17], TOP)
      for (const a of [-1, 1]) for (const b of [-1, 1]) leg(builder, f, [a * 0.17, 0, b * 0.17], [a * 0.13, h - 0.03, b * 0.13], 0.022, PALE)
    },
    collider: (f) => post(f, 0.19),
    block: [0.42, 0.64],
  },
  /** A black rail below the ceiling. The spots on it are `lamps` of the room, and a black cable goes to the wall. */
  rail: {
    draw(builder, f, { w, y, top }) {
      box(builder, f, 0, w, y, y + 0.032, -0.018, 0.018, IRON)
      for (const s of [-w * 0.4, w * 0.4]) box(builder, f, s, 0.012, y + 0.032, top, -0.006, 0.006, IRON)
    },
  },
}
