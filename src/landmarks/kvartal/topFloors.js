import { rgb } from '../../geo/MeshBuilder.js'
import { SNOW } from '../../city/building.js'
import { wallOf } from '../../city/facade.js'
import { curtain, face, flat, pane, plainSeed } from '../parts/building.js'
import { lettering } from '../parts/lettering.js'
import { inset } from '../parts/shapes.js'
import { SHOPS } from './letters.js'
import { MIRROR, NAME, ROOF, brightRooms } from './look.js'

/**
 * The two floors of 2024 above the sides to Turu and Soola street, and above the first houses of Riia street.
 * The outline is from the aerial photo of the Estonian Land and Spatial Development Board. The survey heights
 * are older than these floors, so the heights are measured in the photo from Turu street.
 * A corner is [metres along Turu street from the corner with Riia street, metres behind that front].
 */
const OUTLINE = [
  [0.05, 0.05], [87.95, 0.05], [88, 32.3], [80.6, 32.3], [80.6, 56], [88.1, 56], [88.15, 75],
  [53.4, 75], [53.4, 31.3], [61.2, 31.3], [61.2, 24.9], [12.2, 24.9], [12.2, 32.3], [0.15, 32.3],
]
/** Sides of the outline towards a street. The glass floor stands back there, below the black one. */
const STREETS = { turu: 0, soola: 1, soolaBack: 5, riia: 13 }
const BACK = 2.2
const DECK = ROOF - 0.45
export const SOFFIT = 18.4
export const TOP = 23.2
const BAND = [19.2, 22]
const FIN = 0.6

// The parts without a set-back floor, and the bands of windows with their light. The sides to Riia and Soola street are guesses.
const SOLID = { turu: [[17.2, 24.4], [62, 71]], soola: [[10, 17]], soolaBack: [], riia: [[13, 20]] }
const BANDS = {
  turu: [[0.6, 9.9, 'dark'], [9.9, 17.2, 'white'], [27.3, 47, 'white'], [47, 55, 'dim'], [55, 61.8, 'warm'], [71.2, 87.4, 'dark']],
  soola: [[0.6, 10, 'dark'], [17, 25, 'white'], [25, 31.6, 'dark']],
  soolaBack: [[0.6, 9, 'warm'], [9, 18.4, 'dark']],
  riia: [[0.6, 13, 'dark'], [20, 26, 'white'], [26, 31.6, 'dark']],
}
/** Metres along Turu street. */
const COLUMNS = [0.5, 5.6, 13.6, 29.6, 54, 78, 87.5]

const BLACK = rgb('#17191c')
const TIMBER = [0.6, 0.31, 0.075]
const OFFICE = [0.86, 0.92, 0.86]

export const SIGNS = [
  { text: 'RUSH', s: 65.2, y: 17.15, height: 0.62, width: 2.4, weight: 0.17 },
  { text: 'MELIVA', s: 19.2, y: 17.35, height: 0.5, width: 3, weight: 0.16 },
]

