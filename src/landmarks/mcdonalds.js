import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { columnAt, face, flatRoof, footing } from './parts/building.js'
import { fromLeft, within } from './parts/frames.js'
import { lettering } from './parts/lettering.js'
import { ribbon } from './parts/ribbon.js'
import { disc } from './parts/shapes.js'
import { STREET } from './parts/streetFont.js'

// Drive-in restaurant beside the petrol station. Fronts, terrace and sign are from street photos of 2020 to 2024,
// and the evening photo of 2026 shows which signs are lit. The end away from Turu street is a guess.
export const ids = [720411]

const TOP = 4.9
/** The steep false roof, as [metres in front of the wall, height]. It bends outwards at its foot. */
const EAVE = [[1.25, 2.85], [0.62, 3.35], [0.3, 4.1], [0.12, 5.6]]
/** Middle of the tall sign, and three flagpoles beside it. The island with them lies between the lane and Turu street. */
export const PYLON = [554.6, 400.6]
export const FLAGS = [[556.3, 402.2], [557.9, 403.7], [560, 405.4]]
const BUSHES = [[555.6, 402.6], [557, 403.9], [558.8, 405.4], [561.3, 407.2], [562.6, 408.3]]
const TURU = [0.7, 0.714]
const TERRACE = { s0: 4.2, s1: 26.8, d0: 1.5, d1: 4.4 }

const WOOD = rgb('#8a4a30')
const CLADDING = rgb('#a5623c')
const BACKING = rgb('#1b211e')
const PANEL = rgb('#2f3436')
const STONE = rgb('#aaa59a')
const FRAME = rgb('#d8d8d4')
const DARK = rgb('#202426')
const POST = rgb('#5d2a20')
const STEEL = rgb('#a9acac')
const GREEN = rgb('#1f4a35')
const THUJA = rgb('#26382a')
const GOLD = [1.35, 0.78, 0.03]
const WHITE = [1.1, 1.1, 1.05]

const arch = (x) => Array.from({ length: 11 }, (_, k) => {
  const a = Math.PI * (1 - k / 10)
  return [x + Math.cos(a) * 0.21, Math.sin(a) ** 0.8]
})
const ARCHES = { M: [0.92, arch(0.21), arch(0.71)] }

const placeOf = (wall, s, d) => {
  const [x, , z] = wall.at(s, 0, d)
  return [x, z]
}
const outline = (wall, s0, s1, d0, d1) => [[s0, d0], [s1, d0], [s1, d1], [s0, d1]].map(([s, d]) => placeOf(wall, s, d))

export const keepOut = ({ ring }) => {
  const street = fromLeft(wallOf(ring, 2))
  return [ring, outline(street, TERRACE.s0, TERRACE.s1, 0, TERRACE.d1), ...[PYLON, ...FLAGS, ...BUSHES].map(([x, z]) => [[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]])].map((plot) => ({ ring: plot, height: TOP }))
}

