import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { lettering } from '../landmarks/parts/lettering.js'
import { IRON, MILK } from './cafe.js'
import { COVER } from './covers.js'
import { placed } from './models.js'
import { box, disc, lathe, leg, lump, plot, post, put, write } from './shapes.js'
import { sheet } from './sheet.js'

const [LINE, GILT, DARK_GILT, OLIVE, OLIVE_RAIL] = ['#6f5f4a', '#b98f43', '#7d5c26', '#6d6654', '#575142'].map(rgb)
const [OAK, OAK_TOP, DARK_WOOD, BLACK_WOOD] = ['#a87a48', '#c4935a', '#3a2318', '#231610'].map(rgb)
const [WHITE, CREAM, STEEL, SHELF, CARD] = ['#cbc6bb', '#dfd2b8', '#8d9193', '#6fa08c', '#e6e0d4'].map(rgb)
const [GREY_CLOTH, VELVET, CURTAIN] = ['#8b8880', '#857b70', '#c9bda4'].map(rgb)
const [FIR, BERRY] = [['#234a2e', '#1b3a25', '#2f5a38'].map(rgb), rgb('#a8302a')]
const GRASS = ['#4f7a3a', '#3f6a34', '#5f8a44'].map(rgb)
const SAUCERS = ['#c9c4ba', '#1d1c1c', '#c9632a', '#b5281f', '#22408f', '#c2b53a'].map(rgb)
const BOTTLES = ['#1d2a1c', '#3a1a14', '#7a5a20', '#23312e', '#8f9a92'].map(rgb)
const SPARK = [3.4, 2.4, 1.2]
const CASE_LAMP = [1.5, 1.35, 1.12]
/** The simple forms of the cakes, for a page without models. */
const CAKES = { cakeCream: '#e4d8c4', cakeBerry: '#cfa9a2', cakeChocolate: '#3a2016', cakeNut: '#b98a55', cakeRed: '#8f1f26' }

