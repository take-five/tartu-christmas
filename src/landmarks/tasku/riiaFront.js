import { MALL } from '../../city/facade/shopKinds.js'
import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { SNOW } from '../../city/building.js'
import { wallOf } from '../../city/facade.js'
import { face } from '../parts/building.js'
import { ROUNDED } from '../parts/glyphs.js'
import { lettering } from '../parts/lettering.js'
import { disc } from '../parts/shapes.js'
import { MULLION, SKY, blueGlass } from './blueGlass.js'
import { openFront } from '../kvartal/entrances.js'
import { ENTRANCE, GLASS, HALL_EDGES, ROOF } from './plan.js'

/** Heights above the ground: the floors 2, 3 and 4 as in src/rooms/tasku.js, the band above them, and the office floor below the roof edge. */
const [SECOND, THIRD, FOURTH, BAND, OFFICE, EDGE] = [4.9, 9.2, 13.4, 17.7, 19.1, 21.7]
/**
 * What the map of the house has behind the glass of floor 2: from which edge and how many metres along it. The first rooms have no name
 * there, then comes the restaurant Da Vinci, and then the bookshop Rahva Raamat.
 */
const [EMPTY, BOOKS] = [7.7, { edge: 22, s: 8.6 }]
const SCREEN = GLASS.slice(0, 5)
const STONE = rgb('#a69e90')
const STEEL = rgb('#5d6972')
const DARK = rgb('#22282d')
const TURQUOISE = [0.38, 1.05, 1.15]
const WARM = [2.2, 1.6, 0.7]
const CHAIN = [0.35, 0.6, 4]
const HAT = [1.1, 0.03, 0.03]
const FUR = [0.95, 0.95, 0.98]
const PALE = [1.1, 1.1, 1.1]

/** The long glass front that bends around the corner of Riia street. */
export function riiaFront(ctx, ring, { base, low, far, random, rooms, ground }) {
  const walls = ring.map((_, i) => wallOf(ring, i))
  for (const i of [ENTRANCE, ...GLASS]) front(walls[i], i)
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
    const street = (s0, s1, y0, floors) => blueGlass(ctx, wall, { s0, s1, y0, y1: base + SECOND, floors, spandrel: 0.12, lit: 0.95, levels: [0.7, 1], run: 5, random, far, behind: MALL })
    if (i === ENTRANCE) openFront(ctx, wall, [0, L, low - 0.4, base + SECOND], (s0, s1, y0) => {
      if (y0 > base + 0.2) return street(s0, s1, y0, 1)
      face(ctx.plaster, wall, s0, s1, y0, base + 0.2, STEEL)
      street(s0, s1, base + 0.2, 2)
    }, { rooms, ring, ground, far, colour: STEEL })
    else street(0, L, base + 0.2, 2)
    upperFloors(wall, i)
    face(ctx.glow, wall, 0, L, base + BAND, base + OFFICE, SKY)
    blueGlass(ctx, wall, { y0: base + OFFICE, y1: base + EDGE, floors: 1, spandrel: 0, lit: 0.45, levels: [0.45, 0.8], run: 4, random, far, behind: 'office' })
    face(ctx.glow, wall, 0, L, base + EDGE, base + ROOF - 0.5, SKY)
    if (!far) for (let k = 0, bays = Math.max(1, Math.round(L / 1.4)); k <= bays; k++) for (const [y0, y1] of [[BAND, OFFICE], [EDGE, ROOF - 0.5]]) face(ctx.metal, wall, (L * k) / bays - 0.03, (L * k) / bays + 0.03, base + y0, base + y1, MULLION, 0.03)
    const band = (builder, y0, y1, d, colour) => (far ? face(builder, wall, 0, L, y0, y1, colour, d) : builder.box(wall, 0, L, y0, y1, 0, d, colour))
    band(ctx.glow, base + BAND - 0.3, base + BAND - 0.12, 0.05, WARM)
    band(ctx.metal, base + SECOND - 0.22, base + SECOND + 0.22, 0.09, STEEL)
    for (let s = 5; s < L; s += 9) {
      ctx.field.add(...wall.at(s, base + 2.8, 2.2), '#ffe0b6', 8, 13)
      ctx.field.add(...wall.at(s, base + 11, 2.6), '#ffdca8', 9, 12)
    }
  }

  /** Floor 4 has the open hall behind the glass as far as the end of HALL_EDGES, and restaurants after it. Floor 3 is closed. */
  function upperFloors(wall, i) {
    const L = wall.length
    const glass = (from, to, behind, options) => blueGlass(ctx, wall, { y0: base + from, y1: base + to, floors: 1, spandrel: 0.12, lit: 1, levels: [0.7, 1], run: 5, behind, random, far, ...options })
    const split = i === ENTRANCE ? EMPTY : i === BOOKS.edge ? BOOKS.s : i > BOOKS.edge ? 0 : L
    if (split) glass(SECOND, THIRD, [i === ENTRANCE ? 'empty' : 'restaurant'], { s1: split, ...(i === ENTRANCE && { lit: 0.3, levels: [0.2, 0.4] }) })
    if (split < L) glass(SECOND, THIRD, [i === ENTRANCE ? 'restaurant' : 'books'], { s0: split })
    glass(THIRD, FOURTH, ['empty'], { lit: 0.25, levels: [0.15, 0.35] })
    if (!HALL_EDGES.includes(i)) return glass(FOURTH, BAND, ['restaurant'])
    openFront(ctx, wall, [0, L, base + FOURTH, base + BAND], (s0, s1, y0, y1) => face(ctx.glow, wall, s0, s1, y0, y1, SKY), { rooms, ring, ground, far, colour: MULLION, isUpper: true })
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
    for (const e of [-3.2, -1.6, 0, 1.6, 3.2]) ctx.metal.box(wall, s + e - 0.04, s + e + 0.04, base + ROOF - 0.4, y + 0.1, d + 0.01, d + 0.09, DARK, { back: true })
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
