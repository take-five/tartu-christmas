import { rgb } from '../../geo/MeshBuilder.js'
import { chance } from './chance.js'

const SNOW = rgb('#c9d2e0')
const PIECE = 0.6
const SNOW_DEPTH = 0.09
/** Twigs on one metre of a hedge: many thin bare ones, or fewer wide ones with needles. */
const BARE = { count: 26, width: 0.018, long: [0.14, 0.34] }
const GREEN = { count: 22, width: 0.07, long: [0.1, 0.22] }

const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t)

/**
 * One panel of a clipped hedge near the player: an uneven body, which is dark because the light does not reach
 * the inside, twigs that stand out of it, and snow in lumps on the top.
 */
export function hedgePanel(ctx, { frame, a, b, drop }, { tall, colour, half }) {
  const paint = rgb(colour)
  const green = paint[1] > paint[0]
  const { count, width, long } = green ? GREEN : BARE
  const inner = paint.map((c) => c * (green ? 0.6 : 0.5))
  const { n } = frame
  const steps = Math.max(1, Math.round((b - a) / PIECE))
  // The shape comes from the place, so two panels have the same outline where they meet.
  const cuts = Array.from({ length: steps + 1 }, (_, k) => {
    const s = a + ((b - a) * k) / steps
    const [x, , z] = frame.at(s, 0).map((v) => Math.round(v * 5))
    const [w, h] = [half * (0.86 + chance(x, z) * 0.2), tall * (0.95 + chance(x, z, 1) * 0.08)]
    const side = (d) => [frame.at(s, -drop, d * w * 0.78), frame.at(s, h * 0.55, d * w), frame.at(s, h, d * w * 0.84)]
    return { s, w, h, sides: [side(1), side(-1)], ridge: frame.at(s, h + SNOW_DEPTH * (0.7 + chance(x, z, 2) * 0.8), w * (chance(x, z, 3) - 0.5) * 0.5) }
  })
  for (let k = 0; k < steps; k++) {
    const [p, q] = [cuts[k], cuts[k + 1]]
    ;[1, -1].forEach((d, i) => {
      const [l, r] = [p.sides[i], q.sides[i]]
      const out = [n[0] * d, 0, n[1] * d]
      ctx.fabric.poly([l[0], r[0], r[1], l[1]], out, inner.map((c) => c * 0.8))
      ctx.fabric.poly([l[1], r[1], r[2], l[2]], out, inner)
      ctx.snow.poly([l[2], r[2], q.ridge, p.ridge], [out[0] * 0.3, 0.95, out[2] * 0.3], SNOW)
      const each = Math.round(((q.s - p.s) * count) / 2)
      for (let j = 0; j < each; j++) twig(ctx, { p, q, i, d, seed: k * 97 + j * 13 + i * 5 }, { frame, paint, width, long, green })
    })
  }
  for (const [cut, d] of [[cuts[0], -1], [cuts.at(-1), 1]]) {
    const [front, back] = cut.sides
    ctx.fabric.poly([...front, ...back.toReversed()], [frame.r[0] * d, 0, frame.r[1] * d], inner)
    ctx.snow.poly([front[2], cut.ridge, back[2]], [frame.r[0] * d, 0, frame.r[1] * d], SNOW)
  }
}

/** One twig: a thin triangle that starts in the side of the hedge and goes out and up. */
function twig(ctx, { p, q, i, d, seed }, { frame, paint, width, long, green }) {
  const [x, , z] = p.sides[i][0]
  const roll = (salt) => chance(x + seed, z, salt)
  const [t, up] = [roll(1), roll(2)]
  const [low, middle, top] = p.sides[i].map((v, k) => mix(v, q.sides[i][k], t))
  const from = up < 0.45 ? mix(low, middle, 0.25 + up / 0.6) : mix(middle, top, (up - 0.45) / 0.55)
  const length = long[0] + (long[1] - long[0]) * roll(3)
  // Clipped twigs end near one plane at the sides, and the ones at the top come through the snow.
  const [out, along, rise] = [length * (0.2 + 0.25 * roll(4)), length * (roll(5) - 0.5) * 1.2, length * (0.5 + 0.5 * up)]
  const { r, n } = frame
  const tip = [from[0] + n[0] * d * out + r[0] * along, from[1] + rise, from[2] + n[1] * d * out + r[1] * along]
  const half = (width / 2) * (0.7 + roll(6) * 0.6)
  const snowy = roll(7) < (green ? 0.22 : 0.08)
  const colour = snowy ? SNOW : paint.map((c) => c * (0.75 + roll(8) * 0.7))
  ctx.fabric.poly([[from[0] - r[0] * half, from[1], from[2] - r[1] * half], [from[0] + r[0] * half, from[1], from[2] + r[1] * half], tip], [n[0] * d * 0.8, 0.6, n[1] * d * 0.8], colour)
}