export function build(ctx, site) {
  const { far, ring, ground } = site
  const random = rng(ids[0])
  const { base, low } = footing(site)
  const y = (h) => base + h
  const [lot, back, street, end] = ring.map((_, i) => fromLeft(wallOf(ring, i)))
  ctx.colliders.push({ ring })

  for (const wall of [lot, back, street, end]) face(ctx.plaster, wall, 0, wall.length, low - 0.3, y(TOP), CLADDING)
  flatRoof(ctx, ring, y(TOP - 0.2), PANEL, { rim: 0.25, over: 0.02 })
  streetSide()
  turuEnd()
  lotSide()
  backEnd()
  terrace()
  pylon()
  FLAGS.forEach(flag)
  for (const [x, z] of BUSHES) bush(x, z)

  /** Glass between posts of wood, with a dark foot. */
  function windows(wall, s0, s1, lit = 0.95) {
    face(ctx.plaster, wall, s0, s1, y(-0.05), y(0.45), DARK, 0.03)
    ribbon(ctx, wall, { s0, s1, y0: y(0.45), top: y(2.75), bay: 1.5, d: 0.03, random, shelves: false, lit, levels: [0.75, 1], run: 6, colour: DARK, far })
  }

  function steep(wall, s0, s1, builder, colour, lift = 0) {
    for (let k = 1; k < EAVE.length; k++) {
      const [[d0, h0], [d1, h1]] = [EAVE[k - 1], EAVE[k]]
      const slope = (d0 - d1) / (h1 - h0)
      builder.poly([[s0, h0, d0], [s1, h0, d0], [s1, h1, d1], [s0, h1, d1]].map(([s, h, d]) => wall.at(s, y(h), d + lift)), [wall.n[0], slope, wall.n[1]], colour)
    }
  }

  /** Closes a piece of the false roof at its two ends, below and behind. */
  function sides(wall, s0, s1, colour) {
    const profile = [[0, EAVE[0][1]], ...EAVE, [0, EAVE.at(-1)[1]]]
    for (const [s, way] of [[s0, -1], [s1, 1]]) ctx.plaster.poly(profile.map(([d, h]) => wall.at(s, y(h), d)), [wall.r[0] * way, 0, wall.r[1] * way], colour)
    const [out, h] = EAVE[0]
    ctx.plaster.poly([[s0, 0], [s1, 0], [s1, out], [s0, out]].map(([s, d]) => wall.at(s, y(h), d)), [0, -1, 0], colour)
    ctx.plaster.poly([[s0, TOP - 0.3], [s1, TOP - 0.3], [s1, EAVE.at(-1)[1]], [s0, EAVE.at(-1)[1]]].map(([s, v]) => wall.at(s, y(v), 0)), [-wall.n[0], 0, -wall.n[1]], colour)
    const [last, top] = EAVE.at(-1)
    ctx.snow.poly([[s0, 0], [s1, 0], [s1, last + 0.05], [s0, last + 0.05]].map(([s, d]) => wall.at(s, y(top), d)), [0, 1, 0], SNOW)
  }

  /** Boards of wood with gaps between them, on a dark back. */
  function boards(wall, s0, s1) {
    steep(wall, s0, s1, ctx.plaster, far ? WOOD : BACKING)
    sides(wall, s0, s1, BACKING)
    if (far) return
    for (let k = 1; k < EAVE.length; k++) {
      const [[d0, h0], [d1, h1]] = [EAVE[k - 1], EAVE[k]]
      const count = Math.round(Math.hypot(d1 - d0, h1 - h0) / 0.2)
      const at = (t) => [d0 + (d1 - d0) * t, h0 + (h1 - h0) * t]
      for (let i = 0; i < count; i++) {
        const [[da, ha], [db, hb]] = [at(i / count), at((i + 0.62) / count)]
        ctx.plaster.poly([[s0, ha, da], [s1, ha, da], [s1, hb, db], [s0, hb, db]].map(([s, h, d]) => wall.at(s, y(h), d + 0.05)), [wall.n[0], (d0 - d1) / (h1 - h0), wall.n[1]], WOOD)
      }
    }
    for (let s = s0 + 0.05; s <= s1; s += (s1 - s0 - 0.1) / Math.round((s1 - s0) / 2.2)) steep(wall, s - 0.04, s + 0.04, ctx.plaster, WOOD, 0.09)
  }

  function panels(wall, s0, s1) {
    steep(wall, s0, s1, ctx.plaster, PANEL)
    sides(wall, s0, s1, PANEL)
  }

  /** White frame that leans like the roof, with the lit arches in it. */
  function gate(wall, s) {
    const [a, b] = [s - 1.05, s + 1.05]
    steep(wall, a, b, ctx.plaster, FRAME, 0.12)
    sides(wall, a, b, FRAME)
    steep(wall, a + 0.35, b - 0.35, ctx.plaster, BACKING, 0.14)
    golden(wall, s, y(3.95), 1.15, 0.42)
  }

  function golden(wall, s, h, size, d, builder = ctx.glow) {
    lettering(builder, wall, 'M', { s, y: h, height: size, width: size * 1.14, weight: 0.17, d, depth: 0.1, colour: GOLD, font: ARCHES, sides: !far })
  }

  function name(wall, text, s, h, width, height, d = 0.42) {
    lettering(ctx.glow, wall, text, { s, y: y(h), height, width, weight: 0.2, d, depth: 0.08, colour: WHITE, font: STREET, sides: false })
  }

  function eaveLight(wall, ...places) {
    for (const s of places) ctx.field.add(...wall.at(s, y(2.5), 1), '#ffd9a4', 12, 9)
  }

  /** Block of pale stone at the corner of Turu and Väike-Turu streets. */
  function streetSide() {
    ctx.plaster.box(street, -0.12, 1.3, low - 0.3, y(5.15), 0, 0.12, STONE)
    windows(street, 2, 10.8)
    windows(street, 14, 21.4)
    windows(street, 23, 26.6)
    boards(street, 1.9, 11.4)
    gate(street, 12.5)
    panels(street, 13.6, 22)
    boards(street, 22, 27.6)
    name(street, 'McCafé', 7.6, 4.3, 2.7, 0.72)
    name(street, "McDonald's", 17.8, 4.15, 4, 0.72)
    // A door of glass between the two rows of windows.
    ctx.metal.box(street, 11.6, 13.4, y(0), y(2.6), 0, 0.05, DARK)
    ribbon(ctx, street, { s0: 11.7, s1: 13.3, y0: y(0.05), top: y(2.5), bay: 0.8, d: 0.06, random, shelves: false, lit: 1, levels: [0.9, 1], far })
    eaveLight(street, 4, 9.5, 15, 20.5, 25.5)
  }

  function turuEnd() {
    const L = end.length
    ctx.plaster.box(end, L - 2.3, L + 0.12, low - 0.3, y(5.15), 0, 0.12, STONE)
    windows(end, 0.6, L - 2.9)
    boards(end, 0.1, L - 2.35)
    golden(end, 1.6, y(4.05), 0.95, 0.42)
    name(end, "McDonald's", 5.3, 4.1, 4.7, 0.82)
    eaveLight(end, 2.5, 7)
  }

  /** The side towards the car park has two white frames, dark panels and the window of the drive-in. */
  function lotSide() {
    const L = lot.length
    boards(lot, 0.3, 9)
    panels(lot, 11.2, 18.2)
    panels(lot, 20.4, L - 0.2)
    for (const s of [10.1, 19.3]) gate(lot, s)
    windows(lot, 11.4, 18)
    windows(lot, 20.6, 31.5)
    name(lot, "McDonald's", 26.4, 4.15, 5.2, 0.9)
    ctx.metal.box(lot, 3.6, 5.4, y(0.9), y(2.3), 0, 0.3, DARK)
    ribbon(ctx, lot, { s0: 3.75, s1: 5.25, y0: y(1), top: y(2.2), bay: 0.75, d: 0.31, random, shelves: false, lit: 1, levels: [0.9, 1], far })
    // Board with the menu at the lane. It shows plain rows, not real goods.
    const menu = within(lot, 7.4, 2.1, [0, 1])
    ctx.metal.box(menu, -0.9, 0.9, y(0.5), y(2.2), -0.1, 0.1, DARK, { back: true })
    for (let k = 0; k < 3; k++) ctx.glow.box(menu, -0.82 + k * 0.56, -0.3 + k * 0.56, y(0.7), y(2.1), 0.1, 0.12, [[0.8, 0.45, 0.1], [0.75, 0.7, 0.6], [0.55, 0.1, 0.05]][k])
    ctx.colliders.push({ ring: outline(lot, 6.4, 8.4, 1.95, 2.25) })
    eaveLight(lot, 4.5, 13, 17, 23, 29)
  }

  function backEnd() {
    ctx.metal.box(back, 4.5, 6.3, y(0), y(2.4), 0, 0.06, DARK)
    ctx.field.add(...back.at(5.4, y(2.8), 0.7), '#ffe2b8', 7, 8)
  }

  /** Terrace with a fence of glass, posts of wood with lamps, and tables under snow. */
  function terrace() {
    const { s0, s1, d0, d1 } = TERRACE
    const foot = ([s, d]) => {
      const [x, z] = placeOf(street, s, d)
      return ground(x, z)
    }
    const posts = [[s0, d0], ...Array.from({ length: 7 }, (_, k) => [s0 + ((s1 - s0) * k) / 6, d1]), [s1, d0]]
    posts.forEach(([s, d], k) => {
      const h = foot([s, d])
      const wall = within(street, s, d, [0, 1])
      ctx.plaster.box(wall, -0.09, 0.09, h - 0.2, h + 1.75, -0.09, 0.09, WOOD, { back: true })
      ctx.glow.box(wall, -0.06, 0.06, h + 1.75, h + 1.95, -0.06, 0.06, [2.2, 1.8, 1.2], { back: true })
      if (k % 2) ctx.field.add(...street.at(s, h + 1.9, d), '#ffdca8', 7, 6)
      if (!k) return
      const [a, b] = [posts[k - 1], posts[k]]
      // The way in is at the end away from Turu street.
      if (k === posts.length - 1) return
      const [p, q] = [placeOf(street, ...a), placeOf(street, ...b)]
      const pane = wallOf([p, q], 0)
      ctx.colliders.push({ from: p, to: q, r: 0.06, y1: h + 1.2 })
      for (const v of [0.25, 1.15]) ctx.metal.box(pane, 0, pane.length, h + v, h + v + 0.04, -0.02, 0.02, STEEL, { back: true })
      if (!far) for (const s2 of [0.35, 0.65]) golden(pane, pane.length * s2, h + 0.62, 0.2, 0.03, ctx.paint)
    })
    if (far) return
    for (const s of [6.6, 10.4, 14.8, 18.6, 22.6]) {
      const [d, h] = [2.9, foot([s, 2.9])]
      const table = within(street, s, d, [0, 1])
      ctx.plaster.box(table, -0.8, 0.8, h + 0.7, h + 0.76, -0.38, 0.38, WOOD, { back: true })
      ctx.snow.box(table, -0.78, 0.78, h + 0.76, h + 0.84, -0.36, 0.36, SNOW, { back: true })
      for (const e of [-0.68, 0.68]) ctx.plaster.box(table, -0.8, 0.8, h + 0.4, h + 0.45, e - 0.13, e + 0.13, WOOD, { back: true })
      for (const e of [-0.6, 0.6]) ctx.plaster.box(table, e - 0.05, e + 0.05, h, h + 0.7, -0.6, 0.6, WOOD, { back: true })
    }
  }

  function pylon() {
    const [x, z] = PYLON
    const h = ground(x, z)
    const r = [-TURU[1], TURU[0]]
    const wall = within({ at: (s, v, d) => [x + r[0] * s + TURU[0] * d, v, z + r[1] * s + TURU[1] * d], r, n: TURU }, 0, 0, [0, 1])
    ctx.plaster.box(wall, -0.24, 0.24, h - 0.3, h + 11.6, -0.2, 0.2, POST, { back: true })
    ctx.colliders.push({ x, z, r: 0.35 })
    for (const [half, h0, h1] of [[1.8, 11.4, 12.8], [1.45, 10.1, 11.05]]) ctx.metal.box(wall, -half, half, h + h0, h + h1, -0.24, 0.24, DARK, { back: true })
    ctx.plaster.box(wall, -0.75, 0.75, h + 8.3, h + 9.8, -0.24, 0.24, POST, { back: true })
    for (const way of [1, -1]) {
      const side = within({ at: (s, v, d) => [x + r[0] * s + TURU[0] * d, v, z + r[1] * s + TURU[1] * d], r, n: TURU }, 0, 0, [0, way])
      golden(side, 0, h + 12.8, 2.35, 0.05)
      name(side, "McDonald's", 0, 11.85 + h - base, 2.9, 0.5, 0.2)
      name(side, 'McDrive', 0.1, 10.42 + h - base, 1.7, 0.36, 0.2)
      const left = side.r[0] * side.n[1] - side.r[1] * side.n[0] > 0 ? -1 : 1
      ctx.glow.poly([[1.28, 10.58], [1.02, 10.82], [1.02, 10.34]].map(([s, v]) => side.at(left * s, h + v, 0.25)), [side.n[0], 0, side.n[1]], WHITE)
      disc(ctx.glow, side, { s: 0, y: h + 9.05, r: 0.55, inner: 0.47, d: 0.25, colour: WHITE.map((v) => v * 0.7), parts: far ? 8 : 18 })
      lettering(ctx.glow, side, '24', { s: 0, y: h + 8.85, height: 0.42, weight: 0.2, d: 0.24, depth: 0.02, colour: GOLD, font: STREET, sides: false })
      ctx.field.add(...side.at(0, h + 11, 1.6), '#ffe9a8', 9, 11)
    }
  }

  function flag([x, z], k) {
    const h = ground(x, z)
    columnAt(ctx.metal, [x, h - 0.2, z], h + 9, 0.055, FRAME, far ? 4 : 7)
    ctx.colliders.push({ x, z, r: 0.08 })
    const cloth = within(end, 0, 0, [0, 1])
    const [ox, , oz] = cloth.at(0, 0, 0)
    const wave = (v) => 0.12 * Math.sin(v * 2.2 + k)
    // Long flags hang still from an arm at the top.
    for (let i = 0; i < 4; i++) {
      const [a, b] = [i * 0.8, (i + 1) * 0.8]
      const corner = (s, v) => {
        const [px, , pz] = cloth.at(s, 0, wave(v) * s)
        return [px - ox + x, h + 8.85 - v, pz - oz + z]
      }
      for (const way of [1, -1]) ctx.fabric.poly([corner(0.06, a), corner(0.95, a), corner(0.95, b), corner(0.06, b)], [cloth.n[0] * way, 0, cloth.n[1] * way], GREEN)
    }
  }

  function bush(x, z) {
    const h = ground(x, z)
    const put = (shape, up, builder, colour) => builder.add(shape, new THREE.Matrix4().makeTranslation(x, h + up, z), colour)
    put(new THREE.ConeGeometry(0.42, 1.7, far ? 4 : 8, 1, true), 0.85, ctx.fabric, THUJA)
    put(new THREE.ConeGeometry(0.1, 0.38, far ? 4 : 8, 1, true), 1.53, ctx.snow, SNOW)
    ctx.colliders.push({ x, z, r: 0.4 })
  }
}
