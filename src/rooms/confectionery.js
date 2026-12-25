import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { lettering } from '../landmarks/parts/lettering.js'
import { IRON, MILK } from './cafe.js'
import { COVER } from './covers.js'
import { placed } from './models.js'
import { box, disc, lathe, leg, lump, oak, plot, post, put, write } from './shapes.js'

const [GILT, OAK_TOP, OAK_FRONT, DARK_WOOD, LEATHER] = ['#b98f43', '#c4935a', '#b08250', '#3a2318', '#6e4a33'].map(rgb)
const [WHITE, STEEL, SHELF, CARD, GREY_CLOTH] = ['#cbc6bb', '#8d9193', '#6fa08c', '#e6e0d4', '#8b8880'].map(rgb)
const [FIR, BERRY] = [['#234a2e', '#1b3a25', '#2f5a38'].map(rgb), rgb('#a8302a')]
const SAUCERS = ['#c9c4ba', '#1d1c1c', '#c9632a', '#b5281f', '#22408f', '#c2b53a'].map(rgb)
const BOTTLES = ['#1d2a1c', '#3a1a14', '#7a5a20', '#23312e', '#8f9a92'].map(rgb)
const SPARK = [3.4, 2.4, 1.2]
const CASE_LAMP = [1.5, 1.42, 1.3]
/** What is in the case, as [the word on the card, the model, the colour of the simple form], for each kind of glass board. */
const SMALL = [['Marjakorv', 'tart', '#a81c28'], ['Vanillikook', 'mousse', '#e4d8c4'], ['Šokolaadikook', 'darkMousse', '#3a2016'], ['Mustikakook', 'lilacMousse', '#8d76a8'], ['Mangokook', 'orangeMousse', '#d9832f']]
const TRAYS = [['Šokolaadilõik', 'trayCake', '#6a4426'], ['Vaarikalõik', 'trayPink', '#cfa9a2'], ['Ploomilõik', 'trayPlum', '#7d2b33']]
const CAKES = [['Banoffe', 'cakeNut', '#b98a55'], ['Toorjuustukook', 'cakeCream', '#e4d8c4'], ['Kohupiimakook', 'cakeBerry', '#cfa9a2'], ['Šokolaaditort', 'cakeChocolate', '#3a2016'], ['Punane samet', 'cakeRed', '#8f1f26']]
const GIFTS = [['giftWhite', 0.2, 0.07], ['giftGrey', 0.24, 0.06], ['giftBlue', 0.16, 0.09]]

/** Steps of a round corner. */
const STEPS = 12
/** The line around a field with round corners. */
function around([s0, s1, y0, y1], r) {
  const turn = (s, y, from) => Array.from({ length: STEPS + 1 }, (_, k) => {
    const a = from - (k / STEPS) * (Math.PI / 2)
    return [s + Math.cos(a) * r, y + Math.sin(a) * r]
  })
  const top = [...turn(s0 + r, y1 - r, Math.PI), ...turn(s1 - r, y1 - r, Math.PI / 2)]
  const low = [...turn(s1 - r, y0 + r, 0), ...turn(s0 + r, y0 + r, -Math.PI / 2)]
  return [...top, ...low, top[0]]
}

/** A painted line on a wall. */
function stroke(builder, f, points, wide, d, colour) {
  for (let i = 1; i < points.length; i++) {
    const [[a, b], [p, q]] = [points[i - 1], points[i]]
    const long = Math.hypot(p - a, q - b)
    const [ds, dy] = [((b - q) / long) * (wide / 2), ((p - a) / long) * (wide / 2)]
    builder.poly([f.at(a - ds, b - dy, d), f.at(p - ds, q - dy, d), f.at(p + ds, q + dy, d), f.at(a + ds, b + dy, d)], [f.n[0], 0, f.n[1]], colour)
  }
}

const wood = (builder, draw) => {
  const before = builder.surface
  builder.surface = COVER.wood
  draw()
  builder.surface = before
}

