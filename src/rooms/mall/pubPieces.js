import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { lettering } from '../../landmarks/parts/lettering.js'
import { addKinds } from '../furniture.js'
import { box, disc, lathe, leaf, leg, lump, plot, post, put } from '../shapes.js'
import { spark } from './pieces.js'

/** The furniture of Ränduri Pubi, from the photos on its page. */
const [LOG, LOG_DARK, OAK, SEAT, LEATHER, LEATHER_LIGHT, IRON, CEILING, CLAY, LEAF, LEAF_DARK, FIR, FIR_DARK, STEEL, WHITE, CLOTH, FOAM, MENU] =
  ['#b98544', '#8d5f2d', '#b57d43', '#7d5227', '#201c1c', '#34302f', '#1b1a1a', '#1d1a19', '#a85a35', '#4c7038', '#345327', '#23503a', '#18392b', '#b4b2ad', '#e8e6e0', '#9e2a22', '#f3ead6', '#e9dfc8'].map(rgb)
const BOARDS = ['#8f6a42', '#9a744a', '#856039', '#a27c50'].map(rgb)
const PANELS = ['#7a5533', '#6c4a2b', '#85603b'].map(rgb)
const STRIPES = ['#c8541f', '#d98a1f', '#a82a20', '#d98a1f', '#c8541f'].map(rgb)
const BALLS = ['#dfe6ea', '#7fa6bd', '#dfe6ea', '#c9a24a'].map(rgb)
const [AMBER, BEER, MEAT, GREENS] = [[2.3, 1.15, 0.32], [0.85, 0.42, 0.08], rgb('#8a5530'), rgb('#6f8f3a')]
const TURN = 2.39996

/** Things that look the same at each visit. */
const spread = (n) => Math.abs((Math.sin(n * 78.233) * 43758.5453) % 1)

/** A glass of beer, and a plate with food. */
function beer(builder, f, s, y, d) {
  lathe(builder, f, [[0.001, 0], [0.03, 0.002], [0.038, 0.13]], [s, y, d], BEER, 10)
  lathe(builder, f, [[0.038, 0], [0.036, 0.02], [0.001, 0.022]], [s, y + 0.13, d], FOAM, 10)
}
function meal(builder, f, s, y, d, n) {
  lathe(builder, f, [[0.001, 0.004], [0.09, 0.004], [0.13, 0.018], [0.125, 0.018]], [s, y, d], n % 2 ? CLAY : WHITE, 16)
  lump(builder, f, [0.055, 0.022, 0.04], [s - 0.03, y + 0.02, d], MEAT)
  for (let k = 0; k < 4; k++) lump(builder, f, [0.022, 0.017], [s + 0.045 + 0.02 * (k % 2), y + 0.02, d - 0.04 + k * 0.026], k % 2 ? GREENS : FOAM)
}

/** A wooden chair that looks along `turn`, with its seat `far` metres from the middle of the piece. */
function chair(builder, f, turn, far) {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
  // The chair has a frame of its own, whose front is the middle of the table.
  const own = {
    r: [f.n[0] * sin - f.r[0] * cos, f.n[1] * sin - f.r[1] * cos],
    n: [-(f.r[0] * sin + f.n[0] * cos), -(f.r[1] * sin + f.n[1] * cos)],
    at: (s, y, d = 0) => f.at(sin * (far - d) - cos * s, y, cos * (far - d) + sin * s),
  }
  box(builder, own, 0, 0.42, 0.42, 0.46, -0.2, 0.22, SEAT)
  for (const s of [-0.18, 0.18]) {
    leg(builder, own, [s, 0, 0.18], [s, 0.42, 0.18], 0.02, OAK)
    leg(builder, own, [s, 0, -0.21], [s, 0.98, -0.25], 0.02, OAK)
  }
  box(builder, own, 0, 0.4, 0.88, 0.97, -0.265, -0.24, OAK)
  for (const s of [-0.1, 0, 0.1]) box(builder, own, s, 0.035, 0.46, 0.9, -0.25, -0.235, OAK)
}

