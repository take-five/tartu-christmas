import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { placed } from './models.js'
import { box, disc, lathe, leg, lump, plot, post, put, write } from './shapes.js'

const WOOD = '#7a5233'
const DARK = '#3d2a1c'
export const [IRON, MILK] = ['#151414', '#e9e3d8'].map(rgb)
const PLATE = rgb('#8d867b')
/** The ribbed glasses of the cafe are orange or clear. */
export const GLASSES = ['#b5431c', '#9a9c9a', '#6e2413'].map(rgb)
const DRIED = ['#cdb58e', '#b99466', '#8a2f2b', '#e0d2b8'].map(rgb)
const LEAF = ['#2c4037', '#3c5347'].map(rgb)

/** A bent board: a part of the side of a tube, seen from both sides. The middle of its bend is `r` in front of it. */
function bent(builder, f, r, h, wide, at, colour) {
  for (const [radius, isInner] of [[r, true], [r + 0.018, false]]) {
    const side = new THREE.CylinderGeometry(radius, radius, h, 8, 1, true, Math.PI - wide / 2, wide)
    if (isInner) {
      side.index.array.reverse()
      const { normal } = side.attributes
      for (let i = 0; i < normal.count * 3; i++) normal.array[i] *= -1
    }
    put(builder, f, side, [at[0], at[1], at[2] + r], colour)
  }
}

/** A cup on a plate. With `isRibbed` it is a glass with ribs. */
const cup = (builder, f, s, y, d, k, isRibbed) => {
  disc(builder, f, 0.085, y, y + 0.012, PLATE, s, d)
  if (!isRibbed || !placed(builder, f, k % 3 ? 'clearTumbler' : 'tumbler', [s, y + 0.012, d], k)) lathe(builder, f, [[0.026, 0], [0.034, 0.03], [0.036, 0.085], [0.031, 0.085], [0.03, 0.07], [0, 0.07]], [s, y + 0.012, d], k % 3 ? MILK : GLASSES[0])
}

function flowers(builder, f, y) {
  if (placed(builder, f, 'bouquet', [0, y, 0])) return
  lathe(builder, f, [[0.045, 0], [0.085, 0.07], [0.09, 0.12], [0.045, 0.2], [0.042, 0.23], [0.062, 0.265]], [0, y, 0], MILK, 16)
  for (let k = 0; k < 24; k++) {
    const [turn, out, up] = [k * 2.4, 0.03 + ((k * 7) % 10) * 0.013, 0.34 + ((k * 3) % 8) * 0.03]
    const at = [Math.cos(turn) * out * 1.4, y + up - out * 0.6, Math.sin(turn) * out]
    leg(builder, f, [at[0] * 0.15, y + 0.24, at[2] * 0.15], at, 0.003, DRIED[1])
    if (k % 2) for (const [ds, dy] of [[-0.02, -0.02], [0.018, -0.035], [0, 0.005]]) lump(builder, f, [0.02, 0.015, 0.017], [at[0] + ds, at[1] + dy, at[2]], LEAF[k % 4 > 1 ? 1 : 0])
    else lump(builder, f, [0.012, 0.045, 0.012], at, DRIED[(k / 2) % 4])
  }
}

/** The coats on hooks by the name of their model, with the colour of their simple form. */
const COATS = { coatBlue: '#343c4c', coatCamel: '#8a7555', coatWine: '#5e303c', coatGreen: '#3d4a3c' }

/** A coat that hangs from the height `y`. It has the name of a model or a colour. */
function coat(builder, f, s, y, d, name, h = 0.85) {
  if (COATS[name] && placed(builder, f, name, [s, y + 0.02, d - 0.09])) return
  const c = rgb(COATS[name] ?? name)
  const body = new THREE.CylinderGeometry(0.09, 0.2, h, 10, 1).scale(1, 1, 0.42)
  put(builder, f, body, [s, y - h / 2, d], c)
  lump(builder, f, [0.13, 0.05, 0.07], [s, y - 0.01, d], c.map((v) => v * 0.8))
  for (const side of [-1, 1]) leg(builder, f, [s + side * 0.17, y - h * 0.72, d + 0.03], [s + side * 0.1, y - 0.04, d + 0.01], 0.05, c.map((v) => v * 0.9))
}

