import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { lerp, steps } from '../parts/span.js'
import { CONCRETE, F, GLASS, LAMP, SHADE, WHITE, block, cover, facing, flipped, rail, spot, wallAlong } from './frame.js'
import { roofAt } from './shell.js'

const DOOR = rgb('#aab4bb')
const DARK = rgb('#39424a')
const TRODDEN = rgb('#aeb4bf')

/** The steps are parts of circles. `r` is the distance from the axis point of a circle to the audience, so r = t in the middle. */
const BEND = 0.0083
const arc = (r, u0, u1, count) => steps(u0, u1, count).map((u) => [u, r + BEND * u * u])
const roundOf = ([u, t]) => t - BEND * u * u

// Heights from the laser scan, and the number of steps from photos.
const FLOOR = 3.1
const RISE = 0.4
const LOW = { from: 13.6, run: 0.87, count: 14, wing: 8 }
/** The walkway in the middle of the steps is as high as the ring around the grounds. */
export const LEVEL = FLOOR + LOW.count * RISE
const WALK = LOW.from - LOW.count * LOW.run
const HIGH = { run: 1.5, count: 10, w0: 19.4, w1: 15.5 }
/** The wall below the middle of the steps. The steps at both sides of it go down to the ground. */
const WALL = { half: 16.6, r: LOW.from - LOW.wing * LOW.run, top: FLOOR + LOW.wing * RISE }
const TOP = LEVEL + HIGH.count * RISE

// Outlines on the north-west side. The other side is the same within 0.7 m.
const SIDE = [[31.8, 21.9], [29.1, 12.6], [31.9, 6.2]]
const REAR = [[26.7, -1.2], [25.8, -4.4], [23.8, -7.6], [20.3, -12.2], [15.2, -15.6]]
const BACK = steps(-15.2, 15.2, 10).map((u) => [u, -20.1 + 0.0195 * u * u])
const wide = (t) => (t > 12.6 ? 29.1 + (t - 12.6) * 0.29 : 29.1 + (12.6 - t) * 0.43)
const sideAt = (r) => wide(r + BEND * 900)
const highHalf = (k) => lerp(HIGH.w0, HIGH.w1, k / HIGH.count)

/** Height of the steps as one slope. */
function rake(r) {
  if (r > WALK) return FLOOR + Math.min(1, Math.max(0, (LOW.from - r) / (LOW.from - WALK))) * (LEVEL - FLOOR)
  return LEVEL + Math.min(1, Math.max(0, -r / (HIGH.count * HIGH.run))) * (TOP - LEVEL)
}

const outline = [...arc(LOW.from, -31.6, 31.6, 16), ...SIDE.slice(1), ...REAR, ...[...BACK].reverse(), ...flipped([...REAR].reverse()), ...flipped([...SIDE.slice(1)].reverse())]

/** People walk on the steps. In front of the wall they walk on the ground. */
export const stageDeck = (placeOf) => ({
  ring: outline.map(spot),
  height: (x, z) => {
    const [u, t] = placeOf(x, z)
    const r = roundOf([u, t])
    if (Math.abs(u) < WALL.half && r > WALL.r) return -99
    if (r > 0) return rake(r)
    return Math.abs(u) < highHalf(Math.min(HIGH.count, -r / HIGH.run)) ? rake(r) : LEVEL
  },
})

export function stage(ctx, far) {
  const { plaster } = ctx
  rows(ctx, far)
  const front = arc(WALL.r, -WALL.half, WALL.half, far ? 4 : 12)
  for (let i = 1; i < front.length; i++) {
    const [a, b] = [front[i - 1], front[i]]
    plaster.poly([F.at(a[0], FLOOR - 0.4, a[1]), F.at(b[0], FLOOR - 0.4, b[1]), F.at(b[0], WALL.top, b[1]), F.at(a[0], WALL.top, a[1])], facing(a[1] - b[1], b[0] - a[0]), WHITE)
  }
  for (const u of [-5.4, 5.4]) {
    const t = WALL.r + BEND * u * u + 0.04
    plaster.poly([[u - 0.8, FLOOR], [u + 0.8, FLOOR], [u + 0.8, FLOOR + 2.3], [u - 0.8, FLOOR + 2.3]].map(([a, y]) => F.at(a, y, t + (a - u) * 2 * BEND * u)), facing(0, 1), DOOR)
  }
  walls(ctx, far)
  rail(ctx, arc(WALL.r - 0.15, -WALL.half, WALL.half, 10), () => WALL.top, { far })
  rail(ctx, arc(WALK - 0.1, -HIGH.w0, -1, 6), () => LEVEL, { far })
  rail(ctx, arc(WALK - 0.1, 1, HIGH.w0, 6), () => LEVEL, { far })
  house(ctx, far)
  lights(ctx)
}

