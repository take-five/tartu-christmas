import { SNOW } from '../../city/building.js'
import { wallFrame } from '../../geo/MeshBuilder.js'
import { columnAt } from '../parts/building.js'
import { blockLine, railing } from '../parts/railing.js'
import { bar } from '../parts/span.js'
import { DARK, STEEL, WHITE } from './colours.js'
import { GOALS, MASTS, W, placeOf } from './plan.js'

const TALL = 27

/** Masts with sixteen lamps each. Nobody plays on Christmas evening, and the lamps are dark. */
function masts({ ctx, near, ground }) {
  for (const [x, z] of MASTS) {
    const y = ground(x, z)
    const [s, d] = placeOf(x, z)
    // The lamps look at the middle of the pitch.
    const [cs, cd] = placeOf(-512, 1516)
    const l = Math.hypot(cs - s, cd - d)
    const n = [0, 1].map((k) => (W.r[k] * (cs - s) + W.n[k] * (cd - d)) / l)
    const f = wallFrame([x, z], [n[1], -n[0]], n)
    columnAt(ctx.metal, [x, y - 0.3, z], y + 12, 0.24, STEEL, near ? 10 : 5)
    columnAt(ctx.metal, [x, y + 12, z], y + TALL, 0.15, STEEL, near ? 8 : 4)
    ctx.plaster.box(f, -0.4, 0.4, y - 0.3, y + 1, -0.4, 0.4, WHITE, { back: true, topColour: SNOW })
    ctx.metal.box(f, -1.5, 1.5, y + TALL - 3.9, y + TALL - 3.8, -0.6, 0.6, STEEL, { back: true, topColour: SNOW })
    for (let row = 0; row < 4; row++) {
      const top = y + TALL - 3 + row * 0.85
      bar(ctx.metal, f.at(-1.3, top, 0.2), f.at(1.3, top, 0.2), 0.05, STEEL)
      for (const u of near ? [-1.15, -0.45, 0.45, 1.15] : [-0.8, 0.8]) ctx.metal.box(f, u - (near ? 0.22 : 0.5), u + (near ? 0.22 : 0.5), top + 0.05, top + 0.5, 0.15, 0.45, DARK, { back: true })
    }
    ctx.colliders.push({ x, z, r: 0.45 })
  }
}

function goals({ ctx, near, ground }) {
  for (const [[x, z], n] of GOALS) {
    const y = ground(x, z)
    const f = wallFrame([x, z], [n[1], -n[0]], n)
    const [H, D] = [2.44, -1.8]
    for (const s of [-3.66, 3.66]) {
      bar(ctx.paint, f.at(s, y - 0.1, 0), f.at(s, y + H, 0), 0.06, WHITE)
      bar(ctx.paint, f.at(s, y + H, 0), f.at(s, y + H, -0.8), 0.03, WHITE)
      bar(ctx.paint, f.at(s, y + H, -0.8), f.at(s, y, D), 0.03, WHITE)
      ctx.colliders.push({ from: [f.at(s, 0, 0)[0], f.at(s, 0, 0)[2]], to: [f.at(s, 0, D)[0], f.at(s, 0, D)[2]], r: 0.1 })
    }
    bar(ctx.paint, f.at(-3.72, y + H, 0), f.at(3.72, y + H, 0), 0.06, WHITE)
    bar(ctx.paint, f.at(-3.66, y + 0.05, D), f.at(3.66, y + 0.05, D), 0.03, WHITE)
    if (!near) continue
    // The net is a few threads in each direction.
    for (let s = -3.3; s < 3.4; s += 0.6) bar(ctx.paint, f.at(s, y + H, -0.8), f.at(s, y + 0.05, D), 0.008, WHITE)
    for (let t = 0.2; t < 1; t += 0.2) bar(ctx.paint, f.at(-3.66, y + H * t, D + t), f.at(3.66, y + H * t, D + t), 0.008, WHITE)
  }
}

/** The low rail along the track, with an opening for the players, and the black fence of the street. */
function rails(c) {
  const { ctx, far } = c
  const height = (d) => (s) => { const [x, , z] = W.at(s, 0, d); return c.ground(x, z) }
  for (const [s0, s1] of [[-6, 27.5], [31.5, 98]]) {
    railing(ctx, W, { s0, s1, d: 2.6, height: height(2.6), posts: 2.6, post: 0.03, top: 1.02, rails: [[1.05, 0.05]], colour: STEEL, far })
    blockLine(ctx, W, s0, s1, 2.6, 0.08)
  }
  railing(ctx, W, { s0: 3, s1: 98, d: -28, height: height(-28), posts: 3, post: 0.05, top: 1.9, rails: [[0.2, 0.035], [1.4, 0.035], [1.65, 0.035]], bars: 0.2, colour: DARK, far })
  blockLine(ctx, W, 3, 98, -28, 0.1)
}

export function field(c) {
  masts(c)
  goals(c)
  rails(c)
}
