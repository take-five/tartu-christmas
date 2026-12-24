import { plain } from '../masonry.js'
import { ahead } from '../parts/church.js'
import { disc } from '../parts/shapes.js'
import { steps } from '../parts/span.js'
import { BOARDS, LEDGE, TIN, TRIM, UNDER, bracket, carved, chimney, cover, dado, lace, light, saddle } from './woodwork.js'

// The middle block of the station. Photos from 2011, 2018 and 2024 show the front, and the laser scan gives the heights of the roofs.
// No photo shows the side to the tracks from close by. It is drawn like the front, and this is a guess.
export const MIDDLE = { half: 5.2, d0: -8.45, d1: 7.2, bay: 2.45, out: [0.3, 0.8], over: 0.75, belt: 5.5, ledge: 8.3, eave: 9.4, slope: 0.33 }
/** A narrower part of the roof stands higher than the rest and goes through from front to back. */
const RAISED = { half: 3.4, wall: 2.3, eave: 10.75, ridge: 12, front: 1.5 }
const PORCH_GABLE = { half: 1.25, rise: 0.72 }
const JOINT = 0.36

const heightAt = (s) => MIDDLE.eave + 0.05 + (MIDDLE.half + MIDDLE.over - Math.abs(s)) * MIDDLE.slope
const underRaised = (s) => RAISED.eave - 0.12 + ((RAISED.ridge - RAISED.eave) * (RAISED.half - Math.abs(s))) / RAISED.half

export function middleBlock(c) {
  const { ctx, frame, left, right, front, back } = c
  const { half, d0, d1, out, over } = MIDDLE
  for (const [wall, a, b] of [[ahead(front, half), d0, d1], [ahead(back, half), -d1, -d0]]) side(c, wall, a, b)
  gableSide(c, ahead(right, -d0), out[0], true)
  gableSide(c, ahead(left, d1), out[1], false)

  const [f, r] = [d0 - over, d1 + over]
  for (const k of [-1, 1]) {
    const edge = k * (half + over)
    cover(c, [frame.at(edge, heightAt(edge), f), frame.at(edge, heightAt(edge), r), frame.at(k * RAISED.wall, heightAt(RAISED.wall), r), frame.at(k * RAISED.wall, heightAt(RAISED.wall), f)], TIN, TRIM)
    ctx.paint.poly([[d0, heightAt(RAISED.wall) - 0.1], [d1, heightAt(RAISED.wall) - 0.1], [d1, underRaised(RAISED.wall)], [d0, underRaised(RAISED.wall)]].map(([d, y]) => frame.at(k * RAISED.wall, y, d)), [frame.r[0] * k, 0, frame.r[1] * k], BOARDS)
  }
  saddle(c, left, 0, RAISED.half, RAISED.eave, RAISED.ridge - RAISED.eave, d0 - out[0] - RAISED.front, d1 + out[1] + 0.9, TIN, UNDER)
  for (const [s, d] of [[-4.2, 1.8], [4.2, -2.4]]) chimney(c, frame, s, d, 9.5, 12.3, 0.36)
}

/** Wide boards with a dark joint between them, like courses of stone. */
function courses({ ctx, near }, wall, s0, s1, y0, y1) {
  plain(ctx.plaster, wall, s0, s1, y0, y1, BOARDS)
  if (near) for (let y = y0 + JOINT; y < y1 - 0.1; y += JOINT) plain(ctx.paint, wall, s0, s1, y - 0.015, y + 0.015, LEDGE, 0.012)
}

/** Boards and ledges from the ground to the eaves, without windows. `gap` is the width of a door. */
function skin(c, wall, s0, s1, gap = 0) {
  const { ctx } = c
  const { belt, ledge, eave } = MIDDLE
  dado(c, wall, s0, s1, gap)
  courses(c, wall, s0, s1, 0.7, ledge)
  ctx.paint.box(wall, s0, s1, belt - 0.12, belt + 0.12, 0, 0.12, LEDGE)
  plain(ctx.plaster, wall, s0, s1, ledge, eave, BOARDS)
  ctx.paint.box(wall, s0, s1, ledge - 0.06, ledge + 0.06, 0, 0.12, LEDGE)
}

/** Pale panel in a dark outline, between two brackets below the eaves. */
function panel({ ctx, near }, wall, s0, s1, y0, y1) {
  if (near) plain(ctx.paint, wall, s0, s1, y0, y1, LEDGE, 0.02)
  plain(ctx.paint, wall, s0 + 0.05, s1 - 0.05, y0 + 0.05, y1 - 0.05, TRIM, 0.035)
}

/** Row of panels with a bracket at each end of a panel. */
function frieze(c, wall, s0, s1, count) {
  const at = steps(s0 + 0.12, s1 - 0.12, count)
  for (let k = 0; k < count; k++) panel(c, wall, at[k] + 0.14, at[k + 1] - 0.14, MIDDLE.ledge + 0.14, MIDDLE.eave - 0.2)
  if (c.near) for (const s of at) bracket(c, wall, s, MIDDLE.eave - 0.02, MIDDLE.over, 0.85)
}

