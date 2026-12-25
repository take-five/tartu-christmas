import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { GLASSES, IRON, MILK } from './cafe.js'
import { placed } from './models.js'
import { box, disc, lathe, leg, lump, oak, plot, put, write } from './shapes.js'

const OAK = '#b98a50'
const [LOAF, CRUST, GOLD, SUGAR, CREAM, GREEN, BERRY, CHOCOLATE] = ['#b87a3e', '#8a5429', '#cc9148', '#ece4d8', '#e3cfa6', '#4f6b2c', '#a32c34', '#3a1f14'].map(rgb)
const SALMON = rgb('#d0693a')
const [STEEL, BRIGHT_STEEL, BLACK_GLASS, KRAFT, CARD] = ['#7f8385', '#a9adaf', '#0c0c0d', '#a88a62', '#e6e0d4'].map(rgb)
const TERRACOTTA = ['#ad7350', '#a96e4c', '#b17856'].map(rgb)
const LONG_LAMP = [2.4, 2.1, 1.7]
const CASE_LAMP = [1.5, 1.35, 1.12]

/** The goods by the word on their card. Each one is about 11 cm wide, and `k` makes neighbours differ a little. */
const GOODS = {
  Croissant(builder, f, [s, y, d], k) {
    for (let i = -2; i <= 2; i++) lump(builder, f, [0.021 - Math.abs(i) * 0.002, 0.036 - Math.abs(i) * 0.008, 0.032 - Math.abs(i) * 0.006], [s + i * 0.024, y + 0.028, d + Math.abs(i) * 0.011], (i + k) % 2 ? LOAF : GOLD)
  },
  'Mandli-šokolaadi croissant'(builder, f, at, k) {
    GOODS.Croissant(builder, f, at, k)
    for (const i of [-1, 0, 1]) lump(builder, f, [0.013, 0.007, 0.02], [at[0] + i * 0.026, at[1] + 0.06 - Math.abs(i) * 0.007, at[2]], i ? CHOCOLATE : SUGAR)
  },
  'Itaalia ahvileib'(builder, f, [s, y, d], k) {
    disc(builder, f, 0.046, y, y + 0.065, k % 2 ? LOAF : CRUST, s, d)
    lump(builder, f, [0.045, 0.014], [s, y + 0.068, d], SALMON)
    for (let i = 0; i < 4; i++) lump(builder, f, [0.02, 0.012], [s + Math.cos(i * 2.2 + k) * 0.022, y + 0.082, d + Math.sin(i * 2.2 + k) * 0.022], i % 2 ? GREEN : SUGAR)
  },
  Kardemonisai(builder, f, [s, y, d], k) {
    lump(builder, f, [0.05, 0.034, 0.046], [s, y + 0.026, d], LOAF)
    for (const turn of [0.6, -0.6]) put(builder, f, new THREE.TorusGeometry(0.03, 0.011, 5, 9).rotateX(1.2).rotateY(turn + k), [s, y + 0.046, d], GOLD)
  },
  Moonirull: (builder, f, at, k) => roll(builder, f, at, CHOCOLATE, k),
  Kaneelirull: (builder, f, at, k) => roll(builder, f, at, CRUST, k),
  Šokolaadisai(builder, f, [s, y, d]) {
    box(builder, f, s, 0.1, y, y + 0.045, d - 0.032, d + 0.032, LOAF, GOLD)
    for (let i = 0; i < 5; i++) box(builder, f, s - 0.04 + i * 0.02, 0.007, y + 0.045, y + 0.049, d - 0.03, d + 0.034, CHOCOLATE)
  },
  Cruffin(builder, f, [s, y, d], k) {
    lathe(builder, f, [[0.036, 0], [0.043, 0.07], [0.036, 0.082], [0, 0.084]], [s, y, d], GOLD, 10)
    lump(builder, f, [0.03, 0.014], [s, y + 0.086, d], k % 3 ? CREAM : SUGAR)
    lump(builder, f, [0.013, 0.009], [s - 0.012, y + 0.1, d], BERRY)
    lump(builder, f, [0.016, 0.005, 0.009], [s + 0.014, y + 0.099, d + 0.006], GREEN)
  },
  /** Slices of a high bread with green herbs or with salmon on black trays. The photos show no card for them. */
  slices(builder, f, [s, y, d], k) {
    box(builder, f, s, 0.095, y, y + 0.05, d - 0.04, d + 0.04, GOLD, CREAM)
    const isGreen = k % 14 < 7
    for (let i = 0; i < 3; i++) lump(builder, f, [0.026, 0.013], [s - 0.028 + i * 0.028, y + 0.056, d - 0.016 + (i % 2) * 0.032], i === 1 ? SUGAR : isGreen ? GREEN : SALMON)
  },
}