/** Rows of a thing on a glass board, from the front to the back. Its model or a simple round form is at each place. */
function rows(builder, f, model, [s0, s1], ds, y, step, colour) {
  const count = Math.max(1, Math.floor((s1 - s0) / step))
  for (const [row, d] of ds.entries()) for (let n = 0; n < count; n++) {
    const at = [s0 + ((n + 0.5) * (s1 - s0)) / count, y, d]
    if (!placed(builder, f, model, at, model.startsWith('tray') ? 0 : n * 1.7 + row)) disc(builder, f, step * 0.42, y, y + 0.05, rgb(colour), at[0], d)
  }
}

/** A card with a word that leans on the front of the goods. */
function card(builder, f, word, [s, y, d]) {
  box(builder, f, s, 0.13, y + 0.004, y + 0.06, d, d + 0.003, CARD)
  write(builder, f, word, [s - 0.057, y + 0.022, d + 0.005], 0.028, 0.114)
}

/** The black frame, the steel foot, the lamps and the glass boards of a case. Returns the heights of the boards. */
function frame(builder, f, w, h, [back, front], posts) {
  const low = 0.46
  box(builder, f, 0, w - 0.04, 0, 0.06, back + 0.03, front - 0.04, IRON)
  box(builder, f, 0, w, 0.06, low - 0.02, back, front, STEEL.map((v) => v * 0.42))
  // The joints between the plates of steel.
  for (let k = 1; k < posts; k++) box(builder, f, -w / 2 + (k * w) / posts, 0.004, 0.07, low - 0.03, front, front + 0.0012, IRON)
  box(builder, f, 0, w, low - 0.02, low + 0.02, back, front, IRON)
  for (const d of [back + 0.016, front - 0.016]) box(builder, f, 0, w, h - 0.032, h, d - 0.016, d + 0.016, IRON)
  for (let k = 0; k <= posts; k++) {
    const s = -w / 2 + 0.016 + (k * (w - 0.032)) / posts
    for (const d of [back + 0.016, front - 0.016]) box(builder, f, s, 0.032, low + 0.02, h - 0.032, d - 0.016, d + 0.016, IRON)
    box(builder, f, s, 0.032, h - 0.032, h, back + 0.032, front - 0.032, IRON)
  }
  // Pale glass closes the case above. The sides stay open for the eye.
  box(builder, f, 0, w - 0.064, h - 0.012, h - 0.004, back + 0.032, front - 0.032, STEEL.map((v) => v * 0.55))
  box(builder, f, 0, w - 0.05, low + 0.02, low + 0.026, back + 0.03, front - 0.034, WHITE)
  const step = (h - 0.05 - low) / 4
  const boards = [low + 0.027, ...[1, 2, 3].map((k) => low + 0.02 + k * step)]
  boards.forEach((y, k) => {
    // The green edge of a glass board, and the lamp below the next one.
    if (k) {
      box(builder, f, 0, w - 0.05, y - 0.008, y, back + 0.06, front - 0.07, STEEL.map((v) => v * 0.9))
      box(builder, f, 0, w - 0.05, y - 0.009, y + 0.001, front - 0.07, front - 0.065, SHELF)
    }
    const above = (boards[k + 1] ?? h - 0.012) - 0.01
    box(builder, f, 0, w - 0.1, above - 0.007, above, front - 0.1, front - 0.082, CASE_LAMP)
  })
  return boards
}

function cup(builder, f, [s, y, d], colour) {
  lathe(builder, f, [[0.035, 0], [0.075, 0.008], [0.078, 0.012], [0.03, 0.008], [0, 0.008]], [s, y, d], WHITE, 18)
  lathe(builder, f, [[0.024, 0.01], [0.038, 0.035], [0.043, 0.07], [0.039, 0.07], [0.036, 0.058], [0, 0.058]], [s, y, d], colour, 16)
}

const chair = (name, seat, collider) => ({
  draw(builder, f) {
    if (!placed(builder, f, name)) seat(builder, f)
  },
  collider,
  block: [0.36, 0.47],
})

