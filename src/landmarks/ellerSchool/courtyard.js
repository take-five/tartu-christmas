import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { curtain, face, flatRoof } from '../parts/building.js'
import { paving } from '../parts/paving.js'
import { railing } from '../parts/railing.js'
import { lerp, steps } from '../parts/span.js'
import { BRICK, CONCRETE, DARK } from './newBlock.js'
import { EYE, FLOOR, LINK, NEW, NICHE, RAMP, STAIRS, STEPS, at, frame, northward, rampAt, ringOf, wallFrom } from './plan.js'

const TREAD = rgb('#b0aea9')
const STEEL = rgb('#a7adb2')
const WIRE = rgb('#5b6064')
const GLASS = rgb('#8fa3ad')
const STONES = { colour: rgb('#aaa7a1'), surface: surfaceValue(SURFACE.brick, 0.25) }
const RAILS = [[0.4, 0.02], [0.7, 0.02], [1, 0.04]]

/** Glass hall between the houses, with a brick band above the glass and a roof of steel and glass before it. */
export function link(ctx, { ground, far, random }) {
  const { s0, s1, t1, roof } = LINK
  // Its glass goes on into the niche of the new block, where the doors are.
  const wall = wallFrom([s1, t1], [s1, NICHE.t0])
  const x = (t) => wall.length - (t1 - t)
  const low = ground(...at(s1 + 0.5, 8)) - EYE - 0.4
  const inner = x(0)
  const glass = { floors: 1, spandrel: 0, random, lit: 1, levels: [0.7, 0.95], colour: DARK, shelves: false, far }
  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.55)
  face(ctx.plaster, wall, inner, wall.length, -0.95, -0.25, BRICK)
  face(ctx.plaster, wall, x(13.2), wall.length, -0.25, 3.15, BRICK)
  face(ctx.plaster, wall, inner, x(1.5), -0.25, 3.15, BRICK)
  face(ctx.plaster, wall, inner, wall.length, 3.15, 4.05, BRICK)
  face(ctx.plaster, wall, inner, wall.length, 6, roof - EYE + 0.3, BRICK)
  ctx.plaster.surface = 0
  face(ctx.plaster, wall, inner, wall.length, low, -0.95, CONCRETE, 0.02)
  curtain(ctx, wall, { s0: x(1.5), s1: x(13.2), y0: -0.25, y1: 3.15, bay: 2.34, run: 9, ...glass, d: -0.08 })
  curtain(ctx, wall, { s0: 0, s1: inner, y0: FLOOR - EYE, y1: NICHE.top - EYE, bay: 1.05, run: 9, ...glass })
  curtain(ctx, wall, { s0: inner, s1: wall.length, y0: 4.05, y1: 6, bay: 1.6, run: 9, ...glass, levels: [0.45, 0.7], d: -0.08 })
  flatRoof(ctx, ringOf(s0, s1 - 0.05, 0, t1), roof, DARK, { rim: 0.28, over: 0 })
  if (!far) ctx.metal.box(wall, inner, wall.length, roof - EYE + 0.27, roof - EYE + 0.36, -0.1, 0.06, DARK)
  canopy(ctx, far)
}

function canopy(ctx, far) {
  const [s0, s1, t0, t1] = [LINK.s1, 22.4, 0, LINK.t1 - 0.05]
  const y = EYE + 3.45
  const at4 = (h) => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map(([s, t]) => frame.at(s, h + (s1 - s) * 0.03, t))
  ctx.snow.poly(at4(y + 0.32), [0, 1, 0], SNOW)
  ctx.metal.poly(at4(y + 0.28), [0, -1, 0], GLASS)
  ctx.metal.box(frame, s1 - 0.12, s1, y, y + 0.3, t0, t1, DARK, { back: true })
  if (!far) for (const t of steps(t0 + 0.7, t1 - 0.7, 9)) ctx.metal.box(frame, s0, s1 - 0.12, y + 0.02, y + 0.24, t - 0.06, t + 0.06, DARK, { back: true })
  for (const t of [3, 7.5, 12]) {
    ctx.field.add(...frame.at(20.4, y - 0.4, t), '#ffdcae', 11, 10)
    if (!far) ctx.glow.box(frame, 20.2, 20.6, y - 0.03, y + 0.01, t - 0.1, t + 0.1, [2.6, 2.1, 1.4], { back: true })
  }
}

