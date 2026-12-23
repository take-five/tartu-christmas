import * as THREE from 'three'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { rng } from '../random.js'
import { columnAt, face, plainSeed } from './parts/building.js'
import { BRAND } from './parts/brands.js'
import { glass, within } from './parts/frames.js'
import { lettering } from './parts/lettering.js'
import { disc } from './parts/shapes.js'

// Petrol station. The outline on the map is the shop alone. The canopy is missing there, and its place, its flat
// sides and its raised middle are from the survey heights. Signs, pumps and posts are placed from an evening photo
// taken on the pavement of Turu street. The back and the far end of the shop are guesses.
export const ids = [30237951]

/** Metres along the shop front from its corner at Soola street, and out from it towards Turu street. */
const FRONT = wallFrame([521.37, 322.04], [0.6846, 0.72892], [-0.72892, 0.6846])
const at = (s, d) => {
  const [x, , z] = FRONT.at(s, 0, d)
  return [x, z]
}
const box = (s0, s1, d0, d1) => [at(s0, d0), at(s0, d1), at(s1, d1), at(s1, d0)]

const SHOP = { length: 30.24, depth: 12.4, eaves: 4.3, ridge: 5 }
/** Heights above the forecourt. The middle part between `m0` and `m1` has a gable roof that is open from below. */
export const CANOPY = { s0: 4.6, s1: 21.7, m0: 8.3, m1: 17.9, d0: 0.15, d1: 19.2, low: 5, top: 5.9, beam: 4.6, ridge: 7.3 }
const RIDGE = (CANOPY.m0 + CANOPY.m1) / 2
export const ISLANDS = [8.3, 15.7]
const COLUMNS = [1.3, ...ISLANDS].flatMap((d) => [CANOPY.m0, CANOPY.m1].map((s) => [s, d]))
/** Middle of each pump. */
const PUMPS = ISLANDS.flatMap((d) => [[6.6, d], [19.6, d]])
export const PRICES = { s: -3, d0: 28, d1: 30.3 }
const FLAGS = [[-0.1, 28.7], [3.5, 28.7], [8.6, 28.7], [13.3, 28.7]]
const CUBE = [-7.9, 25.8]
const CUP = [-8.4, 22.7]
const LAMP = [-8.6, 18.6]
const STANDS = [[3, 17.1, 1.75], [3.2, 8.2, 1.25]]

const FORECOURT = [[-7, -5], [0, -5], [0, 0], [SHOP.length, 0], [SHOP.length, -5], [39, -5], [39, 27.3], [-5.6, 27.3], [-6.6, 20]].map((p) => at(...p))
/** The map draws a service lane through the pumps. The real lane is between the two islands. */
const LANE = 12
const MOVED = [[[519.7, 331.1], at(5.5, LANE)], [[529.4, 342.2], at(20.2, LANE)]]
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.2

export const roads = (list) => [
  ...list.map((road) => (road.line.some((p) => MOVED.some(([from]) => near(p, from))) ? { ...road, line: road.line.map((p) => MOVED.find(([from]) => near(p, from))?.[1] ?? p) } : road)),
  { kind: 'pedestrian', surface: 'asphalt', area: true, cleared: true, line: FORECOURT },
]

export const keepOut = () => [
  { ring: box(CANOPY.s0, CANOPY.s1, CANOPY.d0, CANOPY.d1), height: CANOPY.ridge },
  ...[[PRICES.s, 29.2], CUBE, CUP, LAMP, ...FLAGS].map(([s, d]) => box(s - 1.4, s + 1.4, d - 1.4, d + 1.4)),
]

const WALL = rgb('#4a4541')
const END = rgb('#9a958c')
const TRIM = rgb('#2a2a2b')
const PALE = rgb('#c9c8c2')
const SOFFIT = rgb('#cfc5b2')
const RAFTER = rgb('#80715f')
const ORANGE = rgb('#d9662a')
const PUMP = rgb('#8f9396')
const DARK = rgb('#26282a')
const KERB = rgb('#8a8a86')
const DEEP_RED = rgb('#a3192a')
const RED = [0.95, 0.018, 0.014]
const DIM_RED = [0.5, 0.02, 0.025]
const AMBER = [1.05, 0.3, 0.02]
const YELLOW = [1.05, 0.62, 0.08]
const WHITE = [0.9, 0.93, 0.97]
const LAMPLIGHT = [3, 3, 2.8]
const DIGIT = [1.5, 0.05, 0.015]
const GREEN = [0.05, 0.42, 0.24]
const SLATE = [0.16, 0.26, 0.3]

