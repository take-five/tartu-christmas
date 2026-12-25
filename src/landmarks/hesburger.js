import { SNOW } from '../city/building.js'
import { ROOF, SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { downpipe } from '../city/facade/details.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { face, pane, plainSeed } from './parts/building.js'
import { lettering } from './parts/lettering.js'
import { facing, windowWall } from './parts/windowWall.js'

// The Hesburger café in a small house from 1889 at the end of Raekoja plats, and the glass pavilion beside it. Sources:
// - South and middle part, signs, colours: Mapillary 206650221101720 and 783518378807784 of 2020, 763997140924026 of 2018
// - North part: Mapillary 842804019650743 of 2021 and 167559285200432 of 2020
// - Roofs and the pavilion: Mapillary 261209836956411 of 2024, aerial photos of Maa- ja Ruumiamet of 2022 to 2024
// Guesses: the windows to the river and to the north, and that the pavilion still stands.
export const ids = [30230146]

const YELLOW = rgb('#e2bd62')
const WHITE = rgb('#ece8de')
const GREY = rgb('#8c96a0')
const FRAME = rgb('#26282a')
const PIPE = rgb('#2b2724')
const TILE = rgb('#8f4630')
const RED = rgb('#c4151c')
const STEEL = rgb('#23272a')
const STONE = rgb('#b9b6ae')
/** Light of the red letters, and of the stars beside them. */
const [LETTERS, STARS] = [[2.6, 0.06, 0.06], [1.6, 1.5, 1.35]]
const WARM = '#ffc888'

/** The street in front of the café, in metres of the survey. Heights below count from here. */
const BASE = -4
// `x` runs along the street wall from north to south, and `e` goes from the street towards the river.
const ORIGIN = [152.8, -79.74]
const ALONG = [0.3333, 0.9428]
const at = (x, e) => [ORIGIN[0] + ALONG[0] * x + ALONG[1] * e, ORIGIN[1] + ALONG[1] * x - ALONG[0] * e]

const SOUTH = { x0: 6.6, x1: 11.22, e0: 0.12, e1: 4.25, eave: 3.7, ridge: 5.9 }
const MIDDLE = { x0: 1.3, x1: 6.7, e0: 0, e1: 5.75, eave: 4.45, ridge: 7 }
const NORTH = { x0: -4.72, x1: 1.4, e0: -1.2, e1: 5.95, eave: 3, ridge: 5 }
/** The deep corner between the north part and the middle one, where the door is. */
const RECESS = 0.05
const CORNICE = 0.42

const PAVILION = { middle: [162.4, -66.3], along: [0.882, -0.471], length: 6, width: 2.6, floor: -3.05, eave: 2.3, ridge: 3.4 }

const ringOf = ({ x0, x1, e0, e1 }) => [at(x0, e0), at(x0, e1), at(x1, e1), at(x1, e0)]
/** The outline of the pavilion with `more` metres around it. */
function pavilionRing(more = 0) {
  const { middle: [x, z], along: [a, b], length, width } = PAVILION
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => {
    const [s, d] = [i * (length / 2 + more), k * (width / 2 + more)]
    return [x + a * s - b * d, z + b * s + a * d]
  })
}
export const keepOut = () => [{ ring: pavilionRing(0.4) }]

