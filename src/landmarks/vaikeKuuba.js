import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { curtain, face, flat, footing, rectangle } from './parts/building.js'
import { lettering } from './parts/lettering.js'
import { railing } from './parts/railing.js'
import { RIVER } from './parts/riverGlyphs.js'
import { paving } from './parts/shapes.js'
import { chairStack } from './parts/summerCafe.js'

// Väike Kuuba, a bar at Vabaduse pst 1c with a mint green roof terrace. It is open from April to October
// (visittartu.com), so the glass is closed and the rooms are dark. The outline is from aerial photos, the look is
// from photos of the bar, and the heights and the foot of the stairs are guesses.
export const ids = [745365854]
const ROOF = 3.3
/** Outside stairs along the south wall. A tree stands in front of the first four metres. */
const STAIRS = { foot: 4.3, top: 10.8, d0: 0.05, d1: 1.15 }

const DARK = rgb('#25282a')
const BRONZE = rgb('#6a4a30')
const MINT = rgb('#7fc4ae')
const STEEL = rgb('#3a3d3f')
const BOARD = rgb('#e6e2d6')
const BLUE = rgb('#4fa9c9')

/** The map draws the promenade through the corners of the house. The real path is closer to the river. */
const MOVED = [[[195.8, -11.7], [196.8, -12.4]], [[205.7, 2.4], [206.7, 1.7]]]
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.2
export const roads = (list) => list.map((road) => (road.line.some((p) => MOVED.some(([from]) => near(p, from))) ? { ...road, line: road.line.map((p) => MOVED.find(([from]) => near(p, from))?.[1] ?? p) } : road))

export const keepOut = (site) => [rectangle(wallOf(site.ring, 1), STAIRS.foot, STAIRS.top, -STAIRS.d1, 0)]

export function build(ctx, site) {
  const { ring, far, ground } = site
  ctx.colliders.push({ ring }, ...keepOut(site).map((stairs) => ({ ring: stairs })))
  const random = rng(ids[0])
  const { base, low } = footing(site)
  const top = base + ROOF
  const walls = ring.map((_, i) => wallOf(ring, i))
  const [river, south, , park] = walls
  walls.forEach((wall, i) => {
    face(ctx.metal, wall, 0, wall.length, low - 0.3, top, DARK)
    ctx.metal.box(wall, 0, wall.length, top - 0.35, top + 0.1, 0, 0.12, DARK)
    if (i === 2) return
    railing(ctx, wall, { s0: 0.1, s1: wall.length - 0.1, d: -0.06, height: () => top, rails: [[0.12, 0.02], [1.08, 0.035]], bars: 0.13, posts: 1.9, post: 0.025, colour: STEEL, handrail: BRONZE, far })
  })
  flat(ctx.paint, ring, top + 0.03, MINT)
  // The wind leaves a green edge between the snow and the railing.
  const centre = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
  flat(ctx.snow, ring.map((p) => p.map((v, k) => v + (centre[k] - v) * 0.12)), top + 0.07, SNOW)

  // Folding glass towards the promenade and the terrace on the ground.
  for (const [wall, s0, s1] of [[river, 1.6, river.length - 1.2], [park, 2.2, park.length - 2]]) {
    curtain(ctx, wall, { s0, s1, y0: base + 0.1, y1: base + 2.5, floors: 1, spandrel: 0, bay: 1.05, random, lit: 1, levels: [0.05, 0.1], colour: STEEL, far, d: 0.02, shelves: false })
  }
  paving(ctx.paint, park, { s0: 0, s1: park.length, d0: 0, d1: 4.4, ground, lift: 0.03, step: 2.2, colour: MINT })
  paving(ctx.snow, park, { s0: 0.4, s1: park.length - 1, d0: 0.1, d1: 1.6, ground, lift: 0.06, step: 2.2, colour: SNOW })
  for (const s of [3, 3.7, 4.4, 8.2]) {
    const [x, , z] = park.at(s, 0, 0.5)
    chairStack(ctx, park, { s, d: 0.3, y: ground(x, z) + 0.05, colour: BOARD, far })
  }
  stairs()
  sign()
  ctx.field.add(...river.at(river.length / 2, base + 2.8, 1.6), '#ffcf9a', 7, 8)

  function stairs() {
    const { foot, top: end, d0, d1 } = STAIRS
    const count = far ? 5 : 18
    const [run, rise] = [(end - foot) / count, (top - low) / count]
    for (let k = 0; k < count; k++) {
      const [s, y] = [foot + k * run, low + (k + 1) * rise]
      ctx.metal.box(south, s, s + run, y - 0.12, y, d0, d1, STEEL, { back: true })
      ctx.snow.box(south, s + run * 0.5, s + run, y, y + 0.02, d0, d1, SNOW)
    }
    const height = (s) => low + ((top - low) * (s - foot)) / (end - foot)
    railing(ctx, south, { s0: foot, s1: end, d: d1, height, rails: [[0.05, 0.3], [1.05, 0.035]], bars: 0.16, posts: 1.6, post: 0.025, colour: STEEL, handrail: BRONZE, far })
  }

  /** The name stands on a surfboard in front of the railing. */
  function sign() {
    const [s, y, half, high] = [river.length / 2, top + 0.6, 1.75, 0.42]
    const n = far ? 8 : 18
    const board = Array.from({ length: n + 1 }, (_, k) => {
      const u = -1 + (2 * k) / n
      return [u * half, high * Math.pow(1 - u * u, 0.55)]
    })
    for (let k = 0; k < n; k++) {
      const [[a, p], [b, q]] = [board[k], board[k + 1]]
      for (const [d, way] of [[0.12, 1], [0.08, -1]]) ctx.paint.poly([[a, -p], [b, -q], [b, q], [a, p]].map(([u, h]) => river.at(s + u, y + h, d)), [river.n[0] * way, 0, river.n[1] * way], BOARD)
    }
    lettering(ctx.paint, river, 'VäikeKuuba', { s, y: y - 0.16, height: 0.36, width: 2.7, weight: 0.15, lean: 0.2, d: 0.125, depth: 0.02, colour: BLUE, font: RIVER, sides: false })
  }
}