function rows({ plaster, snow }, far) {
  const quad = (builder, [a, b], [c, d], y0, y1, normal, colour) => builder.poly([F.at(a[0], y0, a[1]), F.at(b[0], y0, b[1]), F.at(d[0], y1, d[1]), F.at(c[0], y1, c[1])], normal, colour)
  /** One step between u0 and u1. The wind blows snow on the places that the roof does not cover. */
  const row = (r, run, y, u0, u1, rise = RISE) => {
    const count = Math.max(1, Math.ceil((u1 - u0) / (far ? 14 : 4.5)))
    const [near, back] = [arc(r, u0, u1, count), arc(r - run, u0, u1, count)]
    for (let i = 0; i < count; i++) {
      const u = (near[i][0] + near[i + 1][0]) / 2
      const open = Math.abs(u) > 23 && r > 3
      quad(plaster, [near[i], near[i + 1]], [near[i], near[i + 1]], y - rise, y, facing(near[i][1] - near[i + 1][1], near[i + 1][0] - near[i][0]), SHADE)
      quad(open ? snow : plaster, [near[i], near[i + 1]], [back[i], back[i + 1]], y, y, [0, 1, 0], open ? TRODDEN : CONCRETE)
    }
  }
  const join = far ? 2 : 1
  for (let k = 0; k < LOW.count; k += join) {
    const [r, y] = [LOW.from - k * LOW.run, FLOOR + (k + join) * RISE]
    const w = sideAt(r - LOW.run / 2)
    const parts = k < LOW.wing ? [[-w, -WALL.half], [WALL.half, w]] : [[-w, w]]
    for (const [u0, u1] of parts) row(r, LOW.run * join, y, u0, u1, RISE * join)
    if (k < LOW.wing) for (const side of [-1, 1]) {
      const [t0, t1] = [r, r - LOW.run * join].map((v) => v + BEND * WALL.half ** 2)
      plaster.poly([[t0, FLOOR - 0.3], [t1, FLOOR - 0.3], [t1, y], [t0, y]].map(([t, h]) => F.at(WALL.half * side, h, t)), facing(-side, 0), CONCRETE)
    }
  }
  for (let k = 0; k < HIGH.count; k += join) row(-k * HIGH.run, HIGH.run * join, LEVEL + (k + join) * RISE, -highHalf(k), highHalf(k), RISE * join)
  // The walkway, the floor at both sides of the upper steps, and the floor behind them.
  cover(plaster, [...arc(WALK, -HIGH.w0, HIGH.w0, 10), ...arc(0, HIGH.w0, -HIGH.w0, 10)], LEVEL, CONCRETE)
  const last = -HIGH.count * HIGH.run
  const beside = [...arc(WALK, HIGH.w0, 31, 3), SIDE[2], ...REAR, [HIGH.w1, last + BEND * HIGH.w1 ** 2], [HIGH.w0, BEND * HIGH.w0 ** 2]]
  for (const part of [beside, flipped(beside)]) cover(plaster, part, LEVEL, CONCRETE)
  cover(plaster, [...arc(last, -HIGH.w1, HIGH.w1, 8), ...[...BACK].reverse()], TOP, CONCRETE)
}