export function topFloors(ctx, turu, { far, random }) {
  const ring = OUTLINE.map(([s, back]) => {
    const [x, , z] = turu.at(s, 0, -back)
    return [x, z]
  })
  const streets = Object.values(STREETS)
  const inner = inset(ring, ring.map((_, i) => (streets.includes(i) ? BACK : 0)))

  flat(ctx.snow, ring, TOP, SNOW)
  ring.forEach((_, i) => {
    const wall = wallOf(ring, i)
    face(ctx.plaster, wall, 0, wall.length, SOFFIT, TOP, BLACK)
    ctx.metal.box(wall, -0.05, wall.length + 0.05, TOP - 0.02, TOP + 0.1, -0.15, 0.08, MIRROR, { back: true })
    const name = Object.keys(STREETS).find((k) => STREETS[k] === i)
    if (name) street(name, wall, i)
    else yard(wall, wallOf(inner, i))
  })
  for (const s of COLUMNS) ctx.plaster.box(turu, s - 0.2, s + 0.2, DECK, SOFFIT, -0.75, -0.35, BLACK, { back: true })
  for (const { s, y, ...sign } of SIGNS) lettering(ctx.glow, turu, sign.text, { s, y, ...sign, d: -0.03, depth: 0.1, colour: NAME, font: SHOPS, sides: !far })

  function street(name, wall, i) {
    soffit(wall, i)
    const glass = wallOf(inner, i)
    curtain(ctx, glass, { y0: DECK, y1: SOFFIT, bay: 1.45, floors: 1, spandrel: 0.12, random, lit: 0.55, levels: [0.25, 0.8], run: 5, colour: BLACK, far, shelves: false })
    for (const [a, b] of SOLID[name]) {
      face(ctx.plaster, wall, a, b, DECK, SOFFIT, BLACK)
      for (const [s, sign] of [[a, -1], [b, 1]]) ctx.plaster.poly([[DECK, 0], [DECK, -BACK], [SOFFIT, -BACK], [SOFFIT, 0]].map(([y, d]) => wall.at(s, y, d)), [wall.r[0] * sign, 0, wall.r[1] * sign], BLACK)
    }
    for (const [a, b, light] of BANDS[name]) band(wall, a, b, light)
    // White rail in front of the edge of the roof.
    ctx.metal.box(wall, 0, wall.length, TOP - 0.12, TOP - 0.06, 0.85, 0.91, MIRROR, { back: true })
    if (!far) for (let s = 1; s < wall.length; s += 3) ctx.metal.box(wall, s, s + 0.04, TOP - 0.11, TOP - 0.07, 0, 0.85, MIRROR)
    for (let s = 5; s < wall.length; s += 9) ctx.field.add(...wall.at(s, SOFFIT - 0.5, -0.4), '#ffb860', 4, 8)
  }

  /** Lit boards below the black floor. The boards have small differences in colour. */
  function soffit(wall, i) {
    const j = (i + 1) % ring.length
    const parts = far ? 4 : Math.round(wall.length / 0.4)
    const mix = ([x, z], [u, w], t) => [x + (u - x) * t, SOFFIT, z + (w - z) * t]
    for (let k = 0; k < parts; k++) {
      const [t, u] = [k / parts, (k + 1) / parts]
      const shade = far ? 1 : 0.94 + 0.12 * ((k * 0.618) % 1)
      ctx.glow.poly([mix(ring[i], ring[j], t), mix(ring[i], ring[j], u), mix(inner[i], inner[j], u), mix(inner[i], inner[j], t)], [0, -1, 0], TIMBER.map((v) => v * shade))
    }
  }

  function band(wall, a, b, light) {
    const [y0, y1] = BAND
    if (light === 'white') brightRooms(ctx, wall, [a, b, y0, y1], { d: 0.02, tone: OFFICE, random, far })
    else {
      const count = Math.round((b - a) / 2.4)
      const level = { dark: [0.01, 0.07], dim: [0.2, 0.35], warm: [0.75, 1] }[light]
      for (let k = 0; k < count; k++) pane(ctx, wall, a + ((b - a) * k) / count, a + ((b - a) * (k + 1)) / count, y0, y1, plainSeed(random, false), random.range(...level), 0.02)
    }
    if (far) return
    for (const y of [y0, y1]) ctx.metal.box(wall, a, b, y - 0.05, y + 0.05, 0, 0.2, BLACK)
    const fins = Math.round((b - a) / FIN)
    for (let k = 0; k <= fins; k++) {
      const half = k % 12 === 0 ? 0.11 : 0.025
      const s = a + ((b - a) * k) / fins
      ctx.metal.box(wall, s - half, s + half, y0, y1, 0, 0.2, BLACK)
    }
  }

  /** The sides to the courtyards have no photo. */
  function yard(wall, lower) {
    face(ctx.plaster, lower, 0, lower.length, DECK, SOFFIT, BLACK)
    const count = Math.floor(wall.length / 4)
    for (const [y0, y1] of [[16.8, 18.2], BAND]) for (let k = 0; k < count; k++) {
      const s = ((k + 0.5) * wall.length) / count
      pane(ctx, wall, s - 1.2, s + 1.2, y0, y1, plainSeed(random, false), random() < 0.3 ? 0.6 : 0.012, 0.03)
    }
  }
}
