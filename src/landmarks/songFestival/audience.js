import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { lerp, steps } from '../parts/span.js'
import { CONCRETE, F, GLASS, LAMP, block, cover, facing, placeOf, rail, spot, wallAlong } from './frame.js'

const PLANK = rgb('#4a3530')
const BLUE = rgb('#2c5f8c')
const TRODDEN = rgb('#aeb4bf')

/** The rows of benches are circles around this place, and R is the distance from it. */
const CENTRE = -6
const reach = ([u, t]) => Math.hypot(u, t - CENTRE)

/** Blocks between the aisles of the aerial photo: the rows, and the sides [u, t] at the first and the last row. */
const LOWER = { from: 49.6, to: 78.6, sides: [[[27.8, 39.6], [41.8, 60.8]], [[18.3, 40.2], [26, 68.4]], [[16, 41], [23.8, 69.3]], [[4.1, 43.5], [4.1, 72.4]], [[-2.4, 43.5], [-2.4, 72.5]], [[-13.7, 41.8], [-20.8, 70]], [[-15.8, 41.2], [-23.2, 69.3]], [[-26.4, 36], [-40, 61.5]]] }
const UPPER = { from: 84.7, to: 102, sides: [[[48.2, 69.4], [58.6, 88.6]], [[35.6, 70.5], [42.6, 90.5]], [[33.4, 71.6], [40.4, 91.5]], [[19.6, 76.3], [22.6, 93.5]], [[17.4, 76.8], [20.3, 94]], [[4.4, 78.6], [4.4, 96]], [[-2, 78.6], [-2, 96]], [[-16, 77], [-18.6, 94.2]], [[-18.2, 76.4], [-21, 93.8]], [[-31, 72.8], [-36.6, 89]], [[-33, 71.9], [-38.8, 88]], [[-45.4, 65.2], [-52.6, 80.6]]] }
/** The last rows stand on a building above the slope. */
const HIGH = { from: 102, to: 112.2, sides: [[[38.6, 91.6], [42, 98]], [[4.4, 95.9], [4.4, 106]], [[-2, 95.9], [-2, 106]], [[-37.6, 90], [-40.6, 98.3]]] }
const LEDGE = 113.6
const EDGE = 41.8
/** Height of the slope below the benches, which the building continues. */
export const slope = (R) => 14.4 + 0.27 * (R - 102)

// Steps go down from the last row to the street, below an open frame of concrete.
const GATE = { u0: -2.4, u1: 4.4, t0: 103.2, t1: 110.5 }
const STREET = 14.05
const onStairs = (t) => lerp(slope(GATE.t0 - CENTRE), STREET, Math.min(1, Math.max(0, (t - GATE.t0) / (GATE.t1 - GATE.t0))))

const circle = (R, u0, u1, count) => steps(u0, u1, count).map((u) => [u, CENTRE + Math.sqrt(R * R - u * u)])
const sideOf = ({ from, to }, [a, b], R) => {
  const angle = ([u, t]) => Math.atan2(u, t - CENTRE)
  const at = lerp(angle(a), angle(b), (R - from) / (to - from))
  return Math.sin(at) * R
}

const BUILDING = [...circle(98, -39.5, 39.5, 12), ...circle(LEDGE, EDGE, -EDGE, 12)]

export const audienceDeck = (ground) => ({
  ring: [...BUILDING.slice(0, -6), [GATE.u1, GATE.t1 + 0.6], [GATE.u0, GATE.t1 + 0.6], ...BUILDING.slice(-6)].map(spot),
  height: (x, z) => {
    const [u, t] = placeOf(x, z)
    if (u > GATE.u0 && u < GATE.u1 && t > GATE.t0) return Math.max(onStairs(t), ground(x, z) + 0.03)
    const R = reach([u, t])
    return R > LEDGE ? -99 : Math.max(slope(R), ground(x, z) + 0.03)
  },
})

