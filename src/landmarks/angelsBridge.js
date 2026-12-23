import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { stain } from './classic.js'
import { block, snowOn } from './gothic.js'
import { medallion, strip, walkway } from './walkway.js'

const SALMON = stain('#c27a50')
const RUST = stain('#96543a')
const CREAM = rgb('#dcbf7e')
const WHITE = rgb('#ece8df')
const BASE = rgb('#8d8983')
const SNOW = rgb('#c9d2e0')
const BRONZE = rgb('#5d6f68')

const HALF = 1.9
const PIERS = [10.2, 14.4, 18.8, 23]
const [LEFT, RIGHT] = [PIERS[0] - 0.55, PIERS[3] + 0.55]
const MIDDLE = (LEFT + RIGHT) / 2

export const ids = [33238707]

const frame = (site) => walkway(site, { shift: -0.5, half: HALF, camber: 0.35 })
export const deck = (site) => frame(site).deck

export function build(ctx, site) {
  const near = !site.far
  const { f, length, level } = frame(site)
  const down = (d) => (s) => level(s) - d
  const ground = (s, t) => site.ground(...f.point(s, t))
  const cuts = [-1, 3, LEFT, MIDDLE, RIGHT, length - 3, length + 1]

  for (let k = 1; k < cuts.length; k++) {
    const span = [cuts[k - 1], cuts[k]]
    strip(ctx.wood, f, span, [-HALF, HALF], down(0.22), level, RUST, { top: ctx.snow, topColour: SNOW })
    for (const t of [-HALF - 0.12, HALF - 0.12]) strip(ctx.wood, f, span, [t, t + 0.24], down(0.62), down(0.2), SALMON)
  }
  if (near) for (let s = 0.4; s < length; s += 0.62) {
    if (s > LEFT && s < RIGHT) continue
    strip(ctx.wood, f, [s, s + 0.16], [-HALF - 0.28, HALF + 0.28], down(0.42), down(0.24), RUST)
  }

  // Four pairs of cream piers with white corners carry the middle part.
  for (const s of PIERS) for (const t of [-HALF + 0.35, HALF - 0.35]) {
    const [foot, top] = [ground(s, t) - 0.4, level(s) - 1.05]
    block(ctx.plaster, f, [s - 0.46, s + 0.46], [t - 0.46, t + 0.46], [foot, top], CREAM)
    block(ctx.plaster, f, [s - 0.62, s + 0.62], [t - 0.62, t + 0.62], [foot, foot + 0.75], BASE)
    block(ctx.plaster, f, [s - 0.6, s + 0.6], [t - 0.6, t + 0.6], [top - 0.14, top + 0.05], WHITE)
    if (near) for (const a of [-1, 1]) for (const b of [-1, 1]) {
      block(ctx.plaster, f, [s + a * 0.44 - 0.07, s + a * 0.44 + 0.07], [t + b * 0.44 - 0.07, t + b * 0.44 + 0.07], [foot + 0.75, top], WHITE)
    }
    ctx.colliders.push({ ring: f.ring(s - 0.62, s + 0.62, t - 0.62, t + 0.62), y1: top - 1 })
  }

  // Low cream walls hold the banks. Short posts stand on them and carry the outer spans.
  for (const [a, b, posts] of [[4.6, LEFT + 0.1, [2.4, 5.2, 7.8]], [RIGHT - 0.1, 27, [25.4, 27.8, 30]]]) {
    const inner = a < MIDDLE ? b : a
    const top = ground(inner, 0) + 3
    block(ctx.plaster, f, [a, b], [-HALF + 0.1, HALF - 0.1], [ground(inner, 0) - 0.5, top], CREAM)
    block(ctx.snow, f, [a, b], [-HALF + 0.05, HALF - 0.05], [top, top + 0.09], SNOW)
    ctx.colliders.push({ ring: f.ring(a, b, -HALF + 0.1, HALF - 0.1), y1: top - 0.4 })
    for (const s of posts) for (const t of [-HALF + 0.4, HALF - 0.4]) {
      const [foot, high] = [Math.min(top, ground(s, t)) - 0.3, level(s) - 0.62]
      if (high - foot < 0.4) continue
      block(ctx.plaster, f, [s - 0.34, s + 0.34], [t - 0.34, t + 0.34], [foot, high - 0.1], CREAM)
      block(ctx.plaster, f, [s - 0.42, s + 0.42], [t - 0.42, t + 0.42], [high - 0.16, high], WHITE)
    }
  }
  for (const s of [-0.8, length + 0.8]) for (const t of [-HALF - 0.15, HALF + 0.15]) {
    block(ctx.plaster, f, [s - 0.45, s + 0.45], [t - 0.3, t + 0.3], [ground(s, t) - 0.5, level(s) + 1.1], CREAM)
    block(ctx.snow, f, [s - 0.52, s + 0.52], [t - 0.37, t + 0.37], [level(s) + 1.1, level(s) + 1.24], SNOW)
  }

  for (const side of [-1, 1]) {
    panel(ctx, f, side, level(MIDDLE), near)
    for (const [a, b] of [[-0.35, LEFT], [RIGHT, length + 0.35]]) railing(ctx, f, side, a, b, level, near)
    const t = side * (HALF + 0.02)
    ctx.colliders.push({ ring: f.ring(-1, length + 1, t - 0.1, t + 0.1), y0: Math.min(level(0), level(length)) - 0.6 })
  }

  const lamp = (s, t, y, power, radius) => {
    const [x, h, z] = f.at(s, t, y)
    ctx.field.add(x, h, z, '#ffc48a', power, radius)
  }
  for (const s of [12.3, 20.9]) lamp(s, 0, level(s) - 1.6, 9, 11)
  for (const side of [-1, 1]) lamp(MIDDLE, side * 5.2, level(MIDDLE) - 1.4, 11, 11)
}