export function build(ctx, site) {
  const { far } = site
  const random = rng(site.id)
  const look = { far, random, frame: FRAME, lit: 0.9 }
  const low = -2.2
  const plaster = surfaceValue(SURFACE.plaster, 0.3)
  ctx.plaster.surface = plaster

  const west = (p, x0 = p.x0, x1 = p.x1, e = p.e0) => facing(at(x0, e), at(x1, e), BASE)
  const east = (p, x0 = p.x0, x1 = p.x1) => facing(at(x1, p.e1), at(x0, p.e1), BASE)
  const south = (p, e0 = p.e0, e1 = p.e1) => facing(at(p.x1, e0), at(p.x1, e1), BASE)
  const north = (p, e0 = p.e0, e1 = p.e1) => facing(at(p.x0, e1), at(p.x0, e0), BASE)

  southPart()
  middlePart()
  northPart()
  redBoard()
  pavilion()
  for (const part of [SOUTH, MIDDLE, { ...NORTH, x1: 0 }]) ctx.colliders.push({ ring: ringOf(part) })
  ctx.colliders.push({ ring: ringOf({ ...NORTH, e0: RECESS }) })

  /** A yellow wall on a grey foot, with a white moulding below the roof. */
  function wall(frame, eave, openings) {
    const { length } = frame
    face(ctx.plaster, frame, 0, length, low, 0.02, GREY)
    windowWall(ctx, frame, [0, length, 0, eave - CORNICE], openings.map((o) => ({ ...o, behind: ['fast'] })), YELLOW, look)
    face(ctx.plaster, frame, 0, length, eave - CORNICE, eave, WHITE)
    ctx.plaster.box(frame, 0, length, low, 0.42, 0, 0.07, GREY)
    ctx.plaster.box(frame, 0, length, eave - 0.14, eave, 0, 0.16, WHITE)
    if (far) return
    ctx.plaster.box(frame, 0, length, eave - CORNICE, eave - 0.3, 0, 0.07, WHITE)
    for (const o of openings) if (!o.door) ctx.plaster.box(frame, length - o.x - o.w / 2 - 0.08, length - o.x + o.w / 2 + 0.08, o.y - 0.09, o.y, 0, 0.12, WHITE)
  }

  /** The raised flat arch above the wide windows. */
  function relief(frame, x, w, y, rise) {
    if (far) return
    const s = frame.length - x
    const n = [frame.n[0], 0, frame.n[1]]
    const step = (k, up) => [s - w / 2 + (w * k) / 8, y + Math.sin((Math.PI * k) / 8) * rise + up]
    for (let k = 0; k < 8; k++) {
      const [a, b, c, d] = [step(k, 0), step(k + 1, 0), step(k + 1, 0.12), step(k, 0.12)]
      ctx.plaster.poly([a, b, c, d].map(([q, h]) => frame.at(q, h, 0.06)), n, YELLOW)
      ctx.plaster.poly([frame.at(...a, 0), frame.at(...b, 0), frame.at(...b, 0.06), frame.at(...a, 0.06)], [0, -1, 0], YELLOW)
      ctx.plaster.poly([frame.at(...d, 0), frame.at(...c, 0), frame.at(...c, 0.06), frame.at(...d, 0.06)], [0, 1, 0], WHITE)
    }
    for (const side of [-1, 1]) ctx.plaster.box(frame, s + (side * w) / 2 - 0.06, s + (side * w) / 2 + 0.06, y - 0.5, y + 0.12, 0, 0.06, YELLOW)
  }

  function sign(frame, x, y, w) {
    const s = frame.length - x
    const height = w * 0.16
    lettering(ctx.glow, frame, 'HESBURGER', { s, y, height, width: w, weight: 0.27, d: 0.08, depth: 0.06, colour: LETTERS, sides: false })
    for (const side of [-1, 1]) star(frame, s + side * (w / 2 + height), y + height / 2, height * 0.55, 0.1, STARS, ctx.glow)
    const [px, , pz] = frame.at(s, 0, 0.9)
    ctx.field.add(px, BASE + y, pz, '#ff5a48', 2.2, 4)
  }

  function star(frame, s, y, r, d, colour, builder) {
    const n = [frame.n[0], 0, frame.n[1]]
    const tip = (k) => {
      const a = Math.PI / 2 + (k * Math.PI) / 5
      const reach = k % 2 ? r * 0.42 : r
      return frame.at(s + Math.cos(a) * reach, y + Math.sin(a) * reach, d)
    }
    for (let k = 0; k < 10; k += 2) builder.poly([frame.at(s, y, d), tip(k + 9), tip(k), tip(k + 1)], n, colour)
  }

  function southPart() {
    const { eave } = SOUTH
    const [front, side] = [west(SOUTH), south(SOUTH)]
    wall(front, eave, [{ x: 2.2, w: 2.5, y: 1.15, h: 1.35, panes: 'triple', light: 1 }])
    relief(front, 2.2, 2.9, 2.62, 0.28)
    wall(side, eave, [1.35, 2.95].map((x) => ({ x, w: 1.05, y: 1.1, h: 1.55, panes: 'six', light: 1 })))
    relief(side, 2.15, 3.1, 2.62, 0.22)
    sign(side, 2.12, 2.93, 1.75)
    wall(east(SOUTH), eave, [{ x: 2.1, w: 1.4, y: 1.15, h: 1.4, panes: 'six' }])
    // The ridge ends inside the roof of the middle part.
    hip({ ...SOUTH, x0: 4 })
    chimney(at(7.6, 3.1), 6.4)
    for (const [frame, x] of [[front, 2.2], [side, 2.1]]) glow(frame, x)
    if (!far) downpipe(ctx, { ...front, at: (s, y, d) => front.at(s, y, d + 0.02) }, front.length - 0.12, 0.05, eave - 0.2, PIPE)
  }

  function middlePart() {
    const { eave } = MIDDLE
    const front = west(MIDDLE)
    const L = front.length
    wall(front, eave, [{ x: L / 2, w: 0.78, y: 0.3, h: 2.1, arch: 0.12, panes: 'low', light: 0.9, door: true }])
    for (const s of [0.4, L - 0.4]) {
      ctx.plaster.box(front, s - 0.4, s + 0.4, 0.4, eave - 0.1, 0, 0.16, WHITE)
      ctx.plaster.box(front, s - 0.44, s + 0.44, low, 0.42, 0, 0.22, GREY)
    }
    if (!far) {
      // The rim around the yellow field, small blocks below the roof, and the ornament above the door.
      for (const s of [1, L - 1]) ctx.plaster.box(front, s - 0.06, s + 0.06, 0.45, eave - 0.85, 0, 0.05, YELLOW)
      ctx.plaster.box(front, 1.06, L - 1.06, eave - 0.97, eave - 0.85, 0, 0.05, YELLOW)
      for (let s = 0.95; s < L - 0.9; s += 0.2) ctx.plaster.box(front, s, s + 0.1, eave - 0.56, eave - 0.42, 0, 0.1, WHITE)
      for (const [w, y0, y1] of [[0.62, 2.95, 3.12], [0.9, 3.12, 3.22]]) ctx.plaster.box(front, L / 2 - w / 2, L / 2 + w / 2, y0, y1, 0, 0.07, WHITE)
    }
    wall(south(MIDDLE), eave, [])
    wall(north(MIDDLE), eave, [])
    wall(east(MIDDLE), eave, [1.4, 3.9].map((x) => ({ x, w: 1.1, y: 1.2, h: 1.7, panes: 'cross' })))
    hip(MIDDLE)
  }

  function northPart() {
    const { eave, x0 } = NORTH
    const front = west(NORTH, x0, 0)
    wall(front, eave, [{ x: 2.3, w: 0.55, y: 0.75, h: 1.05, arch: 0.12, panes: 'pair', light: 0.9 }])
    sign(front, 2.35, 2.16, 1.25)
    wall(south({ ...NORTH, x1: 0 }, NORTH.e0, RECESS), eave, [])
    const door = west(NORTH, 0, NORTH.x1, RECESS)
    wall(door, eave, [{ x: 0.75, w: 0.85, y: 0.1, h: 2.05, panes: 'door', light: 1.1, door: true }])
    glow(door, 0.75)
    wall(north(NORTH), eave, [1.7, 5.4].map((x) => ({ x, w: 0.8, y: 0.9, h: 1.3, arch: 0.15, panes: 'cross' })))
    wall(east(NORTH), eave, [1.8, 4.2].map((x) => ({ x, w: 1, y: 1, h: 1.35, panes: 'cross' })))
    hip(NORTH)
    dormer()
    if (!far) downpipe(ctx, front, 0.12, 0.05, eave - 0.2, PIPE)
  }

  /** A roof with four slopes. `over` is how far it reaches over the walls. */
  function hip({ x0, x1, e0, e1, eave, ridge }, over = 0.38) {
    ctx.roof.surface = surfaceValue(ROOF.tile, 0.4)
    const [a0, a1, b0, b1] = [x0 - over, x1 + over, e0 - over, e1 + over]
    const half = Math.min(a1 - a0, b1 - b0) / 2
    const p = (x, e, y) => {
      const [px, pz] = at(x, e)
      return [px, BASE + y, pz]
    }
    const long = a1 - a0 > b1 - b0
    const [m, n] = long ? [[a0 + half, (b0 + b1) / 2], [a1 - half, (b0 + b1) / 2]] : [[(a0 + a1) / 2, b0 + half], [(a0 + a1) / 2, b1 - half]]
    const [top0, top1] = [p(...m, ridge), p(...n, ridge)]
    const [nw, ne, se, sw] = [[a0, b0], [a0, b1], [a1, b1], [a1, b0]].map(([x, e]) => p(x, e, eave))
    const slope = Math.hypot(ridge - eave, half)
    const up = (dx, de) => [((ALONG[0] * dx + ALONG[1] * de) * (ridge - eave)) / slope, half / slope, ((ALONG[1] * dx - ALONG[0] * de) * (ridge - eave)) / slope]
    const sides = long
      ? [[[nw, sw, top1, top0], [0, -1]], [[ne, se, top1, top0], [0, 1]], [[nw, ne, top0], [-1, 0]], [[sw, se, top1], [1, 0]]]
      : [[[nw, sw, top0], [0, -1]], [[ne, se, top1], [0, 1]], [[nw, ne, top1, top0], [-1, 0]], [[sw, se, top1, top0], [1, 0]]]
    for (const [points, way] of sides) {
      ctx.roof.poly(points, up(...way), TILE)
      const [a, b] = points
      ctx.paint.poly([a, b, [b[0], b[1] - 0.12, b[2]], [a[0], a[1] - 0.12, a[2]]], [up(...way)[0], 0, up(...way)[2]], PIPE)
    }
    ctx.plaster.poly([nw, ne, se, sw].map(([x, y, z]) => [x, y - 0.12, z]), [0, -1, 0], WHITE)
  }

  function chimney([x, z], top) {
    const stack = facing([x - 0.3, z], [x + 0.3, z], BASE)
    ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.4)
    ctx.plaster.box(stack, 0, 0.6, 4, top, -0.25, 0.25, TILE, { back: true })
    ctx.plaster.surface = plaster
    ctx.snow.box(stack, -0.04, 0.64, top, top + 0.08, -0.29, 0.29, SNOW, { back: true })
  }

  /** The small gable with a window on the low roof. */
  function dormer() {
    const [x, e] = [-1.6, 0.2]
    const front = facing(at(x - 0.75, e), at(x + 0.75, e), BASE)
    const [foot, top, back] = [3.75, 4.75, -2]
    const n = [front.n[0], 0, front.n[1]]
    ctx.plaster.poly([front.at(0, foot), front.at(1.5, foot), front.at(0.75, top)], n, YELLOW)
    ctx.window.poly([front.at(0.35, foot + 0.08, 0.02), front.at(1.15, foot + 0.08, 0.02), front.at(0.75, top - 0.3, 0.02)], n, [1, 1, 1], [[1, 0], [0, 0], [0.5, 1]], [0.8, 0.6, plainSeed(random, false), 0.4])
    for (const side of [-1, 1]) {
      const edge = 0.75 + side * 0.95
      const normal = [front.r[0] * side * 0.8, 0.6, front.r[1] * side * 0.8]
      ctx.roof.poly([front.at(edge, foot - 0.2, 0.2), front.at(0.75, top + 0.07, 0.2), front.at(0.75, top + 0.07, back), front.at(edge, foot - 0.2, back)], normal, TILE)
    }
  }

  /** Light from a window on the snow in front of it. */
  function glow(frame, x) {
    const [px, , pz] = frame.at(frame.length - x, 0, 1.4)
    ctx.field.add(px, BASE + 1.4, pz, WARM, 7, 6)
  }

  /** The red board beside the door. */
  function redBoard() {
    const board = facing(at(0.72, -0.62), at(1.36, -0.62), BASE)
    const [x, z] = at(1.04, -0.55)
    const y = site.ground(x, z) - BASE
    ctx.paint.box(board, 0, 0.64, y, y + 1.3, -0.12, 0, RED, { back: true })
    lettering(ctx.paint, board, 'H', { s: 0.32, y: y + 0.55, height: 0.2, weight: 0.2, d: 0.005, depth: 0.005, colour: WHITE, sides: false })
    for (const s of [0.13, 0.51]) star(board, s, y + 0.65, 0.05, 0.01, WHITE, ctx.paint)
    ctx.colliders.push({ x, z, r: 0.35 })
  }

  /** A glass house with a steep roof. It stands on a stone base because the bank falls to the river behind it. */
  function pavilion() {
    const { floor, eave, ridge, width, length } = PAVILION
    const ring = pavilionRing()
    const base = pavilionRing(0.3)
    const y = (h) => floor + h
    ctx.colliders.push({ ring })
    ctx.plaster.surface = surfaceValue(SURFACE.granite, 0.3)
    base.forEach((a, i) => {
      const slab = facing(base[(i + 1) % 4], a, floor)
      face(ctx.plaster, slab, 0, slab.length, -2.6, 0, STONE)
    })
    ctx.snow.poly(base.map(([x, z]) => [x, y(0), z]), [0, 1, 0], SNOW)
    ctx.plaster.surface = plaster
    // The ring starts at the end towards the square, so its last edge is the front.
    const sides = ring.map((a, i) => facing(ring[(i + 1) % 4], a, floor))
    sides.forEach((side, i) => {
      const end = i % 2 === 1
      const n = [side.n[0], 0, side.n[1]]
      const outline = [[0, 0.1], [side.length, 0.1], [side.length, eave], ...(end ? [[side.length / 2, ridge]] : []), [0, eave]]
      ctx.pane.poly(outline.map(([s, h]) => side.at(s, h)), n, [1, 1, 1])
      const bars = far ? 1 : Math.round(side.length / 1.2)
      for (let k = 0; k <= bars; k++) {
        const s = (side.length * k) / bars
        const top = end ? eave + (ridge - eave) * (1 - Math.abs((2 * k) / bars - 1)) : eave
        ctx.metal.box(side, s - 0.04, s + 0.04, 0, top, -0.05, 0.05, STEEL, { back: true })
      }
      for (const h of [0.02, eave - 0.05]) ctx.metal.box(side, 0, side.length, h, h + 0.1, -0.05, 0.05, STEEL, { back: true })
      if (!end) return roofSide(side)
      for (const from of [0, side.length]) {
        const line = [[from, eave], [side.length / 2, ridge]]
        ctx.metal.poly([...line, ...line.toReversed().map(([s, h]) => [s, h + 0.14])].map(([s, h]) => side.at(s, h, 0.05)), n, STEEL)
      }
      if (i !== 3) return
      face(ctx.metal, side, 0.3, side.length - 0.3, eave - 0.02, eave + 0.5, STEEL, 0.07)
      lettering(ctx.glow, side, 'VR', { s: side.length / 2, y: eave + 0.07, height: 0.34, weight: 0.16, d: 0.08, depth: 0.03, colour: [0.9, 1.5, 1.6], sides: false })
    })
    const [x, z] = PAVILION.middle
    ctx.field.add(x, y(1.8), z, '#ffe2b8', 9, 7)

    function roofSide(side) {
      const run = Math.hypot(width / 2, ridge - eave)
      const up = [(side.n[0] * (ridge - eave)) / run, width / 2 / run, (side.n[1] * (ridge - eave)) / run]
      const slab = (lift) => [side.at(-0.15, eave - 0.05 + lift, 0.1), side.at(length + 0.15, eave - 0.05 + lift, 0.1), side.at(length + 0.15, ridge + lift, -width / 2), side.at(-0.15, ridge + lift, -width / 2)]
      ctx.metal.poly(slab(0.02), up.map((v) => -v), STEEL)
      ctx.snow.poly(slab(0.06), up, SNOW)
      if (far) return
      for (let k = 0; k <= 5; k++) {
        const s = (length * k) / 5
        ctx.metal.poly([side.at(s - 0.03, eave - 0.02, 0.14), side.at(s + 0.03, eave - 0.02, 0.14), side.at(s + 0.03, ridge + 0.1, -width / 2), side.at(s - 0.03, ridge + 0.1, -width / 2)], up, STEEL)
      }
    }
  }
}