/** Steps of a round corner. */
const STEPS = 12
/** The line around an opening or a field with round corners: up, over and down, and with `closed` back to its start. */
function around([s0, s1, y0, y1], r, closed) {
  const turn = (s, y, from) => Array.from({ length: STEPS + 1 }, (_, k) => {
    const a = from - (k / STEPS) * (Math.PI / 2)
    return [s + Math.cos(a) * r, y + Math.sin(a) * r]
  })
  const top = [...turn(s0 + r, y1 - r, Math.PI), ...turn(s1 - r, y1 - r, Math.PI / 2)]
  if (!closed) return [[s0, y0], ...top, [s1, y0]]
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

/** Two brown lines beside each other. `field` is the inner one. */
function twoLines(builder, f, [s0, s1, y0, y1], r, d, closed = true) {
  for (const out of [0, 0.045]) stroke(builder, f, around([s0 - out, s1 + out, closed ? y0 - out : y0, y1 + out], r + out, closed), 0.014, d, LINE)
}

const wood = (builder, draw) => {
  const before = builder.surface
  builder.surface = COVER.wood
  draw()
  builder.surface = before
}

/** A cake on a silver plate. */
function cake(builder, f, name, at, turn) {
  if (placed(builder, f, name, at, turn)) return
  disc(builder, f, 0.15, at[1], at[1] + 0.012, STEEL, at[0], at[2])
  disc(builder, f, 0.13, at[1] + 0.012, at[1] + 0.09, rgb(CAKES[name]), at[0], at[2])
}

/** Long thin leaves in a pot of brass. */
function grass(builder, f, [s, y, d], size = 1) {
  lathe(builder, f, [[0.042, 0], [0.05, 0.09], [0.046, 0.09], [0.044, 0.075], [0, 0.075]].map((p) => p.map((v) => v * size)), [s, y, d], GILT, 18)
  for (let k = 0; k < 26; k++) {
    const [turn, out, up] = [k * 2.4, (0.03 + ((k * 7) % 6) * 0.011) * size, (0.15 + ((k * 5) % 7) * 0.011) * size]
    leg(builder, f, [s + Math.cos(turn) * out * 0.3, y + 0.07 * size, d + Math.sin(turn) * out * 0.3], [s + Math.cos(turn) * out, y + up, d + Math.sin(turn) * out], 0.004 * size, GRASS[k % 3])
  }
}

function cup(builder, f, [s, y, d], colour) {
  lathe(builder, f, [[0.035, 0], [0.075, 0.008], [0.078, 0.012], [0.03, 0.008], [0, 0.008]], [s, y, d], WHITE, 18)
  lathe(builder, f, [[0.024, 0.01], [0.038, 0.035], [0.043, 0.07], [0.039, 0.07], [0.036, 0.058], [0, 0.058]], [s, y, d], colour, 16)
}

const chair = (name, seat, collider) => ({
  draw(builder, f, { arms }) {
    if (placed(builder, f, arms ? `${name}Arms` : name)) return
    seat(builder, f, arms)
  },
  collider,
  block: [0.36, 0.47],
})

/** The parts of an old cafe with a long case of cakes: painted lines on pale walls, gilt frames, curtains, and chairs with cloth. */
export const CONFECTIONERY = {
  /** The wall above an opening `w` with round upper corners, and the lines around it on both sides. It is `h` high, and the opening ends at `top`. */
  portal: {
    draw(builder, f, { w, thick, h, top, corner = 0.5 }) {
      const line = around([-w / 2, w / 2, top - corner, top], corner).slice(1, -1)
      const before = builder.surface
      builder.surface = COVER.plaster
      const last = line.length - 1
      // Each side is one sheet, because the light of separate pieces would show their edges.
      for (const k of [1, -1]) sheet(builder, last, 1, {
        at: (i, j) => { const [s, y] = line[Math.floor(i * last + 0.5)]; return f.at(s, y + (h - y) * j, (k * thick) / 2) },
        uv: (i, j) => { const [s, y] = line[Math.floor(i * last + 0.5)]; return [s, y + (h - y) * j] },
        n: [f.n[0] * k, 0, f.n[1] * k],
      }, CREAM)
      // The lower side of the wall.
      const far = line.reduce((out, p, i) => [...out, i ? out[i - 1] + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0], [])
      sheet(builder, last, 1, {
        at: (i, j) => f.at(...line[Math.round(i * last)], (j - 0.5) * thick),
        uv: (i, j) => [far[Math.round(i * last)], j * thick],
        n: [0, -1, 0],
        isFlat: false,
      }, CREAM)
      builder.surface = before
      const back = { ...f, n: f.n.map((v) => -v), at: (s, y, d) => f.at(s, y, -d) }
      for (const face of [f, back]) twoLines(builder, face, [-w / 2 - 0.09, w / 2 + 0.09, 0.02, top + 0.09], corner + 0.09, thick / 2 + 0.006, false)
    },
  },
  /** Fields of two brown lines on a wall, beside each other. */
  fields: {
    draw(builder, f, { w, y, h, count = 1 }) {
      const wide = w / count
      for (let k = 0; k < count; k++) twoLines(builder, f, [-w / 2 + k * wide + 0.12, -w / 2 + (k + 1) * wide - 0.12, y + 0.05, y + h - 0.05], 0.16, 0.006)
    },
  },
  /** The dark lower part of a wall with a rail. */
  wainscot: {
    draw(builder, f, { w, h = 0.95 }) {
      box(builder, f, 0, w, 0, h - 0.07, 0, 0.012, OLIVE)
      box(builder, f, 0, w, h - 0.07, h, 0, 0.035, OLIVE_RAIL)
      box(builder, f, 0, w, 0, 0.12, 0, 0.025, OLIVE_RAIL)
    },
  },
  /** White mouldings between a wall and the ceiling, which is at the height `y`. */
  cornice: {
    draw(builder, f, { w, y }) {
      // Only the sides that are visible, because a hidden part would leave dark places in the computed light.
      const line = [[0, -0.13], [0.04, -0.13], [0.04, -0.075], [0.085, -0.075], [0.085, -0.035], [0.13, -0.035], [0.13, -0.002]]
      line.slice(1).forEach(([d, up], i) => {
        const [e, low] = line[i]
        const n = up === low ? [0, -1, 0] : [f.n[0], 0, f.n[1]]
        builder.poly([f.at(-w / 2, y + low, e), f.at(w / 2, y + low, e), f.at(w / 2, y + up, d), f.at(-w / 2, y + up, d)], n, WHITE)
      })
    },
  },
  /** A darker field on the ceiling in a white frame. */
  ceilingField: {
    draw(builder, f, { w, long, y }) {
      box(builder, f, 0, w, y - 0.008, y - 0.002, -long / 2, long / 2, rgb('#b9a476'))
      for (const k of [-1, 1]) {
        box(builder, f, (k * w) / 2, 0.09, y - 0.035, y - 0.002, -long / 2 - 0.045, long / 2 + 0.045, WHITE)
        box(builder, f, 0, w, y - 0.035, y - 0.002, (k * long) / 2 - 0.045, (k * long) / 2 + 0.045, WHITE)
      }
    },
  },
  /** A long case of black steel and glass with cakes on three levels, and buns on top. `goods` has the words on the cards and the models. */
  cakeCase: {
    draw(builder, f, { w, h = 1.3, goods }) {
      const [s, back, front] = [w / 2, -0.38, 0.36]
      box(builder, f, 0, w - 0.06, 0, 0.1, back + 0.04, front - 0.06, IRON)
      box(builder, f, 0, w, 0.1, 0.36, back, front, STEEL.map((v) => v * 0.35))
      box(builder, f, 0, w, h - 0.035, h, back, front, IRON)
      const posts = Math.max(1, Math.round(w / 1.35))
      for (let k = 0; k <= posts; k++) for (const d of [back + 0.015, front - 0.015]) box(builder, f, -s + 0.015 + (k * (w - 0.03)) / posts, 0.03, 0.36, h - 0.035, d - 0.015, d + 0.015, IRON)
      const levels = [0.36, 0.67, 0.96]
      const count = Math.floor((w - 0.12) / 0.33)
      levels.forEach((y, row) => {
        // The green edge of a glass board, and the lamp below it.
        if (row) {
          box(builder, f, 0, w - 0.06, y - 0.01, y, back + 0.05, front - 0.05, STEEL.map((v) => v * 0.8))
          box(builder, f, 0, w - 0.06, y - 0.012, y + 0.002, front - 0.05, front - 0.044, SHELF)
        }
        box(builder, f, 0, w - 0.1, (levels[row + 1] ?? h - 0.03) - 0.022, (levels[row + 1] ?? h - 0.03) - 0.014, front - 0.085, front - 0.06, CASE_LAMP)
        for (let n = 0; n < count; n++) {
          const [word, name] = goods[(n * 2 + row * 3) % goods.length]
          const at = -s + 0.06 + ((n + 0.5) * (w - 0.12)) / count
          for (const [k, d] of [-0.18, 0.13].entries()) cake(builder, f, k ? name : goods[(n + row + 1) % goods.length][1], [at, y + 0.002, d], n * 1.7 + row + k)
          box(builder, f, at, 0.15, y + 0.012, y + 0.075, front - 0.045, front - 0.041, CARD)
          write(builder, f, word, [at - 0.065, y + 0.034, front - 0.039], 0.034, 0.13)
        }
      })
      // Trays with buns.
      const trays = Math.floor(w / 0.62)
      for (let n = 0; n < trays; n++) {
        const at = -s + ((n + 0.5) * w) / trays
        box(builder, f, at, 0.54, h, h + 0.015, -0.3, 0.12, n % 2 ? OAK : IRON)
        for (let k = 0; k < 8; k++) {
          const place = [at - 0.19 + (k % 4) * 0.125, h + 0.015, -0.2 + Math.floor(k / 4) * 0.19]
          if (!placed(builder, f, n % 2 ? 'Kaneelirull' : 'puff', place, k * 2.1)) lump(builder, f, [0.05, 0.035, 0.05], [place[0], h + 0.045, place[2]], rgb('#b87a3e'))
        }
      }
    },
    collider: (f, { w }) => plot(f, w, -0.38, 0.36),
  },
  /** The black end of the counter, with an oak top and the name of the house. */
  payDesk: {
    draw(builder, f, { w, h = 1, word }) {
      box(builder, f, 0, w, 0, h - 0.04, -0.36, 0.33, rgb('#20211d'))
      wood(builder, () => box(builder, f, 0, w + 0.03, h - 0.04, h, -0.38, 0.37, OAK_TOP))
      lettering(builder, f, word, { s: 0, y: 0.55, height: 0.13, width: w * 0.62, weight: 0.12, lean: 0.25, d: 0.332, depth: 0, colour: GILT, sides: false })
    },
    collider: (f, { w }) => plot(f, w, -0.38, 0.37),
  },
  /** Two boards on a wall with bottles, and black cups on hooks below. */
  bottles: {
    draw(builder, f, { w, y }) {
      for (const [row, level] of [0, 0.42].entries()) {
        wood(builder, () => box(builder, f, 0, w, y + level, y + level + 0.03, 0, 0.26, OAK))
        for (let n = 0, s = -w / 2 + 0.09; s < w / 2 - 0.05; n++, s += 0.105) {
          if ((n + row * 4) % 9 === 6) continue
          const tall = 0.27 + ((n * 5 + row) % 4) * 0.018
          lathe(builder, f, [[0.034, 0], [0.036, 0.01], [0.036, tall * 0.6], [0.013, tall * 0.78], [0.014, tall], [0, tall]], [s, y + level + 0.03, 0.13], BOTTLES[(n * 3 + row) % BOTTLES.length], 12)
          lathe(builder, f, [[0.037, tall * 0.2], [0.037, tall * 0.48]], [s, y + level + 0.03, 0.13], n % 3 ? CARD : GILT, 12)
        }
      }
      for (let s = -w / 2 + 0.12; s < w / 2 - 0.05; s += 0.14) lathe(builder, f, [[0.022, 0], [0.036, 0.03], [0.04, 0.065], [0.036, 0.065], [0, 0.02]], [s, y - 0.085, 0.13], IRON, 12)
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
  /** A mirror in a gilt frame with cut corners. The room in it is a soft picture. */
  cutMirror: {
    draw(builder, f, { w = 0.46, h = 0.62, y }) {
      const ring = (k, d) => {
        const [a, b, c] = [w / 2 - k, h / 2 - k, 0.09]
        return [[-a + c, -b], [a - c, -b], [a - c, -b + c * 0.6], [a, -b + c], [a, b - c], [a - c, b - c * 0.6], [a - c, b], [-a + c, b], [-a + c, b - c * 0.6], [-a, b - c], [-a, -b + c], [-a + c, -b + c * 0.6]].map(([s, up]) => f.at(s, y + h / 2 + up, d))
      }
      const n = [f.n[0], 0, f.n[1]]
      builder.concave(ring(0, 0.03), n, GILT)
      const [out, wall] = [ring(0, 0.03), ring(0, 0)]
      out.forEach((p, i) => {
        const j = (i + 1) % out.length
        const [dx, dy, dz] = [0, 1, 2].map((k) => (p[k] + out[j][k]) / 2 - f.at(0, y + h / 2, 0.03)[k])
        const long = Math.hypot(dx, dy, dz)
        builder.poly([wall[i], wall[j], out[j], p], [dx / long, dy / long, dz / long], DARK_GILT)
      })
      builder.concave(ring(0.028, 0.034), n, rgb('#a39a88'))
      // The dark lower part of the room.
      builder.poly([[-w / 2 + 0.13, 0.05], [w / 2 - 0.13, 0.05], [w / 2 - 0.13, h * 0.4], [-w / 2 + 0.13, h * 0.4]].map(([s, up]) => f.at(s, y + up, 0.038)), n, rgb('#6f6858'))
    },
  },
  /** A landscape in a wide gilt frame: a field, low hills with a farm, and a sky. It copies no painting. */
  landscape: {
    draw(builder, f, { w, h, y }) {
      for (const [k, out, c] of [[0, 0.03, DARK_GILT], [0.025, 0.05, GILT], [0.075, 0.035, DARK_GILT]]) box(builder, f, 0, w - k * 2, y + k, y + h - k, 0, out, c)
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
  /** A curtain that is tied to the side `side`, -1 for the left and 1 for the right one. */
  curtain: {
    draw(builder, f, { h, w = 0.62, side }) {
      const tie = 0.34
      const at = (i, j) => {
        // It is narrow where it is tied and falls straight below.
        const up = 1 - j
        const pull = up > tie ? 1 - 0.72 * (1 - (up - tie) / (1 - tie)) ** 1.6 : 0.28 + 0.12 * (1 - up / tie) ** 0.7
        const wide = w * pull
        return [side * (w / 2 - wide * i), up * h, Math.sin(i * Math.PI * 9) * 0.035 * (0.45 + 0.55 * pull)]
      }
      for (const [k, d] of [[1, 0.004], [-1, -0.004]]) sheet(builder, 54, 16, { at: (i, j) => { const [s, y, out] = at(i, j); return f.at(s, y, out + d) }, uv: (i, j) => [i * w, j * h], n: [f.n[0] * k, 0, f.n[1] * k], isFlat: false }, CURTAIN)
      put(builder, f, new THREE.TorusGeometry(w * 0.13, 0.014, 6, 16).rotateX(Math.PI / 2).scale(1, 1, 0.6), [side * (w / 2 - w * 0.14), h * tie, 0], GILT)
    },
  },
  /** A low cupboard of dark carved wood, with a plant with large leaves. */
  sideboard: {
    draw(builder, f, { w, h = 0.95, depth = 0.44 }) {
      wood(builder, () => {
        box(builder, f, 0, w - 0.06, 0.06, h - 0.05, 0, depth - 0.03, BLACK_WOOD)
        box(builder, f, 0, w, h - 0.05, h, 0, depth, DARK_WOOD)
        box(builder, f, 0, w, 0, 0.08, 0, depth, DARK_WOOD)
        for (const s of [-w / 4, w / 4]) {
          box(builder, f, s, w / 2 - 0.1, 0.13, h - 0.24, depth - 0.03, depth - 0.018, DARK_WOOD)
          box(builder, f, s, w / 2 - 0.2, 0.18, h - 0.29, depth - 0.018, depth - 0.008, BLACK_WOOD)
          box(builder, f, s, w / 2 - 0.1, h - 0.2, h - 0.08, depth - 0.03, depth - 0.018, DARK_WOOD)
          lump(builder, f, [0.014, 0.014], [s, h - 0.14, depth - 0.008], GILT)
        }
      })
      lathe(builder, f, [[0.09, 0], [0.12, 0.16], [0.112, 0.16], [0.1, 0.13], [0, 0.13]], [0, h, depth / 2], WHITE, 20)
      for (let k = 0; k < 13; k++) {
        const [turn, out, up] = [k * 2.4, 0.13 + ((k * 5) % 4) * 0.035, 0.26 + ((k * 3) % 6) * 0.055]
        const end = [Math.cos(turn) * out * 1.25, h + up, depth / 2 + Math.sin(turn) * out * 0.7]
        leg(builder, f, [0, h + 0.13, depth / 2], end, 0.005, GRASS[1])
        const leaf = new THREE.SphereGeometry(1, 10, 6).scale(0.13, 0.008, 0.06).rotateZ(0.35).rotateY(-turn)
        put(builder, f, leaf, [end[0] * 1.2, end[1], end[2] + Math.sin(turn) * 0.03], GRASS[k % 2])
      }
    },
    collider: (f, { w, depth = 0.44 }) => plot(f, w, 0, depth),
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
    draw(builder, f, { side = 0.7, h = 0.75, cups = 0, slice, plant, twig }) {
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
      if (plant) grass(builder, f, [0, h, twig ? -0.16 : 0])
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
  /** A straight chair of dark wood with velvet. Some have `arms`. */
  velvetChair: chair('velvetChair', (builder, f, arms) => {
    box(builder, f, 0, 0.44, 0.37, 0.47, -0.2, 0.23, VELVET)
    box(builder, f, 0, 0.44, 0.47, 0.92, -0.25, -0.2, VELVET)
    for (const s of [-0.2, 0.2]) for (const d of [-0.22, 0.2]) box(builder, f, s, 0.035, 0, 0.38, d - 0.018, d + 0.018, DARK_WOOD)
    if (arms) for (const s of [-0.25, 0.25]) {
      box(builder, f, s, 0.04, 0.63, 0.66, -0.22, 0.2, DARK_WOOD)
      box(builder, f, s, 0.035, 0, 0.63, 0.16, 0.2, DARK_WOOD)
    }
  }, (f, { arms }) => post(f, arms ? 0.26 : 0.23)),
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