function side(c, wall, a, b) {
  const { over, eave } = MIDDLE
  skin(c, wall, a, b)
  frieze(c, wall, a, b, 7)
  lace(c, wall, a - over, b + over, eave - 0.02, over)
}

/** The front with its bay, or the side to the tracks. */
function gableSide(c, wall, shift, porch) {
  const { ctx, low } = c
  const { half, bay: b, over, eave, belt } = MIDDLE
  const bay = ahead(wall, shift)
  const n = [wall.n[0], 0, wall.n[1]]
  skin(c, bay, -b, b, 2.1)
  for (const k of [-1, 1]) {
    const [s0, s1] = k < 0 ? [-half, -b] : [b, half]
    skin(c, wall, s0, s1)
    ctx.plaster.poly([wall.at(k * b, low, 0), wall.at(k * b, low, shift), wall.at(k * b, eave, shift), wall.at(k * b, eave, 0)], [wall.r[0] * k, 0, wall.r[1] * k], BOARDS)
    light(c, wall, k * 3.85, belt + 0.35, 0.85, 1.75, { rows: 2, share: 0.35 })
    if (!porch) light(c, wall, k * 3.85, 1.2, 1, 2.2)
    frieze(c, wall, s0, s1, 2)
    lace(c, wall, ...(k < 0 ? [-half - over, -b] : [b, half + over]), eave - 0.02, over)
    // The bay has its own piece of the eaves on each side of the small gable.
    lace(c, bay, ...(k < 0 ? [-b - 0.3, -PORCH_GABLE.half + 0.1] : [PORCH_GABLE.half - 0.1, b + 0.3]), eave - 0.02, over)
    panel(c, bay, ...(k < 0 ? [-b + 0.2, -1.15] : [1.15, b - 0.2]), MIDDLE.ledge + 0.35, eave - 0.2)
    if (c.near) bracket(c, bay, k * 1, eave - 0.02, over, 1.15)
  }
  light(c, bay, 0, belt + 0.25, 1, 1.8, { rows: 2, share: 0.35 })
  panel(c, bay, -0.8, 0.8, MIDDLE.ledge + 0.1, eave - 0.1)
  if (c.near) {
    plain(ctx.paint, bay, -0.45, 0.45, belt + 2.2, MIDDLE.ledge + 0.02, TRIM, 0.15)
    for (const [r, inner] of [[0.27, 0.22], [0.15, 0.11]]) disc(ctx.paint, bay, { s: 0, y: belt + 2.5, r, inner, d: 0.17, colour: LEDGE, parts: 20 })
  }
  // The roof goes on in front of the bay, then the wall of the raised gable stands behind it.
  const foot = eave + 0.05
  cover(c, [bay.at(-b - 0.3, foot, over), bay.at(b + 0.3, foot, over), bay.at(b + 0.3, foot + 0.4, -0.35), bay.at(-b - 0.3, foot + 0.4, -0.35)], TIN, TRIM)
  saddle(c, bay, 0, PORCH_GABLE.half, foot + 0.05, PORCH_GABLE.rise, -0.3, over + 0.35, TIN, UNDER)
  carved(c, ahead(bay, over + 0.3), 0, PORCH_GABLE.half, foot + 0.05, PORCH_GABLE.rise)
  raisedGable(c, ahead(bay, -0.3), n, porch ? 0.3 + RAISED.front : 1.2)
}

/** Wall with a pale panel that has the slope of the roof, two posts with large brackets, and carved boards far in front of it. */
function raisedGable(c, wall, n, depth) {
  const { ctx, near } = c
  const w = RAISED.wall
  const shape = (half, y0, drop, d) => [wall.at(-half, y0, d), wall.at(half, y0, d), wall.at(half, underRaised(half) - drop, d), wall.at(0, underRaised(0) - drop, d), wall.at(-half, underRaised(half) - drop, d)]
  ctx.plaster.poly(shape(w, MIDDLE.eave, 0, 0), n, BOARDS)
  ctx.paint.poly(shape(w - 0.45, 9.95, 0.22, 0.02), n, LEDGE)
  ctx.paint.poly(shape(w - 0.53, 10.03, 0.3, 0.035), n, TRIM)
  const reach = depth - 0.1
  carved(c, ahead(wall, reach), 0, RAISED.half, RAISED.eave, RAISED.ridge - RAISED.eave)
  if (!near) return
  for (const k of [-1, 1]) {
    ctx.paint.box(wall, k * (w - 0.12) - 0.12, k * (w - 0.12) + 0.12, MIDDLE.eave, underRaised(w), 0, 0.2, TRIM)
    bracket(c, wall, k * (w - 0.12), underRaised(w - 0.12), reach, 1.15)
  }
}
