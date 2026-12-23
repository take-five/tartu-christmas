import { SNOW } from '../../city/building.js'
import { wallOf } from '../../city/facade.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { columnAt, curtain, face, flatRoof, pane, plainSeed, rectangle } from './building.js'
import { lettering } from './lettering.js'
import { disc, paving, poster } from './shapes.js'

// Vanemuise kontserdimaja from 1970, on the side of Vanemuise street. Two photos show the front to the lawn and the
// end at the street. The long side along the street and the back are guesses.
const BRICK = rgb('#dcb877')
const PANEL = rgb('#8b939b')
const SEAM = rgb('#5d656c')
const SLATE = rgb('#434a50')
const ROOF = rgb('#33383a')
const CONCRETE = rgb('#9a9890')
const WHITE = rgb('#d5d5cd')
const STEEL = rgb('#a3aab0')
const DIM = [0.42, 0.4, 0.36]

// In the frame of the theatre front: [s0, s1, depth0, depth1], and heights above the lowest ground.
const HALL = [-41.5, 1.5, 38, 60.2]
const [EAVES, RIDGE] = [20.2, 22.7]
const BOX = [-46.3, -26.6, 28.4, 69]
const WING = [-26.6, -4, 32.6, 38]
const BACK = [-26.6, -9, 60.2, 65]
const LEVELS = { top: 13.4, glass: [8.4, 11.7], under: 7 }
const WING_TOP = 12.6
/** The front of the glass box stands on columns, and people walk below it. */
const PORCH = 5

/** The outline of the building without the open space below the glass box. */
export const openPorch = (ring, frame) => {
  const [sw, se] = [frame.at(BOX[0], 0, -BOX[2] - PORCH), frame.at(BOX[1], 0, -BOX[2] - PORCH)].map(([x, , z]) => [x, z])
  const [ox, , oz] = frame.at(0, 0, 0)
  const under = ([x, z]) => {
    const [s, p] = [(x - ox) * frame.r[0] + (z - oz) * frame.r[1], -(x - ox) * frame.n[0] - (z - oz) * frame.n[1]]
    return s < BOX[1] + 0.5 && p < BOX[2] + PORCH
  }
  const first = ring.findIndex(under)
  const rest = ring.filter((p) => !under(p))
  return [...rest.slice(0, first), sw, se, ...rest.slice(first)]
}

/** `foot` lies below the ground everywhere. */
export function concertHall(ctx, { frame, low, foot, ground, far, random }) {
  const sides = ([s0, s1, p0, p1]) => {
    const ring = rectangle(frame, s0, s1, p0, p1)
    const [front, right, back, street] = ring.map((_, i) => wallOf(ring, i))
    return { ring, front, right, back, street }
  }
  const at = (y) => low + y

  hall()
  box()
  porch()
  wing()

  /** Yellow brick walls below a shallow arched roof. */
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
    ctx.paint.box(wall, s0, s1, y0, y1, d - 0.05, d + 0.12, PANEL, { topColour: SNOW })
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
      panels(wall, 0, s1, at(under), at(g0))
      curtain(ctx, wall, { s1, y0: at(g0), y1: at(g1), floors: 1, spandrel: 0, bay: 1.15, random, lit: 0.85, levels: [0.55, 0.85], run: 9, shelves: false, colour: WHITE, far, d: 0.02 })
    }
    // Its edge stays 2 cm below the top of the panels.
    flatRoof(ctx, ring, at(top) - 0.35, PANEL, { rim: 0.33, over: 0.1 })
    // Below the glass the walls to the street and to the back stand a little further in.
    for (const [wall, from, to] of [[street, 0, street.length - PORCH], [back, 0, back.length]]) {
      face(ctx.plaster, wall, from, to, foot, at(under), SLATE, -0.5)
      ctx.paint.poly([wall.at(from, at(under), -0.6), wall.at(to, at(under), -0.6), wall.at(to, at(under), -0.05), wall.at(from, at(under), -0.05)], [0, -1, 0], CONCRETE)
      for (let s = from + 1.5; s < to; s += 3.4) {
        if (!far) ctx.plaster.box(wall, s - 0.14, s + 0.14, foot, at(under), -0.5, 0, CONCRETE)
        if (s + 3 < to) pane(ctx, wall, s + 0.7, s + 2.6, at(4.6), at(6.4), plainSeed(random, false), random() < 0.45 ? 0.5 : 0.015, -0.47)
      }
    }
    for (const s of [3, 10, 17]) ctx.field.add(...front.at(s, at(10), 2.6), '#ffe2ba', 9, 10)
    for (const s of [5, 15, 25, 35]) ctx.field.add(...street.at(s, at(6), 2.8), '#ffe2ba', 9, 11)
    ctx.field.add(...back.at(9, at(6), 2.8), '#ffe2ba', 8, 11)
  }

  /** The way in, behind round columns. */
  function porch() {
    const { front } = sides(BOX)
    const L = front.length
    const wall = { ...front, at: (s, y, d = 0) => front.at(s, y, d - PORCH) }
    const level = (s, d) => {
      const [x, , z] = front.at(s, 0, d)
      return ground(x, z)
    }
    face(ctx.plaster, wall, 0, L, foot, at(LEVELS.under), SLATE)
    ctx.paint.poly([front.at(0, at(LEVELS.under), -0.05), front.at(L, at(LEVELS.under), -0.05), wall.at(L, at(LEVELS.under)), wall.at(0, at(LEVELS.under))], [0, -1, 0], CONCRETE)
    paving(ctx.paint, front, { s0: 0, s1: L, d0: -PORCH, d1: 0, ground, lift: 0.14, step: far ? 20 : 1.6, colour: CONCRETE })
    // The doors are at the side of the restaurant, where the ground is highest.
    const y = level(L - 6, -PORCH + 0.5) + 0.14
    curtain(ctx, wall, { s0: L - 11, s1: L - 1, y0: y, y1: y + 2.7, floors: 1, spandrel: 0, bay: 1.25, random, lit: 0.95, levels: [0.6, 0.85], run: 9, shelves: false, colour: WHITE, far, d: 0.03 })
    for (const s of [0.6, 4.9, 9.2, 13.5, 17.8]) {
      const [x, , z] = front.at(s, 0, -0.8)
      columnAt(ctx.plaster, [x, ground(x, z) - 0.3, z], at(LEVELS.under), 0.28, CONCRETE, far ? 5 : 14)
      ctx.colliders.push({ x, z, r: 0.35 })
    }
    for (const s of [3, 9.8, 16.6]) {
      ctx.glow.box(front, s - 0.5, s + 0.5, at(LEVELS.under) - 0.06, at(LEVELS.under), -2.7, -2.5, [2.4, 2, 1.4], { back: true })
      ctx.field.add(...front.at(s, at(LEVELS.under) - 0.5, -2.6), '#ffdcae', 9, 9)
    }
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
    const rear = sides(BACK)
    face(ctx.plaster, rear.back, 0, rear.back.length, foot, at(WING_TOP) + 1, SLATE)
    flatRoof(ctx, rear.ring, at(WING_TOP) + 1, PANEL, { rim: 0.3, over: 0.12 })
  }
}
