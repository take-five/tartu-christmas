import { split } from '../magic/bend.js'
import { measure } from './read.js'

const smooth = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }
/** Edges of a house are cut to this length before it is bent, near and far, in metres. */
const [NEAR, FAR] = [3, 8]
/** The ground floor stays straight up to this height above the base, because rooms and doors are behind it. */
export const STRAIGHT = 3.5

/** The usual height of the lower edges of the roof triangles from `from` on, by their area. */
export function eaveOf({ position: p, index }, from) {
  const lows = []
  let all = 0
  for (let i = from; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3]
    const size = Math.abs((p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[b + 2] - p[a + 2]) * (p[c] - p[a]))
    lows.push([Math.min(p[a + 1], p[b + 1], p[c + 1]), size])
    all += size
  }
  lows.sort((a, b) => a[0] - b[0])
  let sum = 0
  return lows.find(([, size]) => (sum += size) >= all * 0.3)?.[0] ?? null
}

/** Cuts the long edges of what a house has added above `low`. */
export function cut(ctx, mark, low, near) {
  for (const { b, index } of mark.builders) split(b, (x, y) => y > low, { from: index, longest: near ? NEAR : FAR })
}

/** Moves all that a house has added with `move(x, y, z, isRoof)`, which gives a new point. */
export function reshape(ctx, mark, move) {
  const run = (list, from, isRoof) => {
    for (let k = from; k < list.length; k += 3) [list[k], list[k + 1], list[k + 2]] = move(list[k], list[k + 1], list[k + 2], isRoof)
  }
  for (const { b, vertex } of mark.builders) run(b.position, vertex * 3, b === ctx.builders.roof)
  run(ctx.bulbs.position, mark.bulbs, false)
  for (const light of ctx.field.lights.slice(mark.lights)) [light.x, light.y, light.z] = move(light.x, light.y, light.z, false)
}

/**
 * A higher roof with a soft foot: it starts flat, sticks out over the wall, and then becomes steep.
 * `steep` is how much higher the upper part becomes.
 */
export function tallRoof(eave, walls, { steep = 1.55, out = 0.6 } = {}) {
  const frames = walls.map((wall) => ({ wall, to: measure(wall) }))
  return (x, y, z, isRoof) => {
    const u = y - eave
    if (u <= -0.35) return [x, y, z]
    const high = u <= 0 ? y : eave + u * (0.9 + (steep - 0.9) * smooth(u / 2.6))
    if (!isRoof || u > 1.4) return [x, high, z]
    const k = out * (1 - smooth(u / 1.4))
    let [mx, mz] = [0, 0]
    for (const { wall, to } of frames) {
      const [s, , d] = to(x, y, z)
      if (s < -1 || s > wall.length + 1 || d < -0.6 || d > 1.2) continue
      mx += wall.n[0] * k
      mz += wall.n[1] * k
    }
    return [x + mx, high, z + mz]
  }
}

/**
 * The house as if it were soft: its street walls have a belly, and its eaves and its ridge hang through or rise in the middle.
 * The ends of each wall do not move sideways, because a neighbour can stand there. `sag` is in metres, and below 0 for a hump.
 */
export function swell(base, eave, walls, { belly = 0.42, sag = 0.6 } = {}) {
  const frames = walls.map((wall) => ({ wall, to: measure(wall) }))
  const main = frames.reduce((best, f) => (!best || f.wall.length > best.wall.length ? f : best), null)
  const tall = Math.max(2, eave - base - STRAIGHT)
  return (x, y, z) => {
    const h = y - base - STRAIGHT
    if (h <= 0 || !main) return [x, y, z]
    let [mx, mz] = [0, 0]
    for (const { wall, to } of frames) {
      const [s, , d] = to(x, y, z)
      const t = s / wall.length
      if (t <= 0 || t >= 1 || d < -5 || d > 2.6) continue
      // The belly is widest between the first floor and the eaves.
      const k = belly * Math.sin(Math.PI * t) ** 0.7 * smooth(1 + d / 5) * smooth(2.6 - d) * (smooth(h / 2.2) - 0.55 * smooth((h - tall * 0.45) / (tall * 0.6)))
      mx += wall.n[0] * k
      mz += wall.n[1] * k
    }
    const t = Math.max(0, Math.min(1, main.to(x, y, z)[0] / main.wall.length)) * 2 - 1
    const lift = sag * (t * t * 0.95 - 0.35) * smooth(h / tall) * (1 + 0.8 * smooth((h - tall) / 5))
    return [x + mx, y + lift, z + mz]
  }
}