function walls(ctx, far) {
  const { plaster } = ctx
  const low = FLOOR - 0.5
  for (const line of [SIDE, flipped(SIDE)]) {
    const spots = far ? line : [line[0], [lerp(line[0][0], line[1][0], 0.85), lerp(line[0][1], line[1][1], 0.85)], ...line.slice(1)]
    wallAlong(plaster, spots, low, (p) => rake(roundOf(p)) + 1, CONCRETE, { top: SNOW })
    block(ctx, line, 0.25)
  }
  for (const line of [REAR, flipped(REAR)]) {
    wallAlong(plaster, line, low, LEVEL + 1, CONCRETE, { top: SNOW })
    block(ctx, line, 0.25)
  }
  // The ring joins the stage here, above the open passage to the yard.
  for (const line of [[SIDE[2], REAR[0]], flipped([SIDE[2], REAR[0]])]) {
    wallAlong(plaster, line, low, LEVEL - 0.02, CONCRETE)
    block(ctx, line, 0.25, { y1: LEVEL - 1 })
  }
  wallAlong(plaster, BACK, low, ([u]) => 14.8 - 0.0035 * u * u, CONCRETE, { half: 0.2, top: SNOW })
  block(ctx, BACK, 0.3)
  const [a, b] = [[HIGH.w0, BEND * HIGH.w0 ** 2], [HIGH.w1, -HIGH.count * HIGH.run + BEND * HIGH.w1 ** 2]]
  for (const line of [[a, b, REAR.at(-1)], flipped([a, b, REAR.at(-1)])]) {
    wallAlong(plaster, line, LEVEL - 0.1, (_, i) => [LEVEL + 1.2, TOP + 1.2, TOP + 1.2][i], CONCRETE)
    block(ctx, line, 0.25, { y0: LEVEL - 1 })
  }
  block(ctx, arc(WALL.r, -WALL.half, WALL.half, 8), 0.2)
}

/** Flat house with the rooms of the singers behind the steps. Photos show its side only, and its windows are a guess. */
function house(ctx, far) {
  const { plaster, window } = ctx
  const y0 = FLOOR - 0.3
  for (const [u0, u1, t0, top] of [[-6.8, 5.5, -25.3, 14.5], [5.5, 10.3, -23.4, 11.6], [-11.8, -6.8, -23.2, 10.6]]) {
    plaster.box(F, u0, u1, y0, top, t0, -17, CONCRETE, { back: true, topColour: SNOW })
    const wall = { r: [-F.r[0], -F.r[1]], n: [-F.n[0], -F.n[1]], at: (s, y, d = 0) => F.at(-s, y, t0 - d) }
    for (let y = FLOOR + 1.1; y < top - 1.6; y += 3.3) for (const u of steps(u0 + 1.4, u1 - 1.4, Math.max(1, Math.round((u1 - u0) / 3)))) {
      window.poly([[-0.6, 0], [0.6, 0], [0.6, 1.2], [-0.6, 1.2]].map(([s, h]) => wall.at(-u + s, y + h, 0.03)), [wall.n[0], 0, wall.n[1]], [1, 1, 1], [[1, 0], [0, 0], [0, 1], [1, 1]], [1.2, 1.2, 0.34, u < 0 && y < 7 ? 0.7 : 0.02])
    }
    ctx.colliders.push({ ring: [[u0, t0], [u1, t0], [u1, -17], [u0, -17]].map(spot), y0: -99 })
  }
  for (const side of [-1, 1]) if (!far) {
    // Three small windows and a door below the ring.
    const [a, b] = [SIDE[1], SIDE[2]].map(([u, t]) => [u * side, t])
    const at = (k, y) => F.at(lerp(a[0], b[0], k) + side * 0.19, y, lerp(a[1], b[1], k) + 0.08)
    for (const [k, w, low, high] of [[0.2, 0.06, 5.6, 6.1], [0.4, 0.06, 5.6, 6.1], [0.6, 0.06, 5.6, 6.1], [0.86, 0.075, FLOOR, 5.3]]) ctx.metal.poly([at(k - w, low), at(k + w, low), at(k + w, high), at(k - w, high)], facing(side, 0.4), DARK)
  }
}

/** Floodlights on the walkway shine up at the ceiling. They are a guess, because no photo shows the stage on a winter evening. */
function lights({ glow, field }) {
  for (const u of [-16, -8, 0, 8, 16]) {
    const t = 0.4 + BEND * u * u
    glow.box(F, u - 0.3, u + 0.3, LEVEL + 0.1, LEVEL + 0.4, t, t + 0.25, GLASS, { back: true })
  }
  // The light on the ceiling comes from many weak lamps, because one strong lamp makes a bright spot.
  for (const t of [-10, -1, 8, 16]) for (const u of [-19, -9.5, 0, 9.5, 19]) {
    if (Math.abs(u) > 15 && Math.abs(t - 1) > 12) continue
    field.add(...F.at(u, Math.max(roofAt(u, t) - 6.5, LEVEL + 3), t), LAMP, 30, 15)
  }
  for (const u of [-12, 0, 12]) field.add(...F.at(u, 7.5, 13), LAMP, 20, 13)
  for (const u of [-24, 24]) field.add(...F.at(u, 8.5, 12), LAMP, 28, 14)
}