addKinds({
  /** The floor of boards and the dark ceiling with logs, `w` by `d` metres and `h` metres high. */
  pubRoom: {
    draw(builder, f, { w, d, h }) {
      const wide = 0.2
      const rows = Math.round(d / wide)
      for (let k = 0; k < rows; k++) {
        const [d0, d1] = [k, k + 1].map((i) => (i / rows - 0.5) * d)
        for (let s = -w / 2, n = k * 7; s < w / 2; n++) {
          const end = Math.min(w / 2, s + 1.4 + spread(n) * 1.6)
          builder.poly([f.at(s, 0.009, d0), f.at(end, 0.009, d0), f.at(end, 0.009, d1), f.at(s, 0.009, d1)], [0, 1, 0], BOARDS[Math.floor(spread(n + 3) * BOARDS.length)])
          s = end
        }
      }
      box(builder, f, 0, w, h - 0.03, h - 0.01, -d / 2, d / 2, CEILING)
      for (let e = -d / 2 + 0.9; e < d / 2; e += 2.5) leg(builder, f, [-w / 2, h - 0.2, e], [w / 2, h - 0.2, e], 0.12, LOG_DARK)
    },
  },
  /** Boards on the lower part of a wall. `cloths` are the places of striped cloths above them. */
  pubPanel: {
    draw(builder, f, { w, cloths = [] }) {
      const count = Math.round(w / 0.16)
      for (let k = 0; k < count; k++) builder.box(f, (k / count - 0.5) * w + 0.004, ((k + 1) / count - 0.5) * w - 0.004, 0, 1.15, 0, 0.03, PANELS[Math.floor(spread(k + w) * PANELS.length)], { bottom: false })
      box(builder, f, 0, w, 1.15, 1.2, 0, 0.06, OAK)
      for (const s of cloths) {
        leg(builder, f, [s - 0.75, 2.75, 0.05], [s + 0.75, 2.75, 0.05], 0.02, LOG)
        STRIPES.forEach((colour, k) => box(builder, f, s + (k - 2) * 0.26, 0.26, 1.6, 2.74, 0.02, 0.035, colour))
      }
    },
  },
  /** A tree trunk with its bark off, from the floor to the ceiling. */
  logPost: {
    draw(builder, f, { h }) {
      leg(builder, f, [0, 0, 0], [0.03, h, 0.02], 0.15, LOG)
      for (const [y, a] of [[0.9, 0.4], [1.7, 2.6], [2.5, 4.4]]) lump(builder, f, [0.045, 0.06], [Math.cos(a) * 0.12, y, Math.sin(a) * 0.12], LOG_DARK)
    },
    collider: (f) => post(f, 0.17),
  },
  /** The way in between two trunks, with a road sign to the first pub of this name. */
  logGate: {
    draw(builder, f, { w: open, text }) {
      for (const s of [-open / 2, open / 2]) leg(builder, f, [s, 0, 0], [s, 3.1, 0], 0.13, LOG)
      leg(builder, f, [-open / 2 - 0.4, 2.95, 0], [open / 2 + 0.4, 2.95, 0], 0.13, LOG)
      const [w, y] = [Math.min(open - 0.3, 2.3), 2.42]
      for (const s of [-w * 0.35, w * 0.35]) box(builder, f, s, 0.02, y + 0.3, 2.9, -0.01, 0.01, IRON)
      box(builder, f, 0, w, y, y + 0.32, -0.02, 0.02, WHITE)
      lettering(builder, f, text, { s: 0, y: y + 0.1, height: 0.13, width: w - 0.25, weight: 0.15, d: 0.022, depth: 0.003, colour: IRON, sides: false })
    },
  },
  /** A railing of logs. */
  logRail: {
    draw(builder, f, { w }) {
      for (const h of [0.45, 0.95]) leg(builder, f, [-w / 2, h, 0], [w / 2, h, 0], 0.055, LOG)
      const count = Math.round(w / 0.5)
      for (let k = 0; k <= count; k++) leg(builder, f, [(k / count - 0.5) * w, 0, 0], [(k / count - 0.5) * w, 1, 0], 0.045, LOG_DARK)
    },
    collider: (f, { w }) => plot(f, w + 0.26, -0.13, 0.13),
  },
  /** A round table with four wooden chairs. `meals` is how many places have a plate and a glass, from the front to the left. */
  pubTable: {
    draw(builder, f, { r = 0.56, meals = 0 }) {
      disc(builder, f, r, 0.72, 0.76, OAK)
      disc(builder, f, 0.09, 0.05, 0.72, SEAT)
      for (let k = 0; k < 4; k++) leg(builder, f, [0, 0.16, 0], [Math.cos(k * 1.571 + 0.785) * 0.34, 0.02, Math.sin(k * 1.571 + 0.785) * 0.34], 0.04, SEAT)
      box(builder, f, 0, 0.3, 0.76, 0.764, -0.15, 0.15, CLOTH)
      disc(builder, f, 0.04, 0.764, 0.82, CLAY)
      spark(builder, f, 0.02, [0, 0.84, 0])
      for (let k = 0; k < 4; k++) {
        const turn = (k * Math.PI) / 2
        chair(builder, f, turn, 0.86)
        if (k >= meals) continue
        const [s, d] = [Math.sin(turn), Math.cos(turn)]
        meal(builder, f, s * 0.37, 0.76, d * 0.37, k)
        beer(builder, f, s * 0.32 + d * 0.2, 0.76, d * 0.32 - s * 0.2)
      }
    },
    collider: (f) => post(f, 1.08),
  },
  /** A table between two high benches of dark leather, with one end at a wall. */
  leatherBooth: {
    draw(builder, f, { meals = 0 }) {
      const [d0, d1] = [0.08, 1.4]
      for (const side of [-1, 1]) {
        box(builder, f, side * 0.86, 0.5, 0.12, 0.46, d0, d1, LEATHER)
        box(builder, f, side * 1.13, 0.14, 0.05, 1.22, d0, d1, LEATHER)
        lump(builder, f, [0.09, 0.07, (d1 - d0) / 2], [side * 1.13, 1.22, (d0 + d1) / 2], LEATHER_LIGHT)
        for (let k = 0; k < 15; k++) put(builder, f, new THREE.OctahedronGeometry(0.014), [side * 1.058, 0.66 + 0.2 * (k % 3), d0 + 0.13 + 0.265 * Math.floor(k / 3)], LEATHER_LIGHT)
      }
      box(builder, f, 0, 0.72, 0.72, 0.76, d0, d1 + 0.02, OAK)
      box(builder, f, 0, 0.08, 0, 0.72, 0.65, 0.8, IRON)
      box(builder, f, 0, 0.5, 0, 0.03, 0.45, 1, IRON)
      box(builder, f, 0, 0.16, 0.76, 0.9, d0 + 0.06, d0 + 0.09, MENU)
      for (let k = 0; k < meals; k++) {
        const side = k % 2 ? 1 : -1
        meal(builder, f, side * 0.2, 0.76, 0.85, k)
        beer(builder, f, side * 0.17, 0.76, 0.62)
      }
    },
    collider: (f) => plot(f, 2.4, 0, 1.42),
  },
  barStool: {
    draw(builder, f) {
      disc(builder, f, 0.19, 0.7, 0.75, LEATHER)
      for (let k = 0; k < 4; k++) leg(builder, f, [Math.cos(k * 1.571 + 0.785) * 0.12, 0.7, Math.sin(k * 1.571 + 0.785) * 0.12], [Math.cos(k * 1.571 + 0.785) * 0.22, 0, Math.sin(k * 1.571 + 0.785) * 0.22], 0.022, OAK)
      for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]].map((pair) => pair.map((k) => k * 1.571 + 0.785))) leg(builder, f, [Math.cos(a) * 0.19, 0.25, Math.sin(a) * 0.19], [Math.cos(b) * 0.19, 0.25, Math.sin(b) * 0.19], 0.014, OAK)
    },
    collider: (f) => post(f, 0.22),
  },
  /** What stands on the counter of the bar: taps for beer, glasses and a till. The piece stands at the wall behind the bar, as the bar does. */
  barGoods: {
    draw(builder, f, { d = 1.62, y = 1.14, w }) {
      box(builder, f, 0.35, 0.44, y, y + 0.05, d - 0.12, d + 0.12, STEEL)
      disc(builder, f, 0.035, y + 0.05, y + 0.36, STEEL, 0.35, d)
      box(builder, f, 0.35, 0.42, y + 0.34, y + 0.42, d - 0.05, d + 0.05, STEEL)
      for (const [k, s] of [0.2, 0.35, 0.5].entries()) {
        leg(builder, f, [s, y + 0.42, d - 0.02], [s, y + 0.58, d - 0.04], 0.018, [CLOTH, FIR, IRON][k])
        leg(builder, f, [s, y + 0.38, d - 0.05], [s, y + 0.27, d - 0.09], 0.01, STEEL)
      }
      beer(builder, f, 0.35, y + 0.05, d - 0.07)
      box(builder, f, -w * 0.3, 0.34, y + 0.1, y + 0.36, d - 0.1, d - 0.07, IRON)
      box(builder, f, -w * 0.3, 0.06, y, y + 0.12, d - 0.1, d - 0.07, IRON)
      for (const [k, s] of [-1.1, -0.98, -0.86, 1.3, 1.42].entries()) lathe(builder, f, [[0.001, 0], [0.028, 0.002], [0.036, 0.14], [0.033, 0.14]], [s, y, d - 0.06 * (k % 2)], STEEL, 10)
      box(builder, f, w * 0.33, 0.2, y, y + 0.28, d - 0.01, d + 0.02, MENU)
      // Wine glasses hang below the upper boards.
      for (let k = 0; k < 12; k++) lathe(builder, f, [[0.03, 0], [0.034, 0.06], [0.006, 0.09], [0.004, 0.16], [0.03, 0.165]], [-0.75 + k * 0.1, 2.07, d - 0.05 + 0.1 * (k % 2)], STEEL, 8)
    },
  },
  /** A lamp of amber glass on a cord from a log. `y` is its height, and `top` that of the log. */
  amberLamp: {
    draw(builder, f, { y, top }) {
      box(builder, f, 0, 0.012, y + 0.24, top, -0.006, 0.006, IRON)
      lathe(builder, f, [[0.07, 0], [0.13, 0.05], [0.12, 0.17], [0.05, 0.24]], [0, y, 0], AMBER, 24)
      lathe(builder, f, [[0.055, 0], [0.05, 0.05], [0.001, 0.06]], [0, y + 0.235, 0], IRON, 10)
    },
  },
  /** A plant with long leaves on several thin trunks, in a pot of clay. */
  dracaena: {
    draw(builder, f, { h = 2.5 }) {
      lathe(builder, f, [[0.001, 0], [0.2, 0], [0.27, 0.38], [0.29, 0.38], [0.29, 0.44], [0.25, 0.44], [0.24, 0.39], [0.001, 0.39]], [0, 0, 0], CLAY, 18)
      const trunks = [[0.06, 0.05, 1], [-0.08, 0.02, 0.76], [0.01, -0.09, 0.55]]
      for (const [s, d, tall] of trunks) {
        leg(builder, f, [s, 0.38, d], [s * 1.6, h * tall - 0.35, d * 1.6], 0.028, SEAT)
        for (let n = 0; n < 60; n++) {
          const up = 0.35 + 0.65 * (n / 60)
          const blade = leaf(0.035, 0.5).scale(1, 1, 0.25).translate(0, 0.25, 0).rotateX(0.5 + 1.4 * (1 - n / 60) + 0.3 * spread(n)).rotateY(n * TURN)
          put(builder, f, blade, [s * 1.5, 0.35 + up * (h * tall - 0.75), d * 1.5], n % 3 ? LEAF : LEAF_DARK)
        }
      }
    },
    collider: (f) => post(f, 0.32),
  },
  /** The fir of the pub, with silver and blue balls and cold lamps. */
  silverTree: {
    draw(builder, f, { h = 2.7, r = 0.72 }) {
      disc(builder, f, 0.24, 0, 0.32, CLAY)
      disc(builder, f, 0.05, 0.3, h * 0.9, SEAT)
      const place = (n, up, out) => [Math.cos(n * TURN) * (r * (1 - up) + out), 0.45 + up * (h - 0.55), Math.sin(n * TURN) * (r * (1 - up) + out)]
      for (let n = 0; n < 520; n++) {
        const up = (n / 520) ** 1.25
        const reach = r * (1 - up) * (0.82 + 0.25 * spread(n)) + 0.04
        put(builder, f, leaf(0.06 * (1 - up * 0.4), 0.36 * (1 - up * 0.45)).scale(1, 1, 0.5).rotateX(1.75 + 0.3 * spread(n + 9)).translate(0, 0, reach - 0.15).rotateY(n * TURN), [0, 0.48 + up * (h - 0.6), 0], n % 3 ? FIR : FIR_DARK)
      }
      for (let n = 0; n < 90; n++) put(builder, f, new THREE.OctahedronGeometry(0.013), place(n + 0.5, (n / 90) ** 1.2, 0.05), [2.2, 2.7, 3.2])
      for (let n = 0; n < 34; n++) put(builder, f, new THREE.SphereGeometry(0.045 + (n % 3) * 0.012, 8, 5), place(n * 1.7, (n / 34) ** 1.2, 0.04), BALLS[n % BALLS.length])
    },
    collider: (f, { r = 0.72 }) => post(f, r * 0.9),
  },
})
