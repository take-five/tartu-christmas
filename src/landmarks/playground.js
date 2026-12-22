import { rgb } from '../geo/MeshBuilder.js'
import { slope, wound } from './classic.js'
import { limb, place } from './figures.js'
import { axes, block } from './gothic.js'

const YELLOW = rgb('#e2a92c')
const BLUE = rgb('#2f78b8')
const GREEN = rgb('#3d6b4a')
const ROPE = rgb('#3a3a3c')
const SNOW = rgb('#c9d2e0')

export const ids = [234992445]

/** Children's playground: a climbing tower with a slide, two climbing frames, swings and beams. */
export function build(ctx, site) {
  const near = !site.far
  const spot = (x, z, angle) => {
    const f = axes([x, z], angle, site.ground(x, z))
    const post = (s, t, y, r = 0.06, colour = YELLOW) => {
      block(ctx.paint, f, [s - r, s + r], [t - r, t + r], [-0.4, y], colour)
      const [px, pz] = f.point(s, t)
      ctx.colliders.push({ x: px, z: pz, r: r + 0.03 })
    }
    const beam = (a, b, r, colour = YELLOW) => limb(ctx.paint, place(...f.at(0, 0, 0), -angle), [a, b].map(([s, t, y]) => [s, y, -t, r]), colour, near ? 6 : 4)
    return { f, post, beam }
  }
  tower(ctx, spot(-297, -72, 0.4), near)
  frame(ctx, spot(-291, -66, 1.1), near)
  frame(ctx, spot(-303, -77, 0.2), near)
  swings(ctx, spot(-303, -63, 0.7))

  // Low beams for balance.
  const { f, post, beam } = spot(-289, -76, 0.9)
  for (const [s, y] of [[0, 0.5], [1.8, 0.65], [3.6, 0.45]]) post(s, 0, y, 0.05, GREEN)
  beam([0, 0, 0.52], [1.8, 0, 0.67], 0.09)
  beam([1.8, 0, 0.67], [3.6, 0, 0.47], 0.09)
  block(ctx.snow, f, [0, 1.8], [-0.06, 0.06], [0.66, 0.7], SNOW)
}

function tower(ctx, { f, post, beam }, near) {
  for (const s of [-0.7, 0.7]) for (const t of [-0.7, 0.7]) post(s, t, 3)
  block(ctx.wood, f, [-0.7, 0.7], [-0.7, 0.7], [1.3, 1.4], YELLOW)
  block(ctx.snow, f, [-0.62, 0.62], [-0.62, 0.62], [1.4, 1.48], SNOW)
  for (const t of [-0.72, 0.68]) block(ctx.paint, f, [-0.68, 0.68], [t, t + 0.04], [1.5, 2.1], BLUE)
  // Gable roof.
  for (const s of [-1, 1]) {
    slope(ctx.roof, [f.at(s, -0.95, 2.85), f.at(s, 0.95, 2.85), f.at(0, 0.95, 3.75), f.at(0, -0.95, 3.75)], BLUE)
    slope(ctx.paint, [f.at(s, -0.95, 2.82), f.at(s, 0.95, 2.82), f.at(0, 0.95, 3.72), f.at(0, -0.95, 3.72)], BLUE, -1)
  }
  // Slide on one side and a ladder on the other side.
  slope(ctx.metal, [f.at(0.7, -0.28, 1.4), f.at(0.7, 0.28, 1.4), f.at(3.1, 0.28, 0.3), f.at(3.1, -0.28, 0.3)], rgb('#9aa3aa'))
  slope(ctx.snow, [f.at(0.75, -0.24, 1.42), f.at(0.75, 0.24, 1.42), f.at(3.05, 0.24, 0.35), f.at(3.05, -0.24, 0.35)], SNOW)
  for (const t of [-0.3, 0.3]) beam([0.7, t, 1.5], [3.1, t, 0.4], 0.05)
  for (const t of [-0.35, 0.35]) beam([-0.7, t, 1.5], [-1.9, t, 0], 0.05)
  for (let k = 1; k < (near ? 6 : 3); k++) {
    const q = k / (near ? 6 : 3)
    beam([-1.9 + 1.2 * q, -0.35, 1.5 * q], [-1.9 + 1.2 * q, 0.35, 1.5 * q], 0.03)
  }
  ctx.colliders.push({ ring: wound(f.ring(-1.9, 3.1, -0.35, 0.35)) })
}

/** Two posts with a rope net between them. */
function frame(ctx, { post, beam }, near) {
  for (const s of [-1.1, 1.1]) post(s, 0, 2.5, 0.08)
  beam([-1.1, 0, 2.4], [1.1, 0, 2.4], 0.05)
  if (near) for (let k = 0; k < 6; k++) {
    beam([-1.1 + k * 0.44, 0, 0.2], [-1.1 + k * 0.44, 0, 2.4], 0.014, ROPE)
    beam([-1.1, 0, 0.2 + k * 0.4], [1.1, 0, 0.2 + k * 0.4], 0.014, ROPE)
  }
}

/** Swing frame. The two seats have snow on them. */
function swings(ctx, { f, post, beam }) {
  for (const s of [-1.8, 1.8]) {
    for (const t of [-0.8, 0.8]) beam([s, t, -0.1], [s, 0, 2.3], 0.055)
    post(s, 0, 0.1)
  }
  beam([-1.8, 0, 2.3], [1.8, 0, 2.3], 0.06)
  for (const m of [-0.85, 0.85]) {
    for (const d of [-0.22, 0.22]) beam([m + d, 0, 0.5], [m + d, 0, 2.3], 0.012, ROPE)
    block(ctx.wood, f, [m - 0.25, m + 0.25], [-0.1, 0.1], [0.45, 0.5], ROPE)
    block(ctx.snow, f, [m - 0.24, m + 0.24], [-0.09, 0.09], [0.5, 0.56], SNOW)
  }
}
