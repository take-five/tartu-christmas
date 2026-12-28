import { rng } from '../../random.js'
import { GREAT_BELL } from '../wake/districts.js'
import { wrapInFir } from './fir.js'
import { COLOURS, bauble, berries, cone, mistletoe, strawStar } from './trimmings.js'

/** Half the width of the frame, the height of its beam, and how far its legs stand apart, in metres. tools/globe/figures/bell.py has the same sizes. */
const [HALF, HIGH, APART] = [2.35, 4.75, 1.15]
/** The frame stands across the nave, and the bell swings along it. */
const [N, R] = [[0.9991, 0.0417], [0.0417, -0.9991]]

const frameOf = (ground) => {
  const [x, z] = GREAT_BELL
  const floor = ground(x, z)
  return { x, z, n: N, r: R, angle: Math.atan2(...N), at: (s, y, d = 0) => [x + R[0] * s + N[0] * d, floor + y, z + R[1] * s + N[1] * d] }
}

/** The place of the bell below the beam, and that of its rope, which hangs before the frame. `sides` are the two halves of the frame, and `bows` have the size of the model as a factor. */
export function bellFramePlaces(ground) {
  const f = frameOf(ground)
  const turns = [f.angle, f.angle + Math.PI]
  const bows = [1, -1].flatMap((d, i) => [
    { at: f.at(0, HIGH + 0.24, 0.42 * d), turn: turns[i], size: 1.15 },
    ...[-1, 1].map((k) => ({ at: f.at(k * HALF, HIGH - 0.72, 0.44 * d), turn: turns[i], size: 0.8 })),
  ])
  return { bell: f.at(0, HIGH - 0.12), n: N, rope: f.at(1.62, HIGH - 0.35, 0.5), sides: turns.map((turn) => ({ at: f.at(0, 0), turn })), bows }
}

export function frameFir(ground) {
  const f = frameOf(ground)
  const random = rng(61)
  const side = [N[0], 0, N[1]]
  return [
    ...wrapInFir([f.at(-HALF - 0.5, HIGH + 0.05), f.at(HALF + 0.5, HIGH + 0.05)], random, { radius: 0.36, each: 95, size: [0.36, 0.56], side, open: (_, a) => Math.sin(a) > 0.75 }),
    ...[-1, 1].flatMap((k) => wrapInFir([f.at(k * HALF, HIGH - 1.5), f.at(k * HALF, HIGH + 0.2)], random, { radius: 0.36, each: 80, size: [0.32, 0.5], side })),
    ...[-1, 1].flatMap((k) => [-1, 1].flatMap((d) => wrapInFir([f.at(k * HALF - 0.3, 0.5, d * APART), f.at(k * HALF + 0.3, 0.5, d * APART)], random, { radius: 0.28, each: 60, size: [0.3, 0.44], side }))),
  ]
}

/** What hangs on the frame of the great bell, and its light. The frame, the bell and its rope are of felt and wood, see felt/things/Bell.js. */
export function addBellFrame(ctx, ground, near) {
  const f = frameOf(ground)
  const random = rng(62)
  for (const k of [-1, 1]) for (const d of [-1, 1]) {
    const [x, , z] = f.at(k * HALF, 0, d * APART)
    ctx.colliders.push({ x, z, r: 0.42 })
  }
  for (const k of [-1, 1]) for (const d of [-0.75, 0.75]) {
    const [x, y, z] = f.at(k * (HALF - 0.1), 1.98, d)
    ctx.field.add(x, y + 0.2, z + 0.01, '#ff9c48', 20, 11)
  }
  ctx.field.add(...f.at(0, 1.4, 1.7), '#ffb060', 22, 10)
  ctx.field.add(...f.at(0, 1.4, -1.7), '#ffb060', 22, 10)
  if (!near) return
  for (const d of [-1, 1]) {
    const facing = [N[0] * d, 0, N[1] * d]
    const p = (s, y, out = 0.42) => f.at(s, y, out * d)
    for (const k of [-1, 1]) strawStar(ctx, p(k * 1.35, HIGH + 0.06), facing, 0.3)
    for (let i = 0; i < 26; i++) {
      const s = -HALF - 0.4 + (i / 25) * (2 * HALF + 0.8)
      const y = HIGH + random.range(-0.24, 0.24)
      if (i % 4 === 0) cone(ctx, p(s, y - 0.1), 0.12, 0.2, i)
      else if (i % 4 < 3) bauble(ctx, p(s, y), random.range(0.07, 0.1), i % 2 ? COLOURS.RED : COLOURS.GOLD)
      berries(ctx, p(s + 0.08, y + 0.05), 0.03, random)
    }
  }
  mistletoe(ctx, f.at(-1.62, HIGH - 0.2, 0.3), 0.32, random)
  for (let k = 0; k < 260; k++) {
    const t = k / 260
    const a = t * 150
    if (t < 0.6) ctx.bulbs.add(...f.at(-HALF - 0.5 + (t / 0.6) * (2 * HALF + 1), HIGH + 0.05 + 0.44 * Math.sin(a), 0.44 * Math.cos(a)), k % 5 ? [3, 1.7, 0.66] : [3, 0.95, 0.4], 0.038, 0.5)
    else {
      // Two strings wind down each leg.
      const [leg, u] = [Math.floor((t - 0.6) * 10) % 4, ((t - 0.6) * 10) % 1]
      const [s, d] = [leg < 2 ? -1 : 1, leg % 2 ? -1 : 1]
      ctx.bulbs.add(...f.at(s * HALF + 0.17 * Math.cos(u * 40), HIGH - u * (HIGH - 0.6), d * (0.1 + u * (APART - 0.15)) + 0.17 * Math.sin(u * 40)), [3, 1.7, 0.66], 0.034, 0.5)
    }
  }
}