/** The boarded middle part with the stepped top and the round relief. */
function panel(ctx, f, side, y, near) {
  const wall = side < 0 ? f.south(-HALF - 0.14) : f.north(HALF + 0.14)
  const box = (builder, s0, s1, y0, y1, d, colour, d0 = -0.28) => builder.box(wall, s0, s1, y + y0, y + y1, d0, d, colour, { back: true })
  box(ctx.wood, LEFT, RIGHT, -0.5, 0.98, 0.06, SALMON)
  box(ctx.wood, MIDDLE - 2.6, MIDDLE + 2.6, 0.98, 1.68, 0.06, SALMON)
  box(ctx.wood, LEFT - 0.05, RIGHT + 0.05, -0.58, -0.4, 0.2, RUST, -0.3)
  box(ctx.plaster, LEFT - 0.05, RIGHT + 0.05, -0.92, -0.58, 0.1, CREAM)
  box(ctx.paint, LEFT - 0.08, RIGHT + 0.08, -0.98, -0.9, 0.18, WHITE, -0.3)
  box(ctx.wood, LEFT - 0.065, RIGHT + 0.065, -1.22, -0.98, 0.08, RUST, -0.27)
  for (const [a, b, h] of [[LEFT - 0.08, MIDDLE - 2.6, 0.98], [MIDDLE + 2.6, RIGHT + 0.08, 0.98], [MIDDLE - 2.72, MIDDLE + 2.72, 1.68]]) {
    box(ctx.paint, a, b, h, h + 0.1, 0.16, WHITE, -0.36)
    snowOn(ctx, wall, a, b, y + h + 0.1, -0.34, 0.14, 0.1)
  }
  const [x, h, z] = wall.at(MIDDLE, y + 0.72, 0.1)
  const turn = new THREE.Matrix4().makeRotationY(Math.atan2(wall.n[0], wall.n[1])).setPosition(x, h, z)
  medallion(ctx, turn, 0.72, BRONZE, near)
  if (!near) return
  for (let s = LEFT + 0.4; s < RIGHT; s += 1.31) {
    const [bx, by, bz] = wall.at(s, y - 0.75, 0.1)
    ctx.paint.add(new THREE.SphereGeometry(0.13, 10, 6).scale(1, 1, 0.5), turn.clone().setPosition(bx, by, bz), WHITE)
  }
}

/** White iron railing. Its top line follows the deck. */
function railing(ctx, f, side, a, b, level, near) {
  const t = side * (HALF + 0.02)
  const rail = (y, k = 0.03) => strip(ctx.paint, f, [a, b], [t - k, t + k], (s) => level(s) + y - k, (s) => level(s) + y + k, WHITE)
  rail(1.0, 0.045)
  rail(0.14)
  strip(ctx.snow, f, [a, b], [t - 0.05, t + 0.05], (s) => level(s) + 1.045, (s) => level(s) + 1.09, SNOW)
  const step = near ? 0.17 : 0.9
  for (let s = a + step / 2; s < b; s += step) {
    const k = near ? 0.011 : 0.05
    ctx.paint.poly([f.at(s - k, t, level(s) + 0.14), f.at(s + k, t, level(s) + 0.14), f.at(s + k, t, level(s) + 1), f.at(s - k, t, level(s) + 1)], f.direction(0, side), WHITE)
    ctx.paint.poly([f.at(s - k, t, level(s) + 0.14), f.at(s + k, t, level(s) + 0.14), f.at(s + k, t, level(s) + 1), f.at(s - k, t, level(s) + 1)], f.direction(0, -side), WHITE)
  }
  if (near) for (let s = a + 0.05; s < b; s += 1.9) block(ctx.paint, f, [s - 0.035, s + 0.035], [t - 0.035, t + 0.035], [level(s), level(s) + 1.05], WHITE)
}