function roll(builder, f, [s, y, d], filling, k) {
  disc(builder, f, 0.05, y, y + 0.032, GOLD, s, d)
  for (const [r, up] of [[0.04, 0.034], [0.024, 0.041], [0.008, 0.046]]) put(builder, f, new THREE.TorusGeometry(r, 0.009, 5, 11).rotateX(Math.PI / 2), [s, y + up, d], r === 0.024 ? filling : k % 2 ? GOLD : LOAF)
}

/** Neighbours look in slightly different directions. A round thing can look in any. */
const ROUND = new Set(['Itaalia ahvileib', 'Moonirull', 'Kaneelirull', 'Cruffin'])
function good(builder, f, word, at, k) {
  const model = word === 'slices' ? (k % 14 < 7 ? 'green' : 'salmon') : word
  if (!placed(builder, f, model, at, ROUND.has(word) ? k * 2.4 : (((k * 7) % 5) - 2) * 0.05)) GOODS[word](builder, f, at, k)
}

function boxes(builder, f, w, y) {
  // Cardboard boxes for the cakes, in piles of one to three.
  for (let n = 0, s = -w * 0.46; s < w * 0.46; n++, s += 0.3) for (let k = 0; k < [1, 2, 1, 3, 3, 2, 1, 2][n % 8]; k++) {
    const turn = ((n * 5 + k * 3) % 5) * 0.008
    const c = n % 8 === 1 ? KRAFT : MILK
    box(builder, f, s + 0.14 + turn, 0.27, y + k * 0.125, y + 0.12 + k * 0.125, -0.2 + turn, 0.08 + turn, c.map((v) => v * (0.92 + ((n + k) % 3) * 0.04)))
  }
}