export function build(ctx, { ground, far }) {
  const random = rng(ids[0])
  const base = ground(...at(13, 10))
  const y = (h) => base + h
  const up = [0, 1, 0]
  const [n, r] = [[FRONT.n[0], 0, FRONT.n[1]], [FRONT.r[0], 0, FRONT.r[1]]]
  const minus = (v) => v.map((k) => -k)
  const footAt = (s, d) => ground(...at(s, d))
  const quad = (builder, points, normal, colour) => builder.poly(points.map(([s, h, d]) => FRONT.at(s, y(h), d)), normal, colour)
  const solid = (s0, s1, d0, d1, height) => ctx.colliders.push({ ring: box(s0, s1, d0, d1), ...(height && { y1: base + height }) })
  const post = (s, d, radius) => {
    const [x, z] = at(s, d)
    ctx.colliders.push({ x, z, r: radius })
  }
  const column = (s, d, top, radius, colour = PALE, sides = 10) => {
    const [x, z] = at(s, d)
    columnAt(ctx.paint, [x, ground(x, z) - 0.2, z], top, radius, colour, far ? 5 : sides)
    post(s, d, radius)
  }
  /** Frame that starts at a place of the site and looks to the north-west (-1) or the south-east (1). */
  const sideways = (s, d, way) => within(FRONT, s, d, [way, 0])

  shop()
  canopy()
  ISLANDS.forEach(island)
  PUMPS.forEach(pump)
  stands()
  priceSign()
  cube()
  cup()
  lampPost()
  for (const [s, d] of FLAGS) column(s, d, footAt(s, d) + 6.8, 0.05, PALE, 6)

  /** White disc with a red K, on a wall or on a sign. */
  function badge(wall, s, h, radius, d, white = WHITE) {
    disc(ctx.glow, wall, { s, y: h, r: radius, d, colour: white, parts: far ? 12 : 24 })
    lettering(ctx.glow, wall, 'K', { s, y: h - radius * 0.55, height: radius * 1.1, width: radius * 0.85, weight: 0.27, lean: 0.12, d: d + 0.005, depth: 0.012, colour: RED, font: BRAND, sides: false })
  }

  function shop() {
    const { length: L, depth: D, eaves, ridge } = SHOP
    const front = FRONT
    const [left, right] = [sideways(0, 0, -1), sideways(L, 0, 1)]
    const back = within(FRONT, L, -D, [0, -1])
    solid(0, L, -D, 0)
    const low = Math.min(...[[0, 0], [L, 0], [L, -D], [0, -D]].map((p) => footAt(...p))) - 0.4
    const [e, m] = [y(eaves), -D / 2]
    face(ctx.plaster, front, 0, L, low, e, WALL)
    face(ctx.plaster, back, 0, L, low, e, WALL)
    for (const [s, normal, colour] of [[0, minus(r), END], [L, r, WALL]]) ctx.plaster.poly([[low, 0], [e, 0], [y(ridge), m], [e, -D], [low, -D]].map(([h, d]) => FRONT.at(s, h, d)), normal, colour)
    // Low roof with a ridge along the shop, and two gables across it.
    const slope = [(ridge - eaves) / (D / 2), 1]
    for (const [d, way] of [[0.2, 1], [-D - 0.2, -1]]) quad(ctx.snow, [[-0.15, eaves, d], [L + 0.15, eaves, d], [L + 0.15, ridge, m], [-0.15, ridge, m]], n.map((v, i) => v * slope[0] * way + up[i]), SNOW)
    for (const [s, half, top] of [[12.8, 4.6, 5.25], [27.3, 2.9, 5.25]]) {
      for (const way of [-1, 1]) quad(ctx.snow, [[s, top, 0.2], [s, top, -D - 0.2], [s + way * half, eaves, -D - 0.2], [s + way * half, eaves, 0.2]], r.map((v, i) => v * way * 0.2 + up[i]), SNOW)
      for (const [d, normal] of [[0.02, n], [-D - 0.02, minus(n)]]) quad(ctx.plaster, [[s - half, eaves, d], [s + half, eaves, d], [s, top, d]], normal, WALL)
    }
    for (const wall of [front, back]) ctx.metal.box(wall, -0.15, L + 0.15, y(eaves - 0.25), y(eaves + 0.02), 0, 0.22, TRIM)
    for (const wall of [left, right]) {
      const [a, b] = wall === left ? [-D, 0] : [0, D]
      ctx.metal.box(wall, a, b, y(eaves - 0.25), y(eaves), 0, 0.12, TRIM)
    }

    const shopWindow = (wall, s0, s1, h0, h1, bays, level = 1) => {
      const seed = plainSeed(random, true)
      const step = (s1 - s0) / bays
      for (let k = 0; k < bays; k++) {
        glass(ctx, wall, s0 + k * step, s0 + (k + 1) * step, y(h0), y(h1), seed, level, 0.02)
        if (!far) ctx.metal.box(wall, s0 + k * step - 0.04, s0 + k * step + 0.04, y(h0), y(h1), 0, 0.09, DARK)
      }
      if (far) return
      ctx.metal.box(wall, s1 - 0.04, s1 + 0.04, y(h0), y(h1), 0, 0.09, DARK)
      for (const h of [h0, h1]) ctx.metal.box(wall, s0, s1, y(h) - 0.04, y(h) + 0.04, 0, 0.09, DARK)
    }

    // Large window at the end towards Soola street, with lit boards at its top and pictures below.
    const wide = [-9.7, -1.2]
    shopWindow(left, ...wide, 0.35, 3.6, 4)
    for (const [k, colour] of [RED, YELLOW, YELLOW, AMBER].entries()) {
      const s = wide[1] - 0.25 - k * 2.12
      ctx.glow.box(left, s - 1.6, s, y(2.75), y(3.4), 0.05, 0.12, colour.map((v) => v * 0.8))
      if (k % 2 === 0) picture(left, s - 1.7, s - 0.1, y(0.55), y(2.35), 0.05)
    }
    ctx.field.add(...left.at(-5.5, y(2.4), 1.8), '#ffcf8a', 13, 11)

    // The front, from the left: a red board, a machine in a lit niche, a wall lamp and a poster.
    ctx.glow.box(front, 0.15, 1.5, y(1.1), y(1.75), 0, 0.08, DIM_RED)
    ctx.glow.box(front, 1.75, 2.55, y(1.9), y(2.85), 0, 0.14, AMBER)
    disc(ctx.glow, front, { s: 2.15, y: y(2.3), r: 0.3, d: 0.15, colour: WHITE, parts: 14 })
    ctx.metal.box(front, 1.75, 2.55, y(0), y(1.9), 0, 0.12, PUMP)
    ctx.glow.box(front, 1.9, 2.4, y(1), y(1.75), 0.12, 0.13, [0.3, 0.6, 0.95])
    ctx.metal.box(front, 3.85, 4.15, y(3.2), y(3.32), 0, 0.3, TRIM)
    ctx.glow.poly([[3.88, 3.19, 0.05], [4.12, 3.19, 0.05], [4.12, 3.19, 0.27], [3.88, 3.19, 0.27]].map(([s, h, d]) => FRONT.at(s, y(h), d)), minus(up), LAMPLIGHT)
    ctx.field.add(...front.at(4, y(2.9), 0.5), '#ffedd0', 8, 7)
    picture(front, 4.9, 6.5, y(0.4), y(2.4), 0)
    ctx.glow.box(front, 6.65, 7.2, y(0.75), y(2.65), 0, 0.12, [0.6, 0.78, 0.95])

    // Doors under the canopy, with a red sign above them.
    shopWindow(front, 9.4, 13.2, 0.7, 2.7, 3)
    shopWindow(front, 14.2, 16.1, 0.05, 2.6, 2, 1.05)
    shopWindow(front, 16.5, 22.6, 0.7, 2.7, 4)
    ctx.glow.box(front, 13.5, 16.6, y(2.85), y(3.85), 0, 0.16, RED)
    lettering(ctx.glow, front, 'CIRCLE', { s: 14.5, y: y(3.17), height: 0.36, width: 1.65, weight: 0.19, d: 0.165, depth: 0.012, colour: WHITE, font: BRAND, sides: false })
    badge(front, 16, y(3.35), 0.36, 0.17)
    ctx.field.add(...front.at(15.2, y(2.2), 1.4), '#ffe2b8', 12, 9)
    // The yard side has a door for goods and a few small windows.
    for (const s of [6, 11, 24]) shopWindow(back, s, s + 1.4, 1.5, 2.4, 1, 0.5)
    ctx.metal.box(back, 16, 18, y(0), y(2.4), 0, 0.06, PUMP)
    ctx.field.add(...back.at(17, y(2.8), 0.8), '#ffe2b8', 6, 8)
  }

  /** Red picture with round yellow shapes. The real posters show food. */
  function picture(wall, s0, s1, h0, h1, d) {
    const [w, h, m] = [s1 - s0, h1 - h0, (s0 + s1) / 2]
    ctx.glow.box(wall, s0, s1, h0, h1, d, d + 0.05, DIM_RED)
    for (const [k, [u, v, size]] of [[0, 0.24, 0.36], [0, 0.45, 0.25], [0, 0.62, 0.15]].entries()) disc(ctx.glow, wall, { s: m + u * w, y: h0 + v * h, r: size * w, d: d + 0.055 + k * 0.004, colour: k % 2 ? AMBER : [1, 0.42, 0.06], parts: 12 })
    ctx.glow.poly([[s0 + w * 0.2, h0 + h * 0.84], [s1 - w * 0.2, h0 + h * 0.84], [s1 - w * 0.2, h0 + h * 0.91], [s0 + w * 0.2, h0 + h * 0.91]].map(([s, v]) => wall.at(s, v, d + 0.055)), [wall.n[0], 0, wall.n[1]], WHITE.map((v) => v * 0.7))
  }

  function canopy() {
    const { s0, s1, m0, m1, d0, d1, low, top, beam, ridge } = CANOPY
    const down = minus(up)
    for (const [a, b, outer, inner, way] of [[s0, m0, s0, m0, -1], [m1, s1, s1, m1, 1]]) {
      // A flat side: snow on top, a pale ceiling, a lit red edge outside and an orange beam inside.
      quad(ctx.snow, [[a, top, d0], [b, top, d0], [b, top, d1], [a, top, d1]], up, SNOW)
      quad(ctx.plaster, [[a, low, d0], [b, low, d0], [b, low, d1], [a, low, d1]], down, SOFFIT)
      quad(ctx.paint, [[inner, beam, d0], [inner, top, d0], [inner, top, d1], [inner, beam, d1]], r.map((v) => -v * way), ORANGE)
      const back = inner + way * 0.12
      quad(ctx.paint, [[back, beam, d0], [back, low, d0], [back, low, d1], [back, beam, d1]], r.map((v) => v * way), ORANGE)
      quad(ctx.paint, [[inner, beam, d0], [back, beam, d0], [back, beam, d1], [inner, beam, d1]], down, ORANGE)
      for (const d of [d0, d1]) quad(ctx.paint, [[inner, beam, d], [back, beam, d], [back, low, d], [inner, low, d]], d === d1 ? n : minus(n), ORANGE)
      quad(ctx.plaster, [[a, low, d0], [b, low, d0], [b, top, d0], [a, top, d0]], minus(n), TRIM)
      const side = way < 0 ? sideways(outer, 0, -1) : sideways(outer, 0, 1)
      // `side` counts away from the shop on one side of the canopy and towards it on the other.
      const along = (d) => -d * way
      redEdge(side, ...[along(d0), along(d1)].toSorted((p, q) => p - q))
      redEdge(within(FRONT, 0, d1, [0, 1]), a, b)
    }
    const name = sideways(s0, 0, -1)
    lettering(ctx.glow, name, 'CIRCLE', { s: 16.75, y: y(5.18), height: 0.55, width: 2.3, weight: 0.2, d: 0.13, depth: 0.05, colour: WHITE, font: BRAND, sides: !far })
    badge(name, 18.55, y(5.47), 0.56, 0.14)
    // The same name on the other side is a guess.
    const other = sideways(s1, 0, 1)
    lettering(ctx.glow, other, 'CIRCLE', { s: -17.6, y: y(5.18), height: 0.55, width: 2.3, weight: 0.2, d: 0.13, depth: 0.05, colour: WHITE, font: BRAND, sides: !far })
    badge(other, -15.8, y(5.47), 0.56, 0.14)

    // Raised middle: two slopes on rafters. Its ends are open.
    const rise = (ridge - top) / (RIDGE - m0)
    for (const [edge, way] of [[m0, -1], [m1, 1]]) {
      const tilt = r.map((v, i) => v * way * rise + up[i])
      const slab = (h, builder, normal, colour) => quad(builder, [[edge, top + h, d0], [RIDGE, ridge + h, d0], [RIDGE, ridge + h, d1], [edge, top + h, d1]], normal, colour)
      slab(0.12, ctx.snow, tilt, SNOW)
      slab(0, ctx.plaster, minus(tilt), SOFFIT)
      for (const [d, normal] of [[d0, minus(n)], [d1, n]]) quad(ctx.paint, [[edge, top - 0.02, d], [RIDGE, ridge - 0.02, d], [RIDGE, ridge + 0.13, d], [edge, top + 0.13, d]], normal, SOFFIT)
      quad(ctx.snow, [[edge, top, d0], [edge, top + 0.12, d0], [edge, top + 0.12, d1], [edge, top, d1]], r.map((v) => v * way), SNOW)
      if (far) continue
      for (let k = 0; k <= 6; k++) {
        const d = d0 + 0.25 + ((d1 - d0 - 0.5) * k) / 6
        for (const [e, normal] of [[-0.06, minus(n)], [0.06, n]]) quad(ctx.paint, [[edge, top, d + e], [RIDGE, ridge, d + e], [RIDGE, ridge - 0.22, d + e], [edge, top - 0.22, d + e]], normal, RAFTER)
        quad(ctx.paint, [[edge, top - 0.22, d - 0.06], [RIDGE, ridge - 0.22, d - 0.06], [RIDGE, ridge - 0.22, d + 0.06], [edge, top - 0.22, d + 0.06]], minus(tilt), RAFTER)
      }
    }
    // Ties between the two beams carry the lamps of the middle part.
    for (const d of [1.3, ...ISLANDS]) ctx.metal.box(within(FRONT, 0, d, [0, 1]), m0, m1, y(4.72), y(4.88), -0.06, 0.06, PALE, { back: true })

    for (const [s, d] of COLUMNS) column(s, d, y(beam), 0.19, PALE)
    const lamp = (s, d, h) => {
      const shape = new THREE.CircleGeometry(0.17, far ? 5 : 10).rotateX(Math.PI / 2)
      const [x, , z] = FRONT.at(s, 0, d)
      ctx.glow.add(shape, new THREE.Matrix4().makeTranslation(x, y(h), z), LAMPLIGHT)
    }
    for (const d of [2.5, 6.5, 10.5, 14.5, 17.8]) for (const s of [6.3, 19.9]) lamp(s, d, low - 0.01)
    for (const d of [1.3, ...ISLANDS]) for (const s of [11, 15.2]) lamp(s, d, 4.71)
    for (const d of [3.5, 10, 16.5]) for (const s of [6.4, 13.1, 19.8]) ctx.field.add(...FRONT.at(s, y(3), d), '#fff2dc', 20, 11)
    for (const d of [5, 15]) ctx.field.add(...FRONT.at(s0 - 1, y(5.4), d), '#ff3a24', 5, 8)
  }

  /** Lit red edge of the canopy, with a white line along its foot. */
  function redEdge(wall, a, b) {
    const { low, top } = CANOPY
    ctx.glow.box(wall, a, b, y(low), y(top), 0, 0.1, RED)
    ctx.glow.box(wall, a + 0.3, b - 0.3, y(low + 0.05), y(low + 0.13), 0.1, 0.12, [1, 0.5, 0.48])
    if (!far) for (let s = a + 2.4; s < b - 0.5; s += 2.4) ctx.glow.box(wall, s - 0.02, s + 0.02, y(low), y(top), 0.1, 0.105, DIM_RED)
  }

  function island(d) {
    for (const [a, b] of [[5.2, 9.6], [16.6, 21]]) {
      ctx.plaster.box(within(FRONT, 0, d, [0, 1]), a, b, y(-0.2), y(0.13), -0.6, 0.6, KERB, { back: true })
      // Red bin beside each column.
      const s = a < 10 ? 9.1 : 17.1
      ctx.paint.box(within(FRONT, 0, d, [0, 1]), s - 0.14, s + 0.14, y(0.13), y(1.45), -0.14, 0.14, DEEP_RED, { back: true })
      solid(s - 0.14, s + 0.14, d - 0.14, d + 0.14)
    }
  }

  function pump([s, d]) {
    const [half, thick, top] = [0.85, 0.32, 2.15]
    solid(s - half, s + half, d - thick, d + thick)
    const middle = within(FRONT, s, d, [0, 1])
    ctx.paint.box(middle, -half, half, y(0.13), y(top), -thick, thick, PUMP, { back: true })
    for (const e of [-half + 0.1, half - 0.1]) ctx.metal.box(middle, e - 0.04, e + 0.04, y(top), y(3.35), -0.04, 0.04, PALE, { back: true })
    for (const way of [1, -1]) {
      const wall = within(FRONT, s, d + way * thick, [0, way])
      // Hoses at one side, and the screen above a red panel at the other.
      ctx.paint.box(wall, -half + 0.05, -0.1, y(0.35), y(2), 0, 0.03, DARK)
      if (!far) for (let k = 0; k < 4; k++) {
        const e = -half + 0.16 + k * 0.17
        ctx.paint.box(wall, e - 0.035, e + 0.035, y(1.05), y(1.5), 0.03, 0.14, k === 3 ? DARK : [DEEP_RED, PUMP, ORANGE][k])
        ctx.paint.box(wall, e - 0.015, e + 0.015, y(0.45), y(1.05), 0.03, 0.07, TRIM)
      }
      ctx.glow.box(wall, 0.1, 0.62, y(1.5), y(1.85), 0, 0.03, [0.55, 0.75, 0.85])
      ctx.glow.box(wall, 0, half - 0.05, y(0.45), y(1.2), 0, 0.03, DIM_RED)
      ctx.glow.box(wall, 0, half - 0.05, y(0.3), y(0.45), 0, 0.035, YELLOW.map((v) => v * 0.6))
      const board = within(FRONT, s, d, [0, way])
      ctx.glow.box(board, -0.75, 0.75, y(2.55), y(3.3), 0.045, 0.1, RED)
      ctx.glow.box(board, -0.75, 0.75, y(2.55), y(2.68), 0.1, 0.105, YELLOW)
      ctx.glow.box(board, -0.45, 0.45, y(2.9), y(3.08), 0.1, 0.105, WHITE)
    }
  }

  /** Tall red boards and a bin on the forecourt. */
  function stands() {
    for (const [s, d, height] of STANDS) {
      solid(s - 0.38, s + 0.38, d - 0.2, d + 0.2)
      ctx.paint.box(within(FRONT, s, d, [0, 1]), -0.38, 0.38, y(0) - 0.1, y(height), -0.2, 0.2, DEEP_RED, { back: true })
      for (const way of [1, -1]) {
        const wall = within(FRONT, s, d + way * 0.2, [0, way])
        if (height > 1.5) disc(ctx.glow, wall, { s: 0, y: y(height * 0.62), r: 0.28, d: 0.01, colour: AMBER, parts: 12 })
        ctx.glow.box(wall, -0.25, 0.25, y(height - 0.28), y(height - 0.16), 0, 0.01, WHITE.map((v) => v * 0.6))
      }
    }
  }

  /** Sign with the prices on two posts beside the pavement. Both sides are equal. */
  function priceSign() {
    const { s, d0, d1 } = PRICES
    const foot = footAt(s, (d0 + d1) / 2)
    const h = (v) => foot + v
    for (const d of [d0, d1]) {
      ctx.paint.box(within(FRONT, s, d, [0, 1]), -0.11, 0.11, footAt(s, d) - 0.3, h(8.9), -0.09, 0.09, PALE, { back: true })
      post(s, d, 0.13)
    }
    const width = d1 - d0 - 0.18
    for (const way of [-1, 1]) {
      const wall = within(FRONT, s, (d0 + d1) / 2, [way, 0])
      const half = width / 2
      const reader = wall.r[0] * wall.n[1] - wall.r[1] * wall.n[0] > 0 ? 1 : -1
      const slab = (y0, y1, colour, builder = ctx.glow) => builder.box(wall, -half, half, h(y0), h(y1), 0, 0.1, colour)
      slab(1.75, 3.45, DIM_RED)
      slab(3.95, 6.55, [0.3, 0.02, 0.035])
      slab(6.55, 8.85, RED)
      ctx.metal.box(wall, -half, half, h(3.88), h(3.95), 0, 0.12, PALE)
      // White and orange waves below the round sign.
      const wave = (y0, y1, colour, d) => {
        const n = far ? 4 : 10
        const curve = (u) => 0.32 * u * u
        for (let k = 0; k < n; k++) {
          const [u, v] = [k / n, (k + 1) / n]
          const x = (t) => reader * (t * width - half)
          ctx.glow.poly([[x(u), y0 && y0 + curve(u)], [x(v), y0 && y0 + curve(v)], [x(v), y1 + curve(v)], [x(u), y1 + curve(u)]].map(([a, b]) => wall.at(a, h(b || 6.55), d)), [wall.n[0], 0, wall.n[1]], colour)
        }
      }
      wave(0, 6.78, AMBER, 0.105)
      wave(6.78, 6.9, WHITE, 0.107)
      badge(wall, 0, h(7.95), 0.78, 0.11)
      const place = (u) => reader * u * half
      const shape = (points, c, colour, d = 0.125) => ctx.glow.poly(points.map(([a, b]) => wall.at(c + a, h(b), d)), [wall.n[0], 0, wall.n[1]], colour)
      const bolt = (c, middle, size, colour) => {
        for (const k of [1, -1]) shape([[0.12, 0.5], [-0.28, -0.08], [0.06, -0.08], [0.1, 0.08]].map(([a, b]) => [reader * k * a * size, middle + k * b * size]), c, colour, 0.13)
      }
      const [car, wash, power] = [-0.62, 0, 0.62].map(place)
      for (const c of [car, wash, power]) ctx.glow.box(wall, c - 0.27, c + 0.27, h(5.95), h(6.48), 0.1, 0.12, WHITE)
      for (const e of [-0.09, 0.09]) bolt(car + e, 6.215, 0.2, YELLOW)
      for (const e of [-0.12, 0, 0.12]) disc(ctx.glow, wall, { s: wash + e, y: h(6.33), r: 0.025, d: 0.125, colour: SLATE, parts: 6 })
      shape([[-0.2, 6.05], [0.2, 6.05], [0.2, 6.15], [-0.2, 6.15]], wash, SLATE)
      shape([[-0.13, 6.15], [0.13, 6.15], [0.08, 6.25], [-0.08, 6.25]], wash, SLATE)
      disc(ctx.glow, wall, { s: power, y: h(6.21), r: 0.2, d: 0.125, colour: RED, parts: 14 })
      bolt(power, 6.21, 0.26, WHITE)
      for (const [y0, kind, price, colour] of [[5.2, '95', '1.699', GREEN], [4.45, 'D', '1.899', SLATE]]) {
        const c = place(-0.68)
        ctx.glow.box(wall, c - 0.27, c + 0.27, h(y0), h(y0 + 0.6), 0.1, 0.12, colour)
        lettering(ctx.glow, wall, kind, { s: c, y: h(y0 + 0.17), height: 0.28, width: kind === 'D' ? 0.2 : 0.36, weight: 0.2, d: 0.12, depth: 0.01, colour: WHITE, font: BRAND, sides: false })
        lettering(ctx.glow, wall, price, { s: place(0.26), y: h(y0 + 0.08), height: 0.44, width: 1.24, weight: 0.17, lean: 0.08, d: 0.105, depth: 0.012, colour: DIGIT, font: BRAND, sides: false })
      }
      // The banner has soft shapes in place of its advert.
      for (const [u, v, size, colour] of [[0.42, 2.55, 0.42, AMBER], [0.12, 2.35, 0.3, [1, 0.42, 0.06]], [0.7, 2.9, 0.2, YELLOW]]) disc(ctx.glow, wall, { s: place(u), y: h(v), r: size, d: 0.105 + size * 0.06, colour, parts: 14 })
      for (const [u, v, w] of [[-0.55, 3.05, 0.35], [-0.62, 2.7, 0.26]]) ctx.glow.box(wall, place(u) - w, place(u) + w, h(v), h(v + 0.12), 0.1, 0.105, WHITE.map((k) => k * 0.6))
      ctx.field.add(...wall.at(0, h(6.4), 1.3), '#ff6a48', 9, 10)
      ctx.field.add(...wall.at(0, h(2.4), 1.2), '#ff8a68', 4, 7)
    }
  }

  function cube() {
    const [s, d] = CUBE
    const foot = footAt(s, d)
    const [y0, half] = [foot + 3.2, 0.46]
    column(s, d, y0, 0.055, PALE, 8)
    for (const out of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const wall = within(FRONT, s + out[0] * half, d + out[1] * half, out)
      ctx.glow.poly([[-half, y0], [half, y0], [half, y0 + 2 * half], [-half, y0 + 2 * half]].map(([a, b]) => wall.at(a, b, 0)), [wall.n[0], 0, wall.n[1]], RED)
      ctx.glow.poly([[-0.4, y0 + 0.06], [0.4, y0 + 0.06], [0.4, y0 + 0.86], [-0.4, y0 + 0.86]].map(([a, b]) => wall.at(a, b, 0.01)), [wall.n[0], 0, wall.n[1]], [0.72, 0.26, 0.12])
      disc(ctx.glow, wall, { s: 0, y: y0 + half, r: 0.36, d: 0.02, colour: [0.95, 0.9, 0.82], parts: far ? 10 : 20 })
    }
    const lid = box(s - half, s + half, d - half, d + half)
    ctx.snow.poly(lid.map(([x, z]) => [x, y0 + 2 * half + 0.03, z]), up, SNOW)
    ctx.glow.poly(lid.map(([x, z]) => [x, y0, z]), minus(up), DIM_RED)
    ctx.field.add(...FRONT.at(s, y0 + 0.4, d), '#ffb08c', 14, 11)
  }

  /** Bin in the form of a paper cup. */
  function cup() {
    const [s, d] = CUP
    const [x, z] = at(s, d)
    const foot = ground(x, z)
    const sides = far ? 6 : 16
    const put = (geometry, h, builder, colour) => builder.add(geometry, new THREE.Matrix4().makeTranslation(x, foot + h, z), colour)
    put(new THREE.CylinderGeometry(0.44, 0.33, 1.2, sides, 1, true), 0.72, ctx.paint, DEEP_RED)
    put(new THREE.CylinderGeometry(0.34, 0.42, 0.14, sides, 1, true), 0.05, ctx.paint, DARK)
    put(new THREE.CylinderGeometry(0.4, 0.46, 0.12, sides), 1.38, ctx.paint, DARK)
    for (const out of [[-0.6, 0.8], [0.8, 0.6], [-0.6, -0.8]]) badge(within(FRONT, s, d, out), 0, foot + 0.78, 0.24, 0.42, [0.8, 0.8, 0.8])
    ctx.colliders.push({ x, z, r: 0.44 })
  }

  function lampPost() {
    const [s, d] = LAMP
    const top = footAt(s, d) + 5.4
    column(s, d, top, 0.07, PALE, 8)
    const arm = within(FRONT, s, d, [1, 0])
    ctx.metal.box(arm, -0.12, 0.12, top, top + 0.1, -0.1, 0.75, PALE, { back: true })
    ctx.glow.poly([[-0.1, 0.1], [0.1, 0.1], [0.1, 0.7], [-0.1, 0.7]].map(([a, e]) => arm.at(a, top - 0.01, e)), minus(up), [6, 5.4, 4.4])
    // A small red board hangs on the post.
    ctx.glow.box(within(FRONT, s, d, [-1, 0]), 0.08, 1.05, top - 2.4, top - 1.8, -0.04, 0.04, DIM_RED, { back: true })
    ctx.field.add(...arm.at(0, top - 0.3, 0.5), '#ffeccd', 40, 18)
  }
}
