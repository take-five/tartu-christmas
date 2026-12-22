import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { curtain, face, flatRoof, footing, punched } from './parts/building.js'
import { ROUNDED } from './parts/glyphs.js'
import { lettering } from './parts/lettering.js'
import { disc, poster } from './parts/shapes.js'

// Shopping centre with a long glass front that bends around the street corner. Behind the glass is a high
// lit hall. The Christmas lights and the hat are from an old evening photo. The curved screen and the
// shop name at the north end are from a photo of 2025. The river side is a guess.
export const ids = [30237894]
const [ROOF, FLOORS] = [23.5, 5]
/** Heights above the ground: the street floor, the hall, and the office floor below the roof edge. */
const [STREET, HALL, OFFICE, EDGE] = [4.9, 17.7, 19.1, 21.7]
/** Edges of the outline: the curve and the long front, the entrance, the concrete frame, the side to Riia street. */
const GLASS = [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]
const SCREEN = [14, 15, 16, 17, 18]
const [ENTRANCE, FRAME_NORTH, FRAME_FRONT, FRAME_SOUTH, SIDE] = [13, 12, 11, 10, 9]
const FRAME_TOP = 24.5

const STONE = rgb('#a69e90')
const CONCRETE = rgb('#a5a49d')
const STEEL = rgb('#5d6972')
const MULLION = rgb('#a4aeb6')
const DEEP = rgb('#2f4256')
const COLUMN = rgb('#c9c2b0')
const DARK = rgb('#22282d')
const TURQUOISE = [0.38, 1.05, 1.15]
const WARM = [2.2, 1.6, 0.7]
const CHAIN = [0.35, 0.6, 4]
const HAT = [1.1, 0.03, 0.03]
const FUR = [0.95, 0.95, 0.98]
const PALE = [0.9, 0.9, 0.9]

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const { far, ring } = site
  const random = rng(ids[0])
  const { base, low } = footing(site)
  const walls = ring.map((_, i) => wallOf(ring, i))
  const floor = ROOF / FLOORS
  const glass = (wall, options) => curtain(ctx, wall, { spandrel: 0, bay: 1.4, random, colour: MULLION, far, ...options })

  walls.forEach((wall, i) => {
    const L = wall.length
    face(ctx.plaster, wall, 0, L, low - 0.4, base + 0.2, STEEL)
    if (GLASS.includes(i) || i === ENTRANCE) return front(wall, i)
    if ([FRAME_NORTH, FRAME_FRONT, FRAME_SOUTH].includes(i)) return frame(wall, i)
    if (i === SIDE) return side(wall)
    punched(ctx, wall, { y0: base + 0.2, y1: base + ROOF - 0.5, floors: FLOORS, bay: 5, width: 2.2, height: 1.5, sill: 1.5, random, lit: 0.25, colour: STONE, far })
  })
  flatRoof(ctx, ring, base + ROOF - 0.5, STEEL, { rim: 0.5, over: 0.15 })
  frameTop()
  screen()
  entrance()
  names()
  // Blue chain along the low roof of the long front.
  for (const i of [21, 22]) {
    const wall = walls[i]
    ctx.metal.box(wall, 0, wall.length, base + 2.75, base + 2.95, 0, 1.5, STEEL)
    ctx.snow.box(wall, 0, wall.length, base + 2.95, base + 3.02, 0, 1.45, SNOW)
    chain(wall, 0, wall.length, base + 2.7, 1.52)
  }

  function front(wall, i) {
    const L = wall.length
    // The hall is at the corner. Offices and shops with fewer lamps follow to the north.
    const hall = i < 23
    glass(wall, { y0: base + 0.2, y1: base + STREET, floors: 2, lit: 0.95, levels: [0.7, 1], run: 5, shelves: false })
    glass(wall, { y0: base + STREET, y1: base + HALL, floors: 5, lit: hall ? 0.95 : 0.45, levels: hall ? [0.5, 0.75] : [0.35, 0.7], run: 7, shelves: !hall })
    if (hall && L > 4) inside(wall)
    face(ctx.metal, wall, 0, L, base + HALL, base + OFFICE, DEEP)
    glass(wall, { y0: base + OFFICE, y1: base + EDGE, floors: 1, lit: 0.55, levels: [0.45, 0.8], run: 4 })
    face(ctx.metal, wall, 0, L, base + EDGE, base + ROOF - 0.5, DEEP)
    ctx.glow.box(wall, 0, L, base + HALL - 0.3, base + HALL - 0.12, 0, 0.05, WARM)
    for (const y of [STREET, STREET + 5.6]) ctx.metal.box(wall, 0, L, base + y - 0.22, base + y + 0.22, 0, 0.09, STEEL)
    for (let s = 5; s < L; s += 9) {
      ctx.field.add(...wall.at(s, base + 2.8, 2.2), '#ffe0b6', 8, 13)
      ctx.field.add(...wall.at(s, base + 11, 2.6), '#ffdca8', 9, 12)
    }
  }

  /** Columns and escalators of the hall. They are flat shapes on the glass, because the rooms behind it are not real. */
  function inside(wall) {
    const L = wall.length
    const n = [wall.n[0], 0, wall.n[1]]
    for (let s = 3.5; s < L - 1; s += 7) face(ctx.paint, wall, s, s + 0.4, base + STREET, base + HALL - 0.4, COLUMN, 0.01)
    if (L < 9) return
    for (const [y, turn] of [[STREET - 2.2, 1], [STREET + 2.6, -1]]) {
      const [from, to] = [L / 2 - 4 * turn, L / 2 + 4 * turn]
      for (const [lift, thick, colour] of [[0, 0.35, STEEL], [0.5, 0.45, COLUMN]]) ctx.paint.poly([[from, y + lift], [to, y + 4.6 + lift], [to, y + 4.6 + lift + thick], [from, y + lift + thick]].map(([s, h]) => wall.at(s, base + h, 0.02)), n, colour)
    }
  }

  function side(wall) {
    const L = wall.length
    glass(wall, { y0: base + 0.2, y1: base + floor, floors: 1, bay: 2.4, lit: 0.9, levels: [0.7, 1.1], run: 5, colour: STEEL })
    glass(wall, { y0: base + floor, y1: base + ROOF - 0.5, floors: FLOORS - 1, spandrel: 0.25, bay: 2.4, lit: 0.35, levels: [0.3, 0.8], run: 6, colour: STEEL })
    ctx.plaster.box(wall, L * 0.35, L * 0.92, base + floor + 0.6, base + floor * 3.1, 0, 0.4, STONE)
    for (let s = 5; s < L; s += 9) ctx.field.add(...wall.at(s, base + 2.8, 2.2), '#ffe0b6', 8, 13)
  }

  /** Concrete frame that stands out from the front, with a picture between its posts. */
  function frame(wall, i) {
    const L = wall.length
    const top = base + FRAME_TOP
    face(ctx.plaster, wall, 0, L, low - 0.4, top, CONCRETE)
    if (!far) for (let y = base + 3.6; y < top; y += 3.6) face(ctx.plaster, wall, 0, L, y, y + 0.05, STEEL, 0.01)
    if (i !== FRAME_FRONT) return
    glass(wall, { s0: 1, s1: L - 1, y0: base + 0.2, y1: top - 1.4, floors: 8, lit: 0.15, levels: [0.3, 0.6], colour: STEEL, d: 0.03 })
    poster(ctx, wall, { s0: 0.7, s1: L - 0.7, y0: base + 10.8, y1: base + 19.8, d: 0.1, picture: 'ball' })
    ctx.field.add(...wall.at(L / 2, base + 14, 3), '#b9c8ff', 10, 12)
  }

  function frameTop() {
    const [a, b, c, d] = [13, 12, 11, 10].map((i) => ring[i])
    flatRoof(ctx, [d, c, b, a], base + FRAME_TOP - 0.3, CONCRETE, { rim: 0.3, over: 0.02 })
    // The back of the frame shows above the roof.
    const back = wallOf([a, d], 0)
    face(ctx.plaster, back, 0, back.length, base + ROOF - 1, base + FRAME_TOP, CONCRETE)
  }

  /** Curved screen on the corner, with a small winter wood in place of the advert. */
  function screen() {
    const [y0, y1] = [base + 10.6, base + 16.7]
    SCREEN.forEach((i, k) => {
      const wall = walls[i]
      const L = wall.length
      const d = 0.55
      // The parts overlap a little, because each of them is flat.
      const [s0, s1] = [-0.12, L + 0.12]
      ctx.metal.box(wall, s0, s1, y0 - 0.1, y1 + 0.1, 0.1, d, DARK, { back: true })
      const n = [wall.n[0], 0, wall.n[1]]
      const fill = (points, colour, e) => ctx.glow.poly(points.map(([s, y]) => wall.at(s, y, d + e)), n, colour)
      fill([[s0, y0], [s1, y0], [s1, y1], [s0, y1]], [0.03, 0.08, 0.26], 0.01)
      fill([[s0, y0], [s1, y0], [s1, y0 + 0.8], [s0, y0 + 0.8]], [0.65, 0.7, 0.8], 0.02)
      const [m, high, half] = [L / 2, 2.4 + ((k * 7) % 4) * 0.5, Math.min(0.75, L * 0.42)]
      for (const t of [0, 0.3]) fill([[m - half * (1 - t), y0 + 0.6 + high * t], [m + half * (1 - t), y0 + 0.6 + high * t], [m, y0 + 0.6 + high * (0.65 + t)]], [0.04, 0.42 + t * 0.3, 0.2], 0.03 + t * 0.03)
      for (let j = 0; j < 5; j++) disc(ctx.glow, wall, { s: L * ((j * 0.618 + k * 0.27) % 1), y: y0 + 1.5 + ((j * 1.37 + k * 0.9) % 4.4), r: 0.07, d: d + 0.02, colour: FUR, parts: 6 })
    })
  }

  /** A chain of small blue lamps with short hanging ends. */
  function chain(wall, s0, s1, y, d) {
    ctx.bulbs.line([wall.at(s0, y, d), wall.at(s1, y, d)], 0.22, CHAIN, 0.035, 0.1)
    for (let s = s0 + 0.4; s < s1; s += 0.8) ctx.bulbs.line([wall.at(s, y - 0.1, d), wall.at(s, y - 0.3 - 0.3 * random(), d)], 0.17, CHAIN, 0.03, 0.15)
  }

  /** Low roof above the doors, with blue chains and small lit cone trees. */
  function entrance() {
    const wall = walls[ENTRANCE]
    const [s0, s1, y, reach] = [0.2, wall.length - 1.6, base + 2.9, 3.6]
    ctx.metal.box(wall, s0, s1, y, y + 0.3, 0, reach, MULLION)
    ctx.snow.box(wall, s0 + 0.05, s1 - 0.05, y + 0.3, y + 0.36, 0, reach - 0.05, SNOW)
    chain(wall, s0, s1, y + 0.02, reach + 0.04)
    ctx.bulbs.line([wall.at(s1 + 0.04, y + 0.05, 0.1), wall.at(s1 + 0.04, y + 0.05, reach)], 0.2, CHAIN, 0.035, 0.1)
    for (const [s, height] of [[1, 1.7], [5.2, 1.5], [6.6, 2]]) {
      const [x, foot, z] = wall.at(s, y + 0.3, reach - 0.8)
      ctx.fabric.add(new THREE.ConeGeometry(0.42, height, far ? 6 : 12, 1, true), new THREE.Matrix4().makeTranslation(x, foot + height / 2, z), rgb('#1c2a4a'))
      const turns = 5
      for (let k = 0; k < 46; k++) {
        const t = k / 46
        const a = t * turns * Math.PI * 2
        const r = 0.45 * (1 - t)
        ctx.bulbs.add(x + Math.cos(a) * r, foot + t * height, z + Math.sin(a) * r, CHAIN, 0.035, 0.1)
      }
    }
    for (const s of [1.5, 6]) ctx.field.add(...wall.at(s, y - 0.4, 2), '#ffe6c4', 10, 9)
    ctx.field.add(...wall.at(4, y + 1.4, reach), '#5f7dff', 7, 8)
    text(wall, 'TASKU', { s: 3.1, y: y + 0.45, height: 0.62, width: 2.6, weight: 0.17, d: reach - 0.5, depth: 0.1 })
  }

  function text(wall, words, options) {
    lettering(ctx.glow, wall, words, { font: ROUNDED, colour: TURQUOISE, sides: !far, back: true, ...options })
  }

  function names() {
    // The roof sign stands on the curve and looks towards the crossing.
    const wall = wallOf([ring[16], ring[20]], 0)
    const [s, y, d] = [2.7, base + ROOF + 1, -0.6]
    text(wall, 'TASKU', { s, y, height: 1.75, width: 7.4, weight: 0.17, d, depth: 0.25 })
    for (const e of [-3.2, -1.6, 0, 1.6, 3.2]) ctx.metal.box(wall, s + e - 0.04, s + e + 0.04, base + ROOF - 0.4, y + 0.1, d, d + 0.08, DARK, { back: true })
    // The hat sits on the last letter, which is on the right for a reader.
    const n = [wall.n[0], 0, wall.n[1]]
    const hat = (points, colour, e = 0) => {
      for (const [side, normal] of [[0.3 + e, n], [-0.05 - e, n.map((v) => -v)]]) ctx.glow.poly(points.map(([u, v]) => wall.at(s - 3.3 - u, y + 1.8 + v, d + side)), normal, colour)
    }
    hat([[-0.62, 0.05], [0.42, -0.1], [0.55, 0.65], [0.1, 0.85]], HAT)
    hat([[0.1, 0.85], [0.55, 0.65], [0.98, 0.12]], HAT)
    hat([[-0.68, -0.08], [0.5, -0.24], [0.52, 0.02], [-0.66, 0.2]], FUR, 0.03)
    for (const side of [0.34, -0.1]) disc(ctx.glow, wall, { s: s - 4.3, y: y + 1.85, r: 0.17, d: d + side, colour: FUR, parts: 10 })

    // The food shop at the north end has a stone panel with its name.
    const north = walls[24]
    const L = north.length
    ctx.plaster.box(north, L - 8, L, base + 3.6, base + 8.2, 0, 0.5, STONE)
    lettering(ctx.glow, north, 'Rimi', { s: L - 4, y: base + 5.4, height: 1.3, width: 3.6, weight: 0.2, d: 0.52, depth: 0.12, colour: PALE, sides: !far })
  }
}