/** The counter of a bakery, its goods and its machines. */
export const BAKERY = {
  /** A counter with a front of plywood between strips of lighter wood. */
  panels: {
    draw(builder, f, { w, h = 1, colour = '#a97c4a', wood = OAK }) {
      const [face, strip] = [colour, wood].map(rgb)
      box(builder, f, 0, w, 0, 0.09, -0.3, 0.25, IRON)
      oak(builder, f, [-w / 2, w / 2], [0.09, h - 0.045], [-0.3, 0.28], face, 'y')
      oak(builder, f, [-w / 2, w / 2], [h - 0.045, h], [-0.34, 0.33], rgb('#c2935a'))
      oak(builder, f, [-w / 2, w / 2], [0.09, 0.15], [0.28, 0.295], strip)
      const count = Math.round(w / 0.62)
      for (let k = 0; k <= count; k++) {
        const s = -w / 2 + 0.022 + (k * (w - 0.044)) / count
        oak(builder, f, [s - 0.022, s + 0.022], [0.15, h - 0.045], [0.28, 0.295], strip, 'y')
      }
    },
    collider: (f, { w }) => plot(f, w, -0.34, 0.33),
  },
  /** An open case of wood: pastries with cards below, and slices of bread on trays above. */
  pastries: {
    draw(builder, f, { w, y, colour = OAK, goods }) {
      const c = rgb(colour)
      const top = y + 0.62
      for (const s of [-w / 2, w / 2]) for (const d of [-0.28, 0.22]) oak(builder, f, [s - 0.0175, s + 0.0175], [y, top], [d, d + 0.035], c, 'y')
      for (const [d, up] of [[-0.28, 0.31], [0.22, 0.31], [-0.28, 0], [0.22, 0]]) oak(builder, f, [-w / 2 + 0.0175, w / 2 - 0.0175], [y + up, y + up + 0.03], [d, d + 0.03], c)
      oak(builder, f, [-w / 2 - 0.0175, w / 2 + 0.0175], [top, top + 0.03], [-0.28, 0.255], c)
      // The lamps of the case are below its shelves.
      for (const up of [0.305, 0.615]) box(builder, f, 0, w - 0.1, y + up - 0.008, y + up, 0.17, 0.2, CASE_LAMP)
      box(builder, f, 0, w - 0.04, y, y + 0.006, -0.25, 0.22, rgb('#a89f90'))
      box(builder, f, 0, w - 0.04, y + 0.32, y + 0.33, -0.25, 0.2, IRON)
      const part = (w - 0.12) / goods.length
      goods.forEach((word, i) => {
        const from = -w / 2 + 0.06 + i * part
        const columns = Math.max(2, Math.floor(part / 0.112))
        for (let n = 0; n < columns; n++) for (const [row, d] of [-0.19, -0.075, 0.04].entries()) good(builder, f, word, [from + ((n + 0.5) * part) / columns + (row % 2) * 0.01, y + 0.006, d], n + row * 2)
        // A card leans on the front of the goods.
        const [s, wide] = [from + part / 2, Math.min(0.2, part - 0.04)]
        box(builder, f, s, wide, y + 0.03, y + 0.1, 0.145, 0.15, CARD)
        write(builder, f, word, [s - wide / 2 + 0.01, y + 0.052, 0.152], (wide - 0.012) / 8, wide - 0.02)
      })
      const slices = Math.floor((w - 0.3) / 0.125)
      for (let n = 0; n < slices; n++) for (const d of [-0.13, 0]) good(builder, f, 'slices', [-w / 2 + 0.2 + n * 0.125, y + 0.33, d], n)
      boxes(builder, f, w, top + 0.03)
    },
  },
  /** Upright tiles on a wall in rows of 15 cm. */
  tiles: {
    draw(builder, f, { w, y, h }) {
      const [count, rows] = [Math.floor(w / 0.075), Math.round(h / 0.15)]
      box(builder, f, 0, w, y, y + h, 0, 0.004, rgb('#c9b79f'))
      for (let row = 0; row < rows; row++) for (let n = 0; n < count; n++) {
        const [s, low] = [-w / 2 + (n + 0.5) * 0.075, y + row * 0.15]
        builder.poly([f.at(s - 0.034, low + 0.004, 0.01), f.at(s + 0.034, low + 0.004, 0.01), f.at(s + 0.034, low + 0.146, 0.01), f.at(s - 0.034, low + 0.146, 0.01)], [f.n[0], 0, f.n[1]], TERRACOTTA[(n * 5 + row * 2) % 3])
      }
    },
  },
  /** Two boards on a wall with loaves and paper bags. */
  bread: {
    draw(builder, f, { w, y, colour = OAK }) {
      for (const level of [0, 0.42]) {
        const up = y + level + 0.035
        oak(builder, f, [-w / 2, w / 2], [y + level, up], [0, 0.28], rgb(colour))
        for (const s of [-w * 0.38, w * 0.38]) box(builder, f, s, 0.03, up, up + 0.22, 0.005, 0.02, IRON)
        for (let s = -w / 2 + 0.12, n = 0; s < w / 2 - 0.3; s += level ? 0.2 : 0.17, n++) {
          if (!placed(builder, f, n % 3 ? 'loaf' : 'crossLoaf', [s, up, 0.15], (level ? 0.3 : Math.PI / 2) + ((n * 5) % 7) * 0.09)) lump(builder, f, [0.1, 0.062, 0.115], [s, up + 0.06, 0.15], n % 3 ? LOAF : CRUST)
        }
        // A paper bag with a rolled edge.
        put(builder, f, new THREE.CylinderGeometry(0.075, 0.09, 0.24, 6).scale(1, 1, 0.7), [w / 2 - 0.16, up + 0.12, 0.13], KRAFT)
        put(builder, f, new THREE.CylinderGeometry(0.08, 0.08, 0.04, 6).scale(1, 1, 0.75), [w / 2 - 0.16, up + 0.25, 0.13], KRAFT.map((v) => v * 0.8))
      }
    },
  },
  /** A tall oven of steel with a small screen. */
  oven: {
    draw(builder, f) {
      box(builder, f, 0, 0.95, 0.1, 2.15, -0.38, 0.38, STEEL)
      box(builder, f, 0, 0.95, 1.5, 1.51, 0.38, 0.384, IRON)
      box(builder, f, -0.12, 0.6, 0.35, 1.15, 0.38, 0.386, BLACK_GLASS)
      for (const y of [0.5, 0.72, 0.94]) box(builder, f, -0.12, 0.5, y, y + 0.03, 0.386, 0.388, [1.35, 0.72, 0.3])
      box(builder, f, -0.1, 0.16, 1.24, 1.42, 0.38, 0.388, [0.25, 0.45, 1.2])
      box(builder, f, 0.36, 0.03, 0.35, 1.3, 0.4, 0.43, BRIGHT_STEEL)
    },
    collider: (f) => plot(f, 0.95, -0.38, 0.38),
    block: [0, 2.15],
  },
  /** The hood above the ovens. */
  hood: {
    draw(builder, f, { w, y }) {
      box(builder, f, 0, w, y, y + 0.5, -0.45, 0.45, BRIGHT_STEEL)
      box(builder, f, 0, 0.4, y + 0.5, 3.7, -0.4, 0, STEEL)
      box(builder, f, 0, w - 0.06, y - 0.01, y, -0.42, 0.42, IRON)
    },
  },
  /** A rack with trays of croissants. */
  rack: {
    draw(builder, f) {
      for (const s of [-0.28, 0.28]) for (const d of [-0.28, 0.28]) box(builder, f, s, 0.025, 0.08, 1.8, d - 0.012, d + 0.012, BRIGHT_STEEL)
      for (const d of [-0.28, 0.28]) box(builder, f, 0, 0.58, 1.79, 1.815, d - 0.012, d + 0.012, BRIGHT_STEEL)
      for (let k = 0; k < 9; k++) {
        const y = 0.3 + k * 0.17
        box(builder, f, 0, 0.55, y, y + 0.012, -0.3, 0.3, STEEL)
        if (k % 4 !== 2) for (let n = 0; n < 4; n++) good(builder, f, 'Croissant', [-0.2 + n * 0.135, y + 0.012, 0.2], n + k)
      }
    },
    collider: (f) => plot(f, 0.6, -0.3, 0.3),
    block: [0, 1.8],
  },
  /** Shelves of steel with tins and boxes. */
  stores: {
    draw(builder, f, { w, y }) {
      for (const level of [0, 0.36]) {
        box(builder, f, 0, w, y + level, y + level + 0.025, 0, 0.32, STEEL)
        for (let n = 0; n < Math.floor(w / 0.2); n++) {
          const [s, kind, up] = [-w / 2 + 0.13 + n * 0.2, (n * 3 + (level ? 2 : 0)) % 5, y + level + 0.025]
          if (kind < 2) box(builder, f, s, 0.17, up, up + 0.12 + kind * 0.05, 0.06, 0.26, kind ? KRAFT : MILK)
          else if (kind === 2) lathe(builder, f, [[0.055, 0], [0.055, 0.15], [0.04, 0.17], [0.04, 0.19], [0, 0.19]], [s, up, 0.16], BRIGHT_STEEL)
          else if (kind === 3) lathe(builder, f, [[0.05, 0], [0.08, 0.09], [0.075, 0.09], [0.04, 0.01], [0, 0.01]], [s, up, 0.16], BRIGHT_STEEL)
        }
      }
    },
  },
  /** A white board with kitchen tools. */
  pegs: {
    draw(builder, f, { y }) {
      box(builder, f, 0, 0.5, y, y + 0.75, 0, 0.012, MILK)
      for (const [k, long] of [0.3, 0.38, 0.26, 0.34].entries()) {
        const s = -0.17 + k * 0.115
        box(builder, f, s, 0.018, y + 0.66 - long, y + 0.66, 0.02, 0.035, k % 2 ? IRON : BRIGHT_STEEL)
        lump(builder, f, [0.045, 0.055, 0.02], [s, y + 0.64 - long, 0.04], k % 2 ? BRIGHT_STEEL : IRON)
      }
    },
  },
  /** A small oven on the counter. */
  toaster: {
    draw(builder, f, { y }) {
      for (let k = 0; k < 3; k++) good(builder, f, 'slices', [-0.14 + k * 0.14, y + 0.375, 0.02], 8)
      if (placed(builder, f, 'toaster', [0, y, 0])) return
      box(builder, f, 0, 0.55, y + 0.03, y + 0.36, -0.24, 0.24, BRIGHT_STEEL)
      for (const s of [-0.24, 0.24]) box(builder, f, s, 0.03, y, y + 0.03, -0.2, 0.2, IRON)
      for (let k = 0; k < 6; k++) box(builder, f, 0, 0.3, y + 0.12 + k * 0.026, y + 0.13 + k * 0.026, 0.24, 0.242, IRON)
      box(builder, f, 0, 0.5, y + 0.08, y + 0.32, -0.245, -0.24, BLACK_GLASS)
      box(builder, f, 0, 0.5, y + 0.36, y + 0.375, -0.18, 0.18, STEEL)
    },
  },
  /** The till: a drawer, a screen that looks at the staff, and a reader for cards. */
  till: {
    draw(builder, f, { y }) {
      box(builder, f, 0, 0.36, y, y + 0.1, -0.22, 0.14, IRON)
      box(builder, f, 0, 0.04, y + 0.1, y + 0.24, -0.06, -0.03, STEEL)
      put(builder, f, new THREE.BoxGeometry(0.31, 0.21, 0.015).rotateX(-0.35), [0, y + 0.3, -0.05], IRON)
      put(builder, f, new THREE.PlaneGeometry(0.28, 0.18).rotateY(Math.PI).rotateX(-0.35), [0, y + 0.303, -0.0595], [0.5, 0.75, 1.15])
      put(builder, f, new THREE.BoxGeometry(0.085, 0.03, 0.17).rotateX(0.18), [0.3, y + 0.03, 0.14], IRON)
      put(builder, f, new THREE.BoxGeometry(0.06, 0.004, 0.05).rotateX(0.18), [0.3, y + 0.054, 0.1], [0.3, 1.05, 0.7])
      put(builder, f, new THREE.CylinderGeometry(0.05, 0.05, 0.09, 12, 1), [-0.27, y + 0.045, 0.12], GLASSES[1])
    },
  },
  /** A black coffee machine, seen from behind, with a grinder on its left and piles of cups on top. `isSimple` keeps the simple form. */
  coffee: {
    draw(builder, f, { y, w = 0.95, isSimple }) {
      const mill = -w / 2 - 0.2
      if (!isSimple && placed(builder, f, 'espresso', [0, y, 0]) && placed(builder, f, 'grinder', [mill, y, 0.02])) return
      for (const s of [-w / 2 + 0.05, w / 2 - 0.05]) {
        leg(builder, f, [s, y, 0.22], [s, y + 0.17, 0.08], 0.022, IRON)
        leg(builder, f, [s, y, -0.2], [s, y + 0.17, -0.1], 0.022, IRON)
      }
      // The back is one bent plate.
      const back = new THREE.CylinderGeometry(0.24, 0.24, w, 20, 1).rotateZ(Math.PI / 2).scale(1, 0.8, 1)
      put(builder, f, back, [0, y + 0.31, 0], IRON)
      box(builder, f, 0, w, y + 0.13, y + 0.2, -0.3, 0.12, STEEL)
      box(builder, f, 0, w - 0.04, y + 0.48, y + 0.5, -0.2, 0.12, STEEL)
      for (const d of [-0.2, 0.12]) box(builder, f, 0, w - 0.04, y + 0.55, y + 0.56, d - 0.005, d + 0.005, IRON)
      box(builder, f, w * 0.24, 0.12, y + 0.34, y + 0.355, 0.236, 0.24, BRIGHT_STEEL)
      for (const s of [-0.2, 0.2]) {
        box(builder, f, s, 0.07, y + 0.2, y + 0.3, -0.34, -0.24, BRIGHT_STEEL)
        leg(builder, f, [s, y + 0.2, -0.36], [s, y + 0.21, -0.5], 0.016, IRON)
      }
      const piles = [MILK, KRAFT, MILK, GLASSES[1], MILK, GLASSES[0], GLASSES[2], IRON]
      piles.forEach((c, k) => {
        const s = -w * 0.42 + (k * w * 0.84) / (piles.length - 1)
        for (let n = 0; n < (k < 4 ? 5 : 2); n++) put(builder, f, new THREE.CylinderGeometry(0.04, 0.031, k < 4 ? 0.04 : 0.075, 10), [s, y + 0.53 + n * (k < 4 ? 0.035 : 0.065), -0.03 + (k % 2) * 0.03], c)
      })
      lathe(builder, f, [[0.1, 0], [0.1, 0.03], [0.075, 0.06], [0.075, 0.33], [0.05, 0.36], [0.05, 0.4]], [mill, y, 0.02], IRON, 16)
      lathe(builder, f, [[0.077, 0.24], [0.077, 0.33]], [mill, y, 0.02], BRIGHT_STEEL, 16)
      lathe(builder, f, [[0.05, 0.4], [0.105, 0.52], [0.105, 0.56]], [mill, y, 0.02], rgb('#2c1810'), 16)
      disc(builder, f, 0.107, y + 0.56, y + 0.575, IRON, mill, 0.02)
    },
  },
  /** Boxes of thin wood with bags of sugar, and a glass with spoons. */
  baskets: {
    draw(builder, f, { y }) {
      for (const s of [-0.13, 0.13]) {
        oak(builder, f, [s - 0.11, s + 0.11], [y, y + 0.09], [-0.08, 0.08], rgb('#c79c63'))
        for (let k = 0; k < 6; k++) box(builder, f, s - 0.085 + k * 0.034, 0.012, y + 0.05, y + 0.12, -0.05, 0.05, k % 2 ? MILK : KRAFT)
      }
      lathe(builder, f, [[0.032, 0], [0.037, 0.1], [0.033, 0.1], [0.03, 0.02], [0, 0.02]], [0.33, y, 0], GLASSES[0])
      for (let k = 0; k < 5; k++) leg(builder, f, [0.33, y + 0.03, 0], [0.33 + Math.cos(k * 1.3) * 0.035, y + 0.18, Math.sin(k * 1.3) * 0.035], 0.004, IRON)
    },
  },
  /** Black rails below the ceiling with a long lamp. The round lamps are `lamps` of the room. */
  track: {
    draw(builder, f, { w, y, top }) {
      for (const d of [-0.45, 0.45]) box(builder, f, 0, w, y, y + 0.035, d - 0.018, d + 0.018, IRON)
      for (const s of [-w / 2, w / 2]) box(builder, f, s, 0.036, y, y + 0.035, -0.45, 0.45, IRON)
      for (const s of [-w * 0.35, w * 0.35]) for (const d of [-0.45, 0.45]) box(builder, f, s, 0.004, y, top, d - 0.002, d + 0.002, IRON)
      for (const [s, d] of [[-w * 0.3, -0.45], [w * 0.05, 0.45]]) {
        box(builder, f, s, 1.1, y - 0.075, y - 0.01, d - 0.03, d + 0.03, IRON)
        box(builder, f, s, 1.04, y - 0.08, y - 0.075, d - 0.02, d + 0.02, LONG_LAMP)
      }
    },
  },
}