function benches(ctx, block, height, far) {
  const { wood, snow, colliders } = ctx
  const { from, to, sides } = block
  for (let k = 0; k < sides.length; k += 2) {
    const between = (R) => [sideOf(block, sides[k + 1], R), sideOf(block, sides[k], R)]
    const last = Math.floor(to - from)
    for (let i = 0; i <= last; i += far ? 2 : 1) {
      const R = from + i
      const [u0, u1] = between(R)
      const count = Math.max(1, Math.ceil((u1 - u0) / (far ? 16 : 6)))
      const [near, back] = [circle(R, u0, u1, count), circle(R + 0.42, u0, u1, count)]
      const top = near.map((p) => height(p, R) + 0.46)
      for (let j = 0; j < count; j++) {
        const at = (line, n, h) => F.at(line[n][0], top[n] + h, line[n][1])
        const n = facing(near[j][1] - near[j + 1][1], near[j + 1][0] - near[j][0])
        snow.poly([at(near, j, 0), at(near, j + 1, 0), at(back, j + 1, 0), at(back, j, 0)], [0, 1, 0], SNOW)
        for (const [line, sign] of [[near, -1], [back, 1]]) wood.poly([at(line, j, far ? -0.4 : -0.09), at(line, j + 1, far ? -0.4 : -0.09), at(line, j + 1, 0), at(line, j, 0)], n.map((v) => v * sign), PLANK)
      }
      if (!far) for (const u of steps(u0 + 0.35, u1 - 0.35, Math.max(1, Math.round((u1 - u0) / 3.2)))) {
        const [[, t]] = circle(R + 0.1, u, u, 1)
        const y = height([u, t], R)
        for (const [d, sign] of [[0, -1], [0.22, 1]]) ctx.plaster.poly([F.at(u - 0.08, y - 0.1, t + d), F.at(u + 0.08, y - 0.1, t + d), F.at(u + 0.08, y + 0.38, t + d), F.at(u - 0.08, y + 0.38, t + d)], facing(0, sign), CONCRETE)
      }
    }
    const [[a0, a1], [b0, b1]] = [between(from), between(from + last)]
    colliders.push({ ring: [...circle(from, a0, a1, 3), ...circle(from + last + 0.4, b1, b0, 3)].map(spot), y0: -99 })
  }
}

/** Swept concrete along an aisle between two lines of places. */
function aisle({ snow }, [a, b], [c, d], height, step) {
  const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)
  const mix = (p, q, k) => [lerp(p[0], q[0], k / count), lerp(p[1], q[1], k / count)]
  for (let k = 0; k < count; k++) cover(snow, [mix(a, b, k), mix(c, d, k), mix(c, d, k + 1), mix(a, b, k + 1)], (p) => height(p) + 0.05, TRODDEN)
}

export function lowerRows(ctx, { ground, far }) {
  const height = (p) => ground(...spot(p))
  benches(ctx, LOWER, height, far)
  const { sides } = LOWER
  for (const k of [1, 3, 5]) aisle(ctx, sides[k], sides[k + 1], height, 2)
  for (const [k, w] of [[0, 3.6], [7, -3.6]]) aisle(ctx, sides[k], sides[k].map(([u, t]) => [u + w, t - Math.abs(w) * 0.55]), height, 2)
}

export function upperRows(ctx, { ground, far }) {
  const height = (p) => ground(...spot(p))
  benches(ctx, UPPER, height, far)
  for (const k of [1, 3, 5, 7, 9]) aisle(ctx, UPPER.sides[k], UPPER.sides[k + 1], height, 2)
  benches(ctx, HIGH, (_, R) => slope(R), far)
  building(ctx, height, far)
  gate(ctx, far)
}