/** Wide steps and a ramp with steel rails before the doors, stone paving, and a fence above the slope in the east. */
export function courtyard(ctx, { ground, far }) {
  const { s0, s1, top, foot } = STAIRS
  // The lowest step goes into the ground.
  for (const { t0, t1, y } of STEPS) ctx.plaster.box(frame, s0, s1, y - (t1 === foot ? 0.8 : 0.17), y, t0 - 0.05, t1, CONCRETE, { back: true, topColour: TREAD })
  // The side of the steps in the east is a low wall.
  const beside = wallFrom([s1, foot], [s1, top], 0)
  for (const { t0, t1, y } of STEPS) face(ctx.plaster, beside, beside.length - (foot - t0), beside.length - (foot - t1), 11.9, y, CONCRETE, 0.01)
  ctx.plaster.box(frame, s0, NICHE.s1, FLOOR - 0.4, FLOOR, NICHE.t0, top, CONCRETE, { topColour: TREAD })
  ramp()
  rails()
  const area = [[18.35, 5.55], [18.35, 14.2], [36.4, 14.2], [37.2, 9], [36.2, 0], [35.4, -20], [29.6, -23], [28, -20], [28, -7], [29.35, -7], [29.35, 1.75], [25.45, 1.75], [25.45, 5.55]]
  paving(ctx, area.map((p) => at(...p)), ground, STONES, { steep: true })
  ctx.plaster.surface = 0
  fence()
  // Light from the windows of the school on the snow.
  for (const [s, t] of [[31, -4], [31, -15], [33, 9]]) ctx.field.add(...frame.at(s, ground(...at(s, t)) + 3.2, t), '#ffd9a6', 9, 11)

  function ramp() {
    const slab = (points, out, below) => {
      ctx.plaster.poly(points.map(([s, t]) => frame.at(s, rampAt(s, t), t)), [0, 1, 0], TREAD)
      const [a, b] = out
      const n = below
      ctx.plaster.poly([frame.at(a[0], 12.6, a[1]), frame.at(b[0], 12.6, b[1]), frame.at(b[0], rampAt(...b), b[1]), frame.at(a[0], rampAt(...a), a[1])], n, CONCRETE)
    }
    const south = [frame.n[0], 0, frame.n[1]]
    const east = [frame.r[0], 0, frame.r[1]]
    slab([[NICHE.s1, 0], [s1, 0], [s1, top], [NICHE.s1, top]], [[NICHE.s1, top], [s1, top]], south)
    slab([[s1, 0], [RAMP.s1, 0], [RAMP.s1, top], [s1, top]], [[s1, top], [RAMP.s1, top]], south)
    slab([[NEW.s1, RAMP.end], [RAMP.s1, RAMP.end], [RAMP.s1, 0], [NEW.s1, 0]], [[RAMP.s1, top], [RAMP.s1, 0]], east)
    ctx.plaster.poly([frame.at(RAMP.s1, 12.6, 0), frame.at(RAMP.s1, 12.6, RAMP.end), frame.at(RAMP.s1, RAMP.foot, RAMP.end), frame.at(RAMP.s1, RAMP.corner, 0)], east, CONCRETE)
  }

  function rails() {
    const look = { rails: RAILS, posts: 1.5, post: 0.02, top: 0.98, colour: STEEL, far }
    railing(ctx, frame, { s0: s1 + 0.05, s1: RAMP.s1 - 0.06, d: top - 0.06, height: (s) => rampAt(s, 1), ...look })
    railing(ctx, northward, { s0: -top + 0.06, s1: -RAMP.end, d: RAMP.s1 - 0.06, height: (k) => rampAt(RAMP.s1, -k), ...look })
    block([s1 + 0.05, top - 0.06], [RAMP.s1 - 0.06, top - 0.06])
    block([RAMP.s1 - 0.06, top - 0.06], [RAMP.s1 - 0.06, RAMP.end])
    const flights = [[foot - 0.1, STAIRS.landing + 1.2, STEPS[0].y, STEPS[3].y], [STAIRS.landing - 0.05, top - 0.2, STEPS[4].y, FLOOR]]
    for (const s of [s1 - 0.1, 22.2]) for (const [a, b, y0, y1] of flights) {
      railing(ctx, northward, { s0: -a, s1: -b, d: s, height: (k) => lerp(y0, y1, (k + a) / (a - b)), ...look })
      block([s, a], [s, b])
    }
  }

  function block(a, b) {
    ctx.colliders.push({ from: at(...a), to: at(...b), r: 0.06 })
  }

  function fence() {
    const line = [[36.4, -22], [36.6, -8], [37.4, 3], [40.6, 8], [42.2, 12.6]]
    line.slice(1).forEach((b, i) => {
      const a = line[i]
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      const wall = wallFrom(a, b, 0)
      const height = (s) => ground(wall.at(s, 0)[0], wall.at(s, 0)[2])
      railing(ctx, wall, { s0: 0, s1: length, d: 0, height, posts: 2.4, post: 0.025, top: 1.2, rails: far ? [[1.2, 0.02]] : [0.15, 0.4, 0.65, 0.9, 1.2].map((y) => [y, 0.012]), colour: WIRE, far })
      block(a, b)
    })
  }
}
