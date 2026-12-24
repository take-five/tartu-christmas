import { SNOW } from '../../city/building.js'
import { wallOf } from '../../city/facade.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { columnAt, curtain, face, flatRoof, pane, plainSeed, rectangle } from '../parts/building.js'
import { lettering } from '../parts/lettering.js'
import { disc, poster } from '../parts/shapes.js'
import { steps } from '../parts/span.js'
import { BOX, OPEN, PARAPET, STAIRS, TERRACE } from './plan.js'
import { banner, terrace } from './terrace.js'

// Vanemuise kontserdimaja from 1970, on the side of Vanemuise street. Photos from 2018 and 2022 show the front, the side
// to the street and the back. The brick was yellow until about 2011 and is orange now.
const BRICK = rgb('#bd5636')
const PANEL = rgb('#62676c')
const SEAM = rgb('#3c4146')
const SLATE = rgb('#434a50')
const ROOF = rgb('#33383a')
const CONCRETE = rgb('#9a9890')
const WHITE = rgb('#d5d5cd')
const STEEL = rgb('#a3aab0')
const CEILING = rgb('#6f6e69')
const DIM = [0.42, 0.4, 0.36]

// In the frame of the theatre front: [s0, s1, depth0, depth1], and heights above the lowest ground.
const HALL = [-41.5, 1.5, 38, 60.2]
const [EAVES, RIDGE] = [20.2, 22.7]
const WING = [-26.6, -4, 32.6, 38]
const BACK = [-26.6, -9, 60.2, 65]
const LEVELS = { top: 12.8, glass: [8.4, 11.7], under: 7.1 }
const WING_TOP = 12.6
/** `foot` lies below the ground everywhere. */
export function concertHall(ctx, { frame, low, foot, ground, far, random }) {
  const sides = ([s0, s1, p0, p1]) => {
    const ring = rectangle(frame, s0, s1, p0, p1)
    const [front, right, back, street] = ring.map((_, i) => wallOf(ring, i))
    return { ring, front, right, back, street }
  }
  const at = (y) => low + y

  terrace(ctx, { frame, ground, far })
  hall()
  box()
  porch()
  wing()

  /** Brick walls below a shallow arched roof. */
  function hall() {
    const { front, right, back, street } = sides(HALL)
    const [s0, s1, p0, p1] = HALL
    const parts = far ? 4 : 12
    const y = (t) => at(EAVES) + (RIDGE - EAVES) * (1 - (2 * t - 1) ** 2)
    ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.5)
    for (const wall of [front, right, back, street]) face(ctx.plaster, wall, 0, wall.length, foot, at(EAVES), BRICK)
    for (const wall of [right, street]) {
      const arch = Array.from({ length: parts + 1 }, (_, k) => wall.at((wall.length * k) / parts, y(k / parts), 0))
      ctx.plaster.poly(arch, [wall.n[0], 0, wall.n[1]], BRICK)
      if (!far) for (let k = 0; k < parts; k++) {
        const [a, b] = [k / parts, (k + 1) / parts]
        ctx.metal.poly([wall.at(wall.length * a, y(a) - 0.45, 0.25), wall.at(wall.length * b, y(b) - 0.45, 0.25), wall.at(wall.length * b, y(b) + 0.05, 0.25), wall.at(wall.length * a, y(a) + 0.05, 0.25)], [wall.n[0], 0, wall.n[1]], ROOF)
      }
    }
    ctx.plaster.surface = 0
    for (const wall of [front, back]) ctx.metal.box(wall, -0.25, wall.length + 0.25, at(EAVES) - 0.6, at(EAVES) + 0.1, 0, 0.35, ROOF, { topColour: SNOW })
    for (let k = 0; k < parts; k++) {
      const [a, b] = [k / parts, (k + 1) / parts]
      const [pa, pb] = [p0 + (p1 - p0) * a, p0 + (p1 - p0) * b]
      const tilt = (y(b) - y(a)) / (pb - pa)
      ctx.snow.poly([frame.at(s0 - 0.25, y(a), -pa), frame.at(s1 + 0.25, y(a), -pa), frame.at(s1 + 0.25, y(b), -pb), frame.at(s0 - 0.25, y(b), -pb)], [frame.n[0] * tilt, 1, frame.n[1] * tilt], SNOW)
    }
    // Two air ducts stand on the roof near the street.
    for (const s of [-33, -30.5]) {
      columnAt(ctx.metal, frame.at(s, at(RIDGE) - 0.4, -47), at(RIDGE) + 1.9, 0.85, STEEL, far ? 6 : 16)
      const lid = Array.from({ length: 8 }, (_, k) => frame.at(s + Math.cos((k * Math.PI) / 4) * 0.9, at(RIDGE) + 1.9, -47 + Math.sin((k * Math.PI) / 4) * 0.9))
      ctx.snow.poly(lid, [0, 1, 0], SNOW)
    }

    const u = (s) => s - s0
    for (const h of [18.7, 16.3, 14]) {
      disc(ctx.glow, front, { s: u(-38.9), y: at(h), r: 0.62, d: 0.03, colour: DIM, parts: far ? 8 : 28 })
      if (!far) disc(ctx.paint, front, { s: u(-38.9), y: at(h), r: 0.72, inner: 0.6, d: 0.05, colour: WHITE, parts: 28 })
    }
    for (const [text, h, width] of [['VANEMUISE', 17.6, 6], ['KONTSERDIMAJA', 16.2, 8.4]]) lettering(ctx.metal, front, text, { s: u(-32.9), y: at(h), height: 0.85, width, weight: 0.17, d: 0.05, depth: 0.12, colour: SLATE, sides: !far })
    // The sign of the hall is a dark shield with a pale line in it.
    face(ctx.metal, front, u(-28.1), u(-26.7), at(16.2), at(18.5), SLATE, 0.1)
    if (!far) for (const r of [0.5, 0.25]) disc(ctx.paint, front, { s: u(-27.4), y: at(17.1), r, inner: r - 0.05, from: 180, to: 360, d: 0.12, colour: WHITE, parts: 24 })
    poster(ctx, front, { s0: u(-25.6), s1: u(-23.1), y0: at(13.2), y1: at(18.9), picture: 'ball' })
    poster(ctx, front, { s0: u(-22.9), s1: u(-20.4), y0: at(13.2), y1: at(18.9), picture: 'tree' })
    // Narrow windows of the stairs, in the end to the street.
    for (const t of [0.3, 0.42, 0.58, 0.7]) {
      const s = street.length * t
      pane(ctx, street, s - 0.25, s + 0.25, at(14.6), at(17.6), random(), random() < 0.6 ? 0.5 : 0.015, 0.03)
    }
    for (const s of [-37, -30, -23, -14, -5]) ctx.field.add(...front.at(u(s), at(14.2), 2.4), '#ffcb8a', 17, 13)
    for (const t of [0.25, 0.75]) ctx.field.add(...street.at(street.length * t, at(14.6), 2.6), '#ffcb8a', 13, 12)
    for (const s of [6, 20, 34]) ctx.field.add(...back.at(s, at(14.5), 2.4), '#ffcb8a', 10, 12)
  }

  function panels(wall, s0, s1, y0, y1, d = 0) {
    // The bands of two sides meet at the corner of the box.
    ctx.paint.box(wall, s0 - d - 0.1, s1 + d + 0.1, y0, y1, -0.05, d + 0.12, PANEL, { topColour: SNOW })
    if (far) return
    for (let s = s0 + 0.9; s < s1 - 0.3; s += 0.9) face(ctx.paint, wall, s - 0.015, s + 0.015, y0, y1, SEAM, d + 0.13)
    for (let y = y0 + 0.55; y < y1 - 0.2; y += 0.55) face(ctx.paint, wall, s0, s1, y - 0.015, y + 0.015, SEAM, d + 0.13)
  }

  /** Foyer on the upper floor: one band of glass between two bands of grey panels. */
  function box() {
    const { ring, front, right, back, street } = sides(BOX)
    const { top, glass: [g0, g1], under } = LEVELS
    for (const [wall, s1] of [[front, front.length], [street, street.length], [back, back.length], [right, 9.6]]) {
      panels(wall, 0, s1, at(g1), at(top))
      panels(wall, 0, s1, at(under), at(g0), 0.12)
      curtain(ctx, wall, { s1, y0: at(g0), y1: at(g1), floors: 1, spandrel: 0, bay: 1.15, random, lit: 0.85, levels: [0.55, 0.85], run: 9, shelves: false, colour: WHITE, far, d: 0.02 })
    }
    // Its edge stays 2 cm below the top of the panels.
    flatRoof(ctx, ring, at(top) - 0.35, PANEL, { rim: 0.33, over: 0.1 })
    for (const s of [3, 10, 17]) ctx.field.add(...front.at(s, at(10), 2.6), '#ffe2ba', 9, 10)
  }

  /** The way in, behind round columns, and the open spaces along the street and at the back. */
  function porch() {
    const { ring, front, street, back } = sides(BOX)
    const [s0, s1, p0, p1] = BOX
    const under = at(LEVELS.under)
    const inner = rectangle(frame, s0 + OPEN.street, s1, p0 + OPEN.front, p1 - OPEN.back)
    const [doors, , rear, side] = inner.map((_, i) => wallOf(inner, i))
    for (const wall of [doors, side, rear]) {
      face(ctx.plaster, wall, 0, wall.length, foot, under, SLATE)
      if (!far) for (let s = 1.2; s < wall.length; s += 1.2) face(ctx.paint, wall, s - 0.012, s + 0.012, foot, under, SEAM, 0.012)
    }
    ctx.paint.poly(ring.map(([x, z]) => [x, under + 0.01, z]), [0, -1, 0], CEILING)
    const lights = { floors: 1, spandrel: 0, bay: 1.25, random, run: 9, shelves: false, colour: WHITE, far, d: 0.03 }
    // The main doors are close to the stairs, and more doors lead to the restaurant, where the ground is higher.
    const high = PARAPET + 0.1
    curtain(ctx, side, { s0: side.length - 11, s1: side.length - 0.8, y0: TERRACE + 0.02, y1: TERRACE + 2.9, lit: 1, levels: [0.7, 0.95], ...lights })
    curtain(ctx, doors, { s0: doors.length - 9, s1: doors.length - 1, y0: high, y1: high + 2.4, lit: 0.95, levels: [0.6, 0.85], ...lights })
    for (let s = 1.6; s < side.length - 13; s += 3.4) pane(ctx, side, s, s + 1.9, TERRACE + 1, TERRACE + 2.8, plainSeed(random, false), random() < 0.5 ? 0.5 : 0.015, 0.03)
    for (const s of [2, 6.5]) pane(ctx, rear, s, s + 2, TERRACE + 1.2, TERRACE + 2.7, plainSeed(random, false), 0.4, 0.03)

    const column = (s, p) => {
      const [x, , z] = frame.at(s, 0, -p)
      columnAt(ctx.plaster, [x, Math.min(ground(x, z), TERRACE) - 0.3, z], under, 0.28, CONCRETE, far ? 5 : 14)
      ctx.colliders.push({ x, z, r: 0.35 })
    }
    const line = STAIRS.s0 - STAIRS.wall / 2 + 0.05
    for (const s of [line, -38.7, -33.8, -28.9]) column(s, p0 + 0.4)
    for (const p of steps(p0 + 0.4, p1 - 0.5, 9).slice(1)) column(line, p)
    for (const s of [-39.5, -33]) column(s, p1 - 0.5)
    banner(ctx, frame, -45, -39.3, under - 1, under - 0.12, -p0 - 0.35)

    const lamp = (s, p) => {
      const plate = Array.from({ length: 16 }, (_, k) => frame.at(s + 0.55 * Math.cos((k * Math.PI) / 8), under - 0.015, -p + 0.55 * Math.sin((k * Math.PI) / 8)))
      if (!far) ctx.paint.poly(plate, [0, -1, 0], SLATE)
      ctx.glow.box(frame, s - 0.18, s + 0.18, under - 0.06, under - 0.02, -p - 0.18, -p + 0.18, [2.6, 2, 1.25], { back: true })
      ctx.field.add(...frame.at(s, under - 0.6, -p), '#ffd6a0', 9, 9)
    }
    for (const s of [-43.9, -37.5, -30]) lamp(s, p0 + 2.8)
    for (const p of [39, 47, 55, 63]) lamp(-44.1, p)
    lamp(-34, p1 - 2.2)
    // Light of the porch on the steps and on the lawn.
    ctx.field.add(...frame.at(-43, TERRACE + 1, -21), '#ffd6a0', 12, 11)
    ctx.field.add(...front.at(3, TERRACE + 2, 9), '#ffd6a0', 7, 12)
    for (const p of [36, 52]) ctx.field.add(...street.at(street.length - (p - p0), at(5), 3), '#ffe2ba', 8, 11)
    ctx.field.add(...back.at(9, at(6), 2.8), '#ffe2ba', 8, 11)
  }

  /** Lower glass rooms between the box and the theatre, with the restaurant, and the plain rooms behind the hall. */
  function wing() {
    const { ring, front } = sides(WING)
    const L = front.length
    const [x, , z] = front.at(L / 2, 0, 0.5)
    const y = Math.min(ground(x, z), at(4.6))
    face(ctx.plaster, front, 0, L, foot, y + 0.1, CONCRETE)
    curtain(ctx, front, { y0: y + 0.1, y1: at(WING_TOP) - 1, floors: 2, spandrel: 0.16, bay: 1.9, random, lit: 0.8, levels: [0.45, 0.8], run: 6, shelves: false, colour: WHITE, far })
    ctx.wood.box(front, 0, L, at(WING_TOP) - 1, at(WING_TOP) - 0.1, 0, 0.17, rgb('#6b5a4a'))
    flatRoof(ctx, ring, at(WING_TOP) - 0.3, PANEL, { rim: 0.3, over: 0.15 })
    for (const s of [4, 11, 18]) ctx.field.add(...front.at(s, y + 3.4, 3), '#ffe2ba', 9, 10)
    // The name of the restaurant, as in the photo from 2018.
    lettering(ctx.glow, front, 'SHAKESPEARE', { s: L - 7, y: at(WING_TOP) - 0.9, height: 0.6, width: 5, weight: 0.09, d: 0.2, depth: 0.05, colour: [0.25, 0.5, 2.2], sides: false })
    const rear = sides(BACK)
    face(ctx.plaster, rear.back, 0, rear.back.length, foot, at(WING_TOP) + 1, SLATE)
    flatRoof(ctx, rear.ring, at(WING_TOP) + 1, PANEL, { rim: 0.3, over: 0.12 })
  }
}
