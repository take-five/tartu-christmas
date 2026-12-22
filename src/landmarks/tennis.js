import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { bays, facade, footing, lid, side, skirt, wound } from './classic.js'
import { axes, block, snowOn } from './gothic.js'
import { fence } from './rail.js'

const GREEN = rgb('#3f5a4a')
const GREY = rgb('#8b9094')
const WOOD = rgb('#a08a6c')
const WALL = rgb('#cfc6b2')
const FRAME = rgb('#e6e2d8')
const SNOW = rgb('#c9d2e0')

const [COURTS, CLUB] = [30248806, 30238603]
export const ids = [COURTS, CLUB]

// Corners of the five courts. The net stands across the middle of the longer sides.
const PITCHES = [
  [[-546.7, -33.1], [-535, -32.4], [-536.5, -7.1], [-548.5, -7.8]],
  [[-533.1, -32.3], [-520.8, -31.6], [-522.5, -6.3], [-534.8, -7]],
  [[-518.3, -31.4], [-506, -30.7], [-507.7, -5.4], [-520, -6.2]],
  [[-516.7, -3.3], [-508.2, -2.7], [-509.3, 13.5], [-517.8, 13]],
  [[-522.7, 1.1], [-523.2, 12.2], [-547.7, 10.9], [-547.2, -0.2]],
]
const YARD = [[-549.6, -36.2], [-503.6, -33.6], [-505.8, 1], [-507, 15.6], [-549.8, 13.4]]

export function build(ctx, site) {
  if (site.id === CLUB) clubhouse(ctx, site)
  else courts(ctx, site)
}

/** The courts are closed in winter: snow on the ground, no nets, lamps off. */
function courts(ctx, site) {
  const near = !site.far
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  for (const [a, b, c, d] of PITCHES) {
    const [p, q] = [mid(a, d), mid(b, c)]
    const f = axes(p, Math.atan2(q[1] - p[1], q[0] - p[0]), site.ground(...mid(p, q)))
    const length = Math.hypot(q[0] - p[0], q[1] - p[1])
    for (const s of [-0.25, length + 0.25]) {
      block(ctx.metal, f, [s - 0.05, s + 0.05], [-0.05, 0.05], [-0.1, 1.07], GREEN)
      block(ctx.snow, f, [s - 0.06, s + 0.06], [-0.06, 0.06], [1.07, 1.12], SNOW)
      const [x, z] = f.point(s, 0)
      ctx.colliders.push({ x, z, r: 0.1 })
    }
    // Umpire chair and a bench beside the court, both with snow.
    const s = length + 1
    for (const [ds, dt] of [[0, -0.3], [0.5, -0.3], [0, 0.3], [0.5, 0.3]]) block(ctx.wood, f, [s + ds - 0.03, s + ds + 0.03], [dt - 0.03, dt + 0.03], [-0.1, 1.5], WOOD)
    block(ctx.wood, f, [s - 0.05, s + 0.55], [-0.35, 0.35], [1.42, 1.5], WOOD)
    block(ctx.snow, f, [s - 0.05, s + 0.55], [-0.35, 0.35], [1.5, 1.62], SNOW)
    block(ctx.wood, f, [s + 0.5, s + 0.56], [-0.35, 0.35], [1.5, 2.1], WOOD)
    block(ctx.wood, f, [s, s + 0.4], [1.5, 3.3], [0.38, 0.45], WOOD)
    block(ctx.snow, f, [s, s + 0.4], [1.5, 3.3], [0.45, 0.55], SNOW)
    for (const t of [1.65, 3.1]) block(ctx.wood, f, [s + 0.05, s + 0.35], [t - 0.04, t + 0.04], [-0.1, 0.38], WOOD)
    ctx.colliders.push({ ring: wound(f.ring(s - 0.05, s + 0.55, -0.35, 3.3)) })
  }

  const look = { high: 3.2, rails: near ? [0.1, 0.72, 1.34, 1.96, 2.58, 3.2] : [0.1, 1.6, 3.2], step: 0.42, post: near ? 3 : 7, thick: 0.014, colour: GREEN, near }
  fence(ctx, site, YARD, { ...look, closed: true })
  fence(ctx, site, [[-549.5, -4.2], [-519.4, -2.6]], look)

  for (const [x, z] of [[-549.3, -20], [-534.2, -35], [-504.3, -18.5], [-519, -34.2], [-549.3, 5.5], [-506.8, 5.5]]) mast(ctx, site, x, z)
}

/** Lamp mast with two dark floodlights that look at the middle of the yard. */
function mast(ctx, site, x, z) {
  const f = axes([x, z], Math.atan2(-12 - z, -527 - x), site.ground(x, z))
  block(ctx.metal, f, [-0.09, 0.09], [-0.09, 0.09], [-0.3, 9], GREY)
  block(ctx.metal, f, [0.05, 0.15], [-0.9, 0.9], [8.7, 8.8], GREY)
  for (const t of [-0.6, 0.6]) {
    block(ctx.metal, f, [0.1, 0.5], [t - 0.25, t + 0.25], [8.8, 9.1], GREY)
    block(ctx.snow, f, [0.1, 0.5], [t - 0.25, t + 0.25], [9.1, 9.18], SNOW)
  }
  ctx.colliders.push({ x, z, r: 0.16 })
}

/** One-storey clubhouse with a flat roof. It is locked and dark. */
function clubhouse(ctx, site) {
  const near = !site.far
  const { base, low } = footing(site)
  const high = 3.1
  const look = { colour: WALL, frame: FRAME, lit: 0, near, random: rng(site.id), depth: 0.14 }
  const shell = wound([[-553.5, 29.5], [-553.4, 24.1], [-549.5, 24.1], [-549.4, 21.2], [-539, 21.5], [-538.9, 17.2], [-523.4, 17.9], [-523.8, 29.2], [-537.5, 28.6]])
  shell.forEach((_, i) => {
    const wall = side(shell, i, base)
    const l = wall.length
    const south = wall.n[1] < -0.8
    const openings = l < 3 ? [] : bays(l, Math.max(1, Math.round(l / 2.7)), 0.3).map((s, k) => (south && k === 1 ? { s, w: 1.1, y: 0.05, h: 2.1, door: rgb('#5b4a3a') } : { s, w: 1.5, y: 0.95, h: 1.3, bars: [1, 0] }))
    facade(ctx, wall, [0, l], [low - base, high], openings, look)
    ctx.wood.box(wall, -0.15, l + 0.15, high - 0.25, high + 0.12, 0, 0.3, WOOD)
    if (openings.length && near) for (const o of openings) if (!o.door) snowOn(ctx, wall, o.s - 0.75, o.s + 0.75, 0.95, 0, 0.1, 0.05)
  })
  for (const ring of [[[-553.7, 29.7], [-553.6, 23.9], [-538.9, 23.9], [-538.9, 28.9]], [[-549.7, 24], [-549.6, 21], [-538.9, 21.3], [-538.9, 24]], [[-539, 28.9], [-539.1, 17], [-523.2, 17.7], [-523.6, 29.4]]]) {
    const roof = wound(ring)
    skirt(ctx.snow, roof, base + high + 0.1, roof, base + high + 0.26, SNOW)
    lid(ctx.snow, roof, base + high + 0.26, SNOW)
    ctx.colliders.push({ ring: roof })
  }
}