/** The parts of an old cafe with a long case of cakes. */
export const CONFECTIONERY = {
  /** A field of two painted lines on a wall. */
  fields: {
    draw(builder, f, { w, y, h, colour = '#8d7fa8' }) {
      for (const out of [0, 0.05]) stroke(builder, f, around([-w / 2 + 0.1 - out, w / 2 - 0.1 + out, y + 0.1 - out, y + h - 0.1 + out], 0.1 + out), 0.016, 0.006, rgb(colour))
    },
  },
  /** A long case of black steel and glass: small cakes above, cakes in pieces and whole cakes below, and buns with cards on top. */
  cakeCase: {
    draw(builder, f, { w, h = 1.36 }) {
      const [back, front] = [-0.38, 0.36]
      const parts = Math.max(1, Math.round(w / 0.88))
      const boards = frame(builder, f, w, h, [back, front], parts)
      const wide = (w - 0.03) / parts
      for (let k = 0; k < parts; k++) {
        const [from, to] = [-w / 2 + 0.015 + k * wide + 0.03, -w / 2 + 0.015 + (k + 1) * wide - 0.03]
        for (const [n, goods] of [SMALL, SMALL, TRAYS, CAKES].entries()) {
          const [y, count, ds, step] = [boards[3 - n], n < 2 ? 3 : 2, n < 2 ? [0.17, 0.06, -0.05, -0.16] : n === 2 ? [0.1, -0.16] : [0.09, -0.2], n < 2 ? 0.093 : 0.32]
          for (let i = 0; i < count; i++) {
            const [word, model, colour] = goods[(i + k * 2 + n * 3) % goods.length]
            const [a, b] = [from + ((to - from) * i) / count, from + ((to - from) * (i + 1)) / count]
            rows(builder, f, model, [a, b], ds, y + 0.001, step, colour)
            card(builder, f, word, [(a + b) / 2, y, front - 0.08])
          }
        }
      }
      // Trays with buns and pies. Their cards stand in front.
      const trays = Math.floor(w / 0.42)
      for (let n = 0; n < trays; n++) {
        const at = -w / 2 + ((n + 0.5) * w) / trays
        box(builder, f, at, 0.37, h, h + 0.012, -0.26, 0.1, n % 2 ? WHITE : IRON)
        for (let k = 0; k < 6; k++) {
          const place = [at - 0.115 + (k % 3) * 0.115, h + 0.012, -0.17 + Math.floor(k / 3) * 0.16]
          if (!placed(builder, f, ['puff', 'Kaneelirull', 'Moonirull', 'Croissant'][n % 4], place, n % 4 === 3 ? 0.2 : k * 2.1)) lump(builder, f, [0.05, 0.035, 0.05], [place[0], h + 0.045, place[2]], rgb('#b87a3e'))
        }
        card(builder, f, ['Tuuletasku', 'Kaneelirull', 'Moonirull', 'Croissant'][n % 4], [at, h, 0.16])
      }
    },
    collider: (f, { w }) => plot(f, w, -0.38, 0.36),
    block: [0, 1.36],
  },
  /** The same case with boxes of sweets. A stand with biscuits and dried flowers are on it. */
  giftCase: {
    draw(builder, f, { w, h = 1.36 }) {
      const [back, front] = [-0.36, 0.34]
      const boards = frame(builder, f, w, h, [back, front], 1)
      boards.forEach((y, k) => {
        for (const [n, d] of [0.12, -0.12].entries()) for (let i = 0; i < 3; i++) {
          const [model, wide, high] = GIFTS[(i + k + n) % 3]
          const s = (i - 1) * (w * 0.31)
          for (let up = 0; up < (n || (i + k) % 3 === 0 ? 2 : 1); up++) if (!placed(builder, f, model, [s, y + 0.001 + up * high, d], ((i + k + up) % 3 - 1) * 0.12)) box(builder, f, s, wide, y + up * high, y + (up + 1) * high - 0.003, d - 0.06, d + 0.06, CARD)
        }
      })
      placed(builder, f, 'cakeStand', [w * 0.18, h, -0.04])
      placed(builder, f, 'bouquet', [-w * 0.27, h, 0.02])
    },
    collider: (f, { w }) => plot(f, w, -0.36, 0.34),
    block: [0, 1.36],
  },
  /** The end of the counter: a front of oak below a pale board. */
  oakEnd: {
    draw(builder, f, { w, depth, h = 1.08 }) {
      box(builder, f, 0, w - 0.04, 0, 0.06, -depth / 2 + 0.02, depth / 2 - 0.03, IRON)
      oak(builder, f, [-w / 2, w / 2], [0.06, h - 0.035], [-depth / 2, depth / 2], OAK_FRONT)
      oak(builder, f, [-w / 2 - 0.02, w / 2], [h - 0.035, h], [-depth / 2, depth / 2 + 0.025], OAK_TOP)
      placed(builder, f, 'basket', [-w * 0.3, h, -depth * 0.22])
    },
    collider: (f, { w, depth }) => plot(f, w, -depth / 2, depth / 2),
    block: [0, 1.08],
  },
  /** The counter with the till: black above, with the name of the house, and oak below. */
  payDesk: {
    draw(builder, f, { w, h = 1, word }) {
      box(builder, f, 0, w - 0.04, 0, 0.06, -0.34, 0.3, IRON)
      oak(builder, f, [-w / 2, w / 2], [0.06, 0.46], [-0.36, 0.33], OAK_FRONT)
      box(builder, f, 0, w, 0.46, h - 0.035, -0.36, 0.33, rgb('#17181a'))
      oak(builder, f, [-w / 2, w / 2], [h - 0.035, h], [-0.38, 0.36], OAK_TOP)
      lettering(builder, f, word, { s: 0, y: 0.7, height: 0.2, width: w * 0.55, weight: 0.12, lean: 0.35, d: 0.332, depth: 0, colour: rgb('#b9c832'), sides: false })
    },
    collider: (f, { w }) => plot(f, w, -0.38, 0.36),
  },
  /** An open cupboard of dark wood on a wall, full of bottles. Black work lamps are fixed to its upper edge. */
  bottleShelf: {
    draw(builder, f, { w, y, h = 0.9, depth = 0.3 }) {
      const parts = Math.round(w / 0.6)
      box(builder, f, 0, w, y, y + h, 0, 0.012, DARK_WOOD.map((v) => v * 0.6))
      for (const up of [0, h / 2 - 0.0125, h - 0.025]) oak(builder, f, [-w / 2, w / 2], [y + up, y + up + 0.025], [0.012, depth], DARK_WOOD)
      for (let k = 0; k <= parts; k++) {
        const s = -w / 2 + 0.0125 + (k * (w - 0.025)) / parts
        oak(builder, f, [s - 0.0125, s + 0.0125], [y + 0.025, y + h - 0.025], [0.012, depth - 0.003], DARK_WOOD, 'y')
      }
      for (const [row, level] of [0.025, h / 2 + 0.0125].entries()) for (let n = 0, s = -w / 2 + 0.075; s < w / 2 - 0.05; n++, s += 0.088) {
        const place = ((s + w / 2) / (w / parts)) % 1
        if (place < 0.09 || place > 0.91 || (n * 5 + row * 3) % 13 === 6) continue
        const tall = 0.28 + ((n * 5 + row) % 4) * 0.017
        const d = 0.13 + (n % 2) * 0.05
        lathe(builder, f, [[0.034, 0], [0.036, 0.01], [0.036, tall * 0.58], [0.031, tall * 0.67], [0.014, tall * 0.78], [0.013, tall * 0.95], [0.0155, tall * 0.95], [0.0155, tall], [0, tall]], [s, y + level, d], BOTTLES[(n * 3 + row) % BOTTLES.length], 14)
        lathe(builder, f, [[0.0368, tall * 0.18], [0.0368, tall * 0.46]], [s, y + level, d], n % 3 ? CARD : GILT, 14)
      }
      for (const s of [-w * 0.36, -w * 0.08, w * 0.2, w * 0.4]) placed(builder, f, 'clipLamp', [s, y + h - 0.02, depth - 0.03], s * 0.25)
    },
  },
  /** Piles of plates in the colours of the house. */
  saucers: {
    draw(builder, f, { y, piles = 5 }) {
      for (let k = 0; k < piles; k++) for (let n = 0; n < 9 + ((k * 5) % 4); n++) {
        lathe(builder, f, [[0.045, 0], [0.09, 0.012], [0.09, 0.016], [0, 0.006]], [(k - (piles - 1) / 2) * 0.2, y + n * 0.013, (k % 2) * 0.03], SAUCERS[k < 2 ? k : (n * 3 + k) % SAUCERS.length], 20)
      }
    },
  },
  /** A landscape in a white frame: a field, low hills with a farm, and a sky. It copies no painting. */
  landscape: {
    draw(builder, f, { w, h, y }) {
      for (const [k, out, c] of [[0, 0.03, WHITE], [0.02, 0.045, CARD], [0.07, 0.05, WHITE]]) box(builder, f, 0, w - k * 2, y + k, y + h - k, 0, out, c)
      const [a, low, high] = [w / 2 - 0.095, y + 0.095, h - 0.19]
      const n = [f.n[0], 0, f.n[1]]
      const shape = (points, c, k) => builder.poly(points.map(([s, up]) => f.at(s * a, low + up * high, 0.054 + k * 0.0015)), n, rgb(c))
      shape([[-1, 0], [1, 0], [1, 1], [-1, 1]], '#8fa9b8', 0)
      for (const [k, [s, up, wide, c]] of [[-0.5, 0.86, 0.42, '#c9c6b8'], [0.35, 0.78, 0.5, '#d6cdb6'], [-0.1, 0.66, 0.6, '#b9c0bd'], [0.75, 0.9, 0.2, '#c4c3b8']].entries()) shape([[s - wide, up - 0.02], [s + wide * 0.8, up - 0.05], [s + wide * 0.6, up + 0.05], [s - wide * 0.5, up + 0.07]].map(([p, q]) => [Math.max(-1, Math.min(1, p)), q]), c, 1 + k * 0.4)
      shape([[-1, 0.2], [1, 0.2], [1, 0.5], [0.4, 0.58], [-0.2, 0.52], [-1, 0.56]], '#5f7358', 3)
      shape([[-1, 0], [1, 0], [1, 0.4], [0.1, 0.46], [-1, 0.42]], '#97945a', 4)
      shape([[-1, 0], [1, 0], [1, 0.14], [-0.3, 0.24], [-1, 0.2]], '#6f7a3e', 5)
      for (const [s, wide] of [[0.12, 0.13], [0.36, 0.09]]) {
        shape([[s - wide, 0.44], [s + wide, 0.44], [s + wide, 0.52], [s - wide, 0.52]], '#6e4a35', 5)
        shape([[s - wide * 1.1, 0.52], [s + wide * 1.1, 0.52], [s + wide * 0.8, 0.6], [s - wide * 0.8, 0.6]], '#4f4a45', 5.5)
      }
    },
  },
  /** Three framed photographs in grey. */
  photographs: {
    draw(builder, f, { y, w = 0.42, h = 0.58, count = 3 }) {
      for (let k = 0; k < count; k++) {
        const s = (k - (count - 1) / 2) * (w + 0.12)
        box(builder, f, s, w, y, y + h, 0, 0.02, IRON)
        box(builder, f, s, w - 0.03, y + 0.015, y + h - 0.015, 0.02, 0.023, rgb('#3a3937'))
        for (const [ds, up, wide, high, c] of [[-0.3, 0.55, 0.3, 0.7, '#75726c'], [0.24, 0.62, 0.36, 0.5, '#5a5853'], [0, 0.12, 0.9, 0.16, '#24221f']]) box(builder, f, s + ds * w * 0.8 * (k % 2 ? -1 : 1), w * wide, y + h * Math.max(0.05, up - high / 2), y + h * Math.min(0.94, up + high / 2), 0.023, 0.0245, rgb(c))
        lump(builder, f, [0.03, 0.045, 0.002], [s + (k - 1) * 0.05, y + h * 0.45, 0.0275], rgb('#a29d94'))
        box(builder, f, s + (k - 1) * 0.05, 0.12, y + h * 0.16, y + h * 0.38, 0.025, 0.0265, rgb('#8d887f'))
      }
    },
  },
  /** A square oak table on a black foot. */
  cafeTable: {
    draw(builder, f, { side = 0.7, h = 0.75, cups = 0, slice, twig }) {
      if (!placed(builder, f, 'cafeTable')) {
        wood(builder, () => box(builder, f, 0, side, h - 0.03, h, -side / 2, side / 2, OAK_TOP))
        disc(builder, f, 0.035, 0.02, h - 0.03, IRON)
        box(builder, f, 0, 0.42, 0, 0.02, -0.21, 0.21, IRON)
      }
      for (let k = 0; k < cups; k++) cup(builder, f, [(k % 2 ? 1 : -1) * side * 0.3, h, (k % 2 ? 1 : -1) * 0.07], k % 2 ? IRON : MILK)
      if (slice) {
        lathe(builder, f, [[0.05, 0], [0.095, 0.01], [0.095, 0.014], [0, 0.006]], [side * 0.26, h, -0.17], WHITE, 22)
        if (!placed(builder, f, 'cakeSlice', [side * 0.26, h + 0.007, -0.17], 0.8)) box(builder, f, side * 0.26, 0.1, h + 0.007, h + 0.07, -0.2, -0.14, rgb('#cfa9a2'))
      }
      if (!twig) return
      for (let k = 0; k < 9; k++) lump(builder, f, k % 4 ? [0.034, 0.014, 0.026] : [0.014, 0.014], [Math.cos(k * 0.7) * 0.055, h + 0.014, 0.02 + Math.sin(k * 0.7) * 0.055], k % 4 ? FIR[k % 3] : BERRY)
      disc(builder, f, 0.024, h, h + 0.07, MILK, 0, 0.02)
      lump(builder, f, [0.005, 0.012], [0, h + 0.088, 0.02], SPARK)
    },
    collider: (f, { side = 0.7 }) => plot(f, side, -side / 2, side / 2),
    block: [0.71, 0.75],
  },
  /** A round shell of grey cloth on four thin black legs. */
  shellChair: chair('shellChair', (builder, f) => {
    box(builder, f, 0, 0.46, 0.38, 0.47, -0.2, 0.24, GREY_CLOTH)
    box(builder, f, 0, 0.4, 0.47, 0.84, -0.27, -0.21, GREY_CLOTH)
    for (const s of [-1, 1]) for (const d of [-1, 1]) leg(builder, f, [s * 0.2, 0, d * 0.21 + 0.01], [s * 0.13, 0.4, d * 0.13], 0.013, IRON)
  }, (f) => post(f, 0.23)),
  /** A straight chair of dark wood with arms and brown leather. */
  leatherChair: chair('leatherChair', (builder, f) => {
    box(builder, f, 0, 0.44, 0.37, 0.47, -0.2, 0.23, LEATHER)
    box(builder, f, 0, 0.44, 0.47, 0.92, -0.25, -0.2, LEATHER)
    for (const s of [-0.2, 0.2]) for (const d of [-0.22, 0.2]) box(builder, f, s, 0.035, 0, 0.38, d - 0.018, d + 0.018, DARK_WOOD)
    for (const s of [-0.25, 0.25]) {
      box(builder, f, s, 0.04, 0.63, 0.66, -0.22, 0.2, DARK_WOOD)
      box(builder, f, s, 0.035, 0, 0.63, 0.16, 0.2, DARK_WOOD)
    }
  }, (f) => post(f, 0.26)),
  /** A black chair of bent wood with a round seat. */
  bentChair: chair('bentChair', (builder, f) => {
    disc(builder, f, 0.2, 0.435, 0.468, IRON)
    box(builder, f, 0, 0.4, 0.5, 0.926, -0.26, -0.235, IRON)
    for (const s of [-1, 1]) for (const d of [-0.235, 0.2]) leg(builder, f, [s * 0.2, 0, d], [s * 0.14, 0.44, d * 0.7], 0.015, IRON)
  }, (f) => post(f, 0.21)),
  /** Strings with small lamps that hang in a window. */
  lightStrings: {
    draw(builder, f, { w, y, h }) {
      const count = Math.round(w / 0.16)
      for (let k = 0; k < count; k++) {
        const s = -w / 2 + ((k + 0.5) * w) / count
        const long = h * (0.8 + ((k * 3) % 4) * 0.06)
        box(builder, f, s, 0.003, y - long, y, 0, 0.003, IRON)
        for (let n = 1; n * 0.17 < long; n++) box(builder, f, s, 0.011, y - n * 0.17 - (k % 2) * 0.08, y - n * 0.17 - (k % 2) * 0.08 + 0.014, -0.004, 0.007, SPARK)
      }
    },
  },
}