/** The rows at the top have a wall and a railing behind them. */
function building(ctx, height, far) {
  const count = far ? 8 : 24
  for (let R = 98; R < LEDGE - 0.1; R += 3.9) {
    const next = Math.min(LEDGE, R + 3.9)
    const [a, b] = [R, next].map((r) => circle(r, -EDGE + (LEDGE - r) * 0.18, EDGE - (LEDGE - r) * 0.18, count))
    for (let i = 0; i < count; i++) for (const [u0, u1] of cut(a[i][0], a[i + 1][0], next > GATE.t0 - CENTRE)) {
      const at = (line, u, r) => {
        const k = (u - a[i][0]) / (a[i + 1][0] - a[i][0])
        const [p, q] = [line[i], line[i + 1]]
        return F.at(lerp(p[0], q[0], k), slope(r) - 0.02, lerp(p[1], q[1], k))
      }
      ctx.snow.poly([at(a, u0, R), at(a, u1, R), at(b, u1, next), at(b, u0, next)], [0, 1, 0], TRODDEN)
    }
  }
  const [north, south] = [circle(LEDGE, GATE.u1, EDGE, 8), circle(LEDGE, -EDGE, GATE.u0, 8)]
  const top = slope(LEDGE) + 1
  for (const line of [north, south]) {
    wallAlong(ctx.plaster, line, (p) => height(p) - 0.6, top, CONCRETE, { top: SNOW })
    block(ctx, line, 0.25)
  }
  for (const [end, start] of [[north.at(-1), [39.2, 85]], [south[0], [-39.2, 85]]]) {
    wallAlong(ctx.plaster, [start, end], (p) => Math.min(height(p), slope(reach(p))) - 0.6, (p) => slope(reach(p)) + (p === end ? 1 : 0.35), CONCRETE, { top: SNOW })
    block(ctx, [start, end], 0.25)
  }
}

/** The parts of a piece of floor beside the steps to the street. */
function cut(u0, u1, open) {
  if (!open || u1 <= GATE.u0 || u0 >= GATE.u1) return [[u0, u1]]
  return [[u0, Math.min(u1, GATE.u0)], [Math.max(u0, GATE.u1), u1]].filter(([a, b]) => b - a > 0.01)
}

/** Open frame of concrete above the steps to the street, from two winter photos. */
function gate(ctx, far) {
  const { plaster, glow, field } = ctx
  const { u0, u1, t0, t1 } = GATE
  const count = far ? 3 : 12
  for (let k = 0; k < count; k++) {
    const [a, b] = [lerp(t0, t1, k / count), lerp(t0, t1, (k + 1) / count)]
    const [y, low] = [onStairs(a), onStairs(b)]
    ctx.snow.poly([F.at(u0, y, a), F.at(u1, y, a), F.at(u1, y, b), F.at(u0, y, b)], [0, 1, 0], TRODDEN)
    plaster.poly([F.at(u0, low - (k === count - 1 ? 0.5 : 0), b), F.at(u1, low - (k === count - 1 ? 0.5 : 0), b), F.at(u1, y, b), F.at(u0, y, b)], facing(0, 1), CONCRETE)
  }
  const roof = slope(t0 - CENTRE) + 3.4
  for (const u of [u0, u1]) {
    const line = [[u, t0 - 0.4], [u, t1]]
    wallAlong(plaster, line, STREET - 0.8, (_, i) => (i ? STREET + 1.1 + 0.9 : slope(t0 - CENTRE) + 0.9), CONCRETE, { half: 0.2 })
    block(ctx, line, 0.3)
    for (const t of [t0 - 0.2, (t0 + t1) / 2, t1 - 0.2]) plaster.box(F, u - 0.28, u + 0.28, STREET, roof, t - 0.28, t + 0.28, CONCRETE, { back: true })
    plaster.box(F, u - 0.28, u + 0.28, roof, roof + 0.7, t0 - 0.48, t1 + 0.08, CONCRETE, { back: true, topColour: SNOW })
  }
  plaster.box(F, u0, u1, roof - 0.4, roof + 0.75, t0 - 0.45, t0 + 0.05, BLUE, { back: true, topColour: SNOW })
  plaster.box(F, u0, u1, roof, roof + 0.7, t1 - 0.45, t1 + 0.05, CONCRETE, { back: true, topColour: SNOW })
  // The lamp below the frame is a guess.
  const [u, t] = [(u0 + u1) / 2, (t0 + t1) / 2]
  plaster.box(F, u0, u1, roof + 0.1, roof + 0.4, t - 0.15, t + 0.15, CONCRETE, { back: true, topColour: SNOW })
  glow.box(F, u - 0.4, u + 0.4, roof, roof + 0.1, t - 0.1, t + 0.1, GLASS, { back: true })
  field.add(...F.at(u, roof - 0.4, t), LAMP, 26, 13)
  rail(ctx, [[u0 + 0.35, t0], [u0 + 0.35, t1]], ([, at]) => onStairs(at), { far })
}