/** Seats, tables and the things on walls. */
export const CAFE = {
  table: {
    draw(builder, f, { r = 0.36, top = r > 0.45 ? 'bigTable' : 'table', colour = WOOD, cups = 0, isRibbed, vase }) {
      if (!placed(builder, f, top)) {
        disc(builder, f, r, 0.725, 0.76, rgb(colour))
        disc(builder, f, 0.035, 0.03, 0.725, IRON)
        lathe(builder, f, [[r * 0.6, 0], [r * 0.6, 0.012], [0.05, 0.05], [0.035, 0.14]], [0, 0, 0], IRON, 20)
      }
      for (let k = 0; k < cups; k++) {
        const turn = 0.5 + (k * Math.PI * 2) / Math.max(2, cups)
        const [s, d] = [Math.sin(turn) * r * 0.62, Math.cos(turn) * r * 0.62]
        cup(builder, f, s, 0.76, d, k, isRibbed)
        box(builder, f, s * 0.5 + 0.1, 0.11, 0.76, 0.763, d * 0.5 - 0.06, d * 0.5 + 0.05, MILK)
      }
      if (vase) flowers(builder, f, 0.76)
    },
    collider: (f, { r = 0.36 }) => post(f, r),
    block: [0.72, 0.76],
  },
  /** A chair of bent wood with a cloth seat. */
  chair: {
    draw(builder, f, { colour = '#5f351d', seat = '#a8a196' }) {
      if (placed(builder, f, 'chair')) return
      const c = rgb(colour)
      box(builder, f, 0, 0.4, 0.41, 0.445, -0.19, 0.2, c)
      box(builder, f, 0, 0.37, 0.445, 0.47, -0.17, 0.185, rgb(seat))
      bent(builder, f, 0.42, 0.21, 1.02, [0, 0.77, -0.27], c)
      for (const s of [-0.17, 0.17]) {
        leg(builder, f, [s * 1.05, 0, -0.24], [s, 0.45, -0.18], 0.019, c)
        leg(builder, f, [s, 0.45, -0.18], [s * 0.97, 0.86, -0.235], 0.019, c)
        leg(builder, f, [s * 1.05, 0, 0.19], [s, 0.42, 0.175], 0.021, c)
        box(builder, f, s, 0.016, 0.2, 0.225, -0.2, 0.18, c)
      }
    },
    collider: (f) => post(f, 0.2),
    block: [0.41, 0.47],
  },
  stool: {
    draw(builder, f, { colour = DARK }) {
      if (placed(builder, f, 'stool')) return
      const c = rgb(colour)
      put(builder, f, new THREE.CylinderGeometry(0.18, 0.16, 0.035, 16).scale(1.05, 1, 0.8), [0, 0.632, 0], c)
      for (const s of [-1, 1]) for (const d of [-1, 1]) leg(builder, f, [s * 0.18, 0, d * 0.16], [s * 0.11, 0.62, d * 0.09], 0.017, c)
      for (const d of [-0.135, 0.135]) box(builder, f, 0, 0.3, 0.2, 0.22, d - 0.009, d + 0.009, c)
      for (const s of [-0.145, 0.145]) box(builder, f, s, 0.018, 0.27, 0.29, -0.13, 0.13, c)
    },
    collider: (f) => post(f, 0.18),
    block: [0.61, 0.65],
  },
  /** A high board at a window. */
  bar: {
    draw(builder, f, { w, colour = '#8a5a36', cups = 0, isRibbed }) {
      box(builder, f, 0, w, 0.97, 1.01, -0.25, 0.14, rgb(colour))
      for (const s of [-w / 2 + 0.1, w / 2 - 0.1]) box(builder, f, s, 0.04, 0, 0.97, -0.1, -0.06, IRON)
      for (let k = 0; k < cups; k++) cup(builder, f, -w * 0.32 + (k * w * 0.64) / Math.max(1, cups - 1), 1.01, -0.03, k * 2, isRibbed)
    },
    collider: (f, { w }) => plot(f, w, -0.25, 0.14),
    block: [0.96, 1.01],
  },
  /** The ribs of a white radiator below a window. */
  radiator: {
    draw(builder, f, { w, h = 0.42 }) {
      for (let k = 0; k < Math.floor(w / 0.06); k++) box(builder, f, -w / 2 + 0.03 + k * 0.06, 0.042, 0.1, 0.1 + h, 0.02, 0.12, MILK)
    },
  },
  skirting: {
    draw: (builder, f, { w, colour = '#8a5a36' }) => box(builder, f, 0, w, 0, 0.1, 0, 0.018, rgb(colour)),
  },
  /** A white sheet with words. Real prices change, so it has none. `rows` has the words, and null is a gap. */
  menu: {
    draw(builder, f, { w, h, y, rows, paper = '#d8d2c6' }) {
      box(builder, f, 0, w, y, y + h, 0.004, 0.012, rgb(paper))
      const step = (h - 0.14) / rows.length
      rows.forEach((word, k) => word && write(builder, f, word, [-w * 0.33, y + h - 0.07 - (k + 1) * step, 0.016], step * 0.96, w * 0.75))
    },
  },
  /** A framed picture of a table full of pastries in front of a blind. */
  picture: {
    draw(builder, f, { w, h, y }) {
      box(builder, f, 0, w, y, y + h, 0, 0.025, rgb('#8a6338'))
      box(builder, f, 0, w - 0.05, y + 0.025, y + h - 0.025, 0.025, 0.028, rgb('#2c1a16'))
      const flat = (s, up, rs, ry, c, d) => put(builder, f, new THREE.CircleGeometry(1, 14).scale(rs, ry, 1), [s, y + h * up, d], rgb(c))
      for (let k = 0; k < 9; k++) box(builder, f, 0, w - 0.05, y + h * (0.66 + k * 0.034), y + h * (0.68 + k * 0.034), 0.028, 0.029, rgb(k % 2 ? '#7d4a3a' : '#8f5a44'))
      for (let k = 0; k < 24; k++) {
        const [row, i] = [Math.floor(k / 6), k % 6]
        const [s, up, r] = [-w * 0.38 + i * w * 0.15 + (row % 2) * w * 0.04, 0.42 - row * 0.1, w * (0.055 + ((k * 5) % 4) * 0.008)]
        flat(s, up, r * 1.25, r * 0.85, ['#c98a4e', '#e6d6c2', '#a83a2e', '#8a4a24'][(k * 7) % 4], 0.0295 + row * 0.001)
        flat(s, up + 0.008, r * 0.6, r * 0.4, ['#8a2f28', '#c98a4e', '#e6cdb8', '#d9b48a'][(k * 7) % 4], 0.0335 + row * 0.001)
      }
      flat(-w * 0.08, 0.56, w * 0.07, h * 0.1, '#e8ddcc', 0.0292)
      flat(w * 0.2, 0.53, w * 0.05, h * 0.075, '#b5431c', 0.0292)
    },
  },
  /** A board with hooks. `coats` has the names or the colours of the coats on them, 'newspapers' or null for a free hook. */
  hooks: {
    draw(builder, f, { w, y = 1.7, coats, colour = '#8a5a36' }) {
      box(builder, f, 0, w, y - 0.04, y + 0.05, 0, 0.025, rgb(colour))
      coats.forEach((name, k) => {
        const s = -w / 2 + ((k + 0.5) * w) / coats.length
        box(builder, f, s, 0.02, y - 0.02, y, 0.025, 0.09, IRON)
        if (name === 'newspapers') placed(builder, f, name, [s, y, 0.05])
        else if (name) coat(builder, f, s, y - 0.03, 0.12, name, k % 2 ? 0.95 : 0.8)
      })
    },
  },
}
