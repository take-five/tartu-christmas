import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { offset } from '../geo/polygon.js'
import { rng } from '../random.js'
import { bays, chimney, cornice, course, facade, footing, hipRoof, lid, ngon, side, skirt, slope, stain, verge, wound } from './classic.js'
import { axes, block, shifted, snowOn } from './gothic.js'

const CREAM = rgb('#e6dcc0')
const WHITE = rgb('#efebe0')
const TILE = rgb('#a4492f')
const OCHRE = stain('#c4704a')
const DARK = rgb('#3a3230')
const RED = rgb('#7c2a24')
const SNOW = rgb('#c9d2e0')

const EAVES = 6.5
const TOWER = [16.5, 9.2]
const [SHAFT, BALCONY, DRUM] = [3.75, 5, 3.7]

export const ids = [30234436]

export function build(ctx, site) {
  const near = !site.far
  const random = rng(site.id)
  const { base, low } = footing(site)
  const f = axes([-156.9, 148.1], 0, base)
  const foot = low - base
  const look = { colour: CREAM, frame: WHITE, near, random, lit: 0.35, depth: 0.16 }
  const tall = (s) => ({ s, w: 1.55, y: 1.1, h: 3.9, bars: [2, 5] })

  // Two wings under one hipped roof.
  const body = wound(f.ring(0, 32.8, -0.4, 10.2))
  facade(ctx, f.north(10.2), [0, 12.4], [foot, EAVES], bays(12.4, 3, 1).map(tall), look)
  facade(ctx, f.north(10.2), [20.8, 32.8], [foot, EAVES], bays(12, 3, 0.8).map((s) => tall(s + 20.8)), look)
  facade(ctx, f.south(-0.4), [0, 12], [foot, EAVES], bays(12, 3, 1).map(tall), look)
  facade(ctx, f.south(-0.4), [20.6, 32.8], [foot, EAVES], bays(12.2, 3, 1).map((s) => tall(s + 20.6)), look)
  facade(ctx, f.west(0), [-0.4, 10.2], [foot, EAVES], [2.6, 7.2].map(tall), look)
  facade(ctx, f.east(32.8), [-0.4, 10.2], [foot, EAVES], [2.6, 7.2].map(tall), look)
  cornice(ctx, body, base + EAVES, WHITE, { near })
  course(ctx, body, base + EAVES - 0.95, 0.1, 0.05, WHITE)
  course(ctx, body, base - 0.1, 0.55, 0.06, WHITE)
  const line = [f.point(0, -0.4), f.point(32.8, -0.4), f.point(32.8, 10.2), f.point(0, 10.2)]
  hipRoof(ctx, wound(line), base + EAVES, 3.6, TILE)

  porch(ctx, f, 13.4, 9.6, foot, look, true)
  porch(ctx, f, -5.2, 0, foot, look, false)
  // The stairs behind the tower rise above the roof.
  block(ctx.plaster, f, [13.3, 19.7], [2.2, 7], [EAVES, 11.3], CREAM)
  slope(ctx.roof, [f.at(13, 1.9, 11.25), f.at(20, 1.9, 11.25), f.at(20, 7, 11.7), f.at(13, 7, 11.7)], TILE)
  for (const s of [5.6, 27.4]) chimney(ctx, f.point(s, 4.2), base + 8.5, base + 11.2, rgb('#a8593f'))

  tower(ctx, f, base, look)
  for (const [s0, s1, t0, t1] of [[0, 32.8, -0.4, 10.2], [12.4, 20.8, 9, 13.4], [12, 20.6, -5.2, 0]]) ctx.colliders.push({ ring: wound(f.ring(s0, s1, t0, t1)) })

  // Floodlights on the ground light the front, and a line of light runs under the top cornice.
  const lamp = (s, t, y, colour, power, radius) => {
    const [x, h, z] = f.at(s, t, y)
    ctx.field.add(x, h, z, colour, power, radius)
  }
  for (const s of [6.2, 26.6]) lamp(s, 13.4, 1, '#ffe2b4', 13, 11)
  for (const s of [11, 22.2]) lamp(s, 13.6, 7.4, '#ffe2b4', 16, 12)
  lamp(TOWER[0], TOWER[1] + 6.4, 14, '#fff0dc', 9, 8)
  for (const a of [-1, 1]) lamp(TOWER[0] + a * 6, TOWER[1] - 1, 15, '#fff0dc', 8, 8)
}

/** Projecting entrance with corner pilasters and a pediment. `sign` side is the front. */
function porch(ctx, f, t, back, foot, look, front) {
  const { near } = look
  const [s0, s1] = front ? [12.4, 20.8] : [12, 20.6]
  const m = (s0 + s1) / 2
  const peak = EAVES + 2.7
  const wall = front ? f.north(t) : f.south(t)
  const openings = front
    ? [{ s: m, w: 2, y: 0.2, h: 3, door: RED }, { s: m, w: 2, y: 3.3, h: 1.6, bars: [2, 1] }]
    : [{ s: m - 2.4, w: 1.2, y: 1.2, h: 2.2 }, { s: m + 2.4, w: 1.2, y: 1.2, h: 2.2 }, { s: m, w: 1, y: 6.7, h: 0.6, rise: 0.5 }]
  const top = (s) => EAVES + (1 - Math.abs(s - m) / ((s1 - s0) / 2)) * (peak - EAVES)
  facade(ctx, wall, [s0, s1], [foot, top], openings, { ...look, breaks: [m] })
  const [t0, t1] = [Math.min(t, back), Math.max(t, back)]
  facade(ctx, f.west(s0), [t0, t1], [foot, EAVES], [], look)
  facade(ctx, f.east(s1), [t0, t1], [foot, EAVES], [], look)
  for (const [a, b] of [[s0 - 0.05, s0 + 0.75], [s1 - 0.75, s1 + 0.05]]) ctx.plaster.box(wall, a, b, foot, EAVES - 0.5, 0, 0.12, WHITE)
  ctx.plaster.box(wall, s0 - 0.2, s1 + 0.2, EAVES - 0.5, EAVES - 0.1, 0, 0.18, WHITE)
  ctx.plaster.box(wall, s0 - 0.4, s1 + 0.4, EAVES - 0.1, EAVES + 0.14, 0, 0.42, WHITE)
  snowOn(ctx, wall, s0 - 0.35, s1 + 0.35, EAVES + 0.14, 0, 0.36, 0.06)
  const over = front ? t + 0.45 : t - 0.45
  for (const [a, b] of [[s0 - 0.45, m], [s1 + 0.45, m]]) {
    slope(ctx.roof, [f.at(a, over, EAVES + 0.16), f.at(b, over, peak + 0.3), f.at(b, back, peak + 0.3), f.at(a, back, EAVES + 0.16)], TILE)
    verge(ctx, wall, [a, EAVES - 0.14], [b, peak], WHITE)
  }
  if (!front) return
  const [x, y, z] = wall.at(m + 2, 3.4, 0.45)
  ctx.glow.add(new THREE.CylinderGeometry(0.13, 0.09, 0.34, 6), new THREE.Matrix4().makeTranslation(x, y, z), [6, 3.7, 1.7])
  if (near) {
    ctx.metal.add(new THREE.ConeGeometry(0.22, 0.2, 6), new THREE.Matrix4().makeTranslation(x, y + 0.27, z), DARK)
    ctx.metal.box(wall, m + 1.97, m + 2.03, 3, 3.08, 0, 0.48, DARK)
    ctx.metal.box(wall, m + 1.97, m + 2.03, 2.6, 3.08, 0, 0.06, DARK)
  }
  ctx.field.add(...wall.at(m + 2, 3.3, 0.8), '#ffc98a', 9, 9)
}

function tower(ctx, f, base, look) {
  const { near } = look
  const c = f.point(...TOWER)
  const at = (y) => base + y
  const n = near ? 40 : 14
  const m = (y) => new THREE.Matrix4().makeTranslation(c[0], at(y), c[1])
  ctx.plaster.add(new THREE.CylinderGeometry(SHAFT, SHAFT, 8.4, n, 1, true), m(8.7), CREAM)
  // Small windows stand in flat frames because the wall is round.
  for (const a of [Math.PI / 2, Math.PI / 2 - 1.1, Math.PI / 2 + 1.1, Math.PI / 2 + 2.4]) {
    const ring = ngon(c, SHAFT + 0.05, 4, -a + Math.PI / 4)
    const i = ring.reduce((best, _, k) => {
      const w = side(ring, k, base)
      return w.n[0] * Math.cos(a) - w.n[1] * Math.sin(a) > 0.99 ? k : best
    }, 0)
    const e = side(ring, i, base)
    const wall = shifted(e, SHAFT * (1 - Math.SQRT1_2) - 0.09)
    const mid = e.length / 2
    ctx.plaster.box(wall, mid - 0.7, mid + 0.7, 9.35, 11.45, -0.35, 0, WHITE)
    facade(ctx, shifted(wall, 0.06), [mid - 0.5, mid + 0.5], [9.5, 11.3], [{ s: mid, w: 0.9, y: 9.55, h: 1.7 }], { ...look, depth: 0.05 })
  }

  const sides = 10
  const deck = ngon(c, BALCONY, sides)
  const under = ngon(c, SHAFT + 0.1, sides)
  skirt(ctx.wood, under, at(11.9), deck, at(12.7), OCHRE)
  skirt(ctx.wood, deck, at(12.7), deck, at(13.95), OCHRE)
  const inner = offset(deck, -0.14)
  skirt(ctx.wood, inner, at(13.95), inner, at(12.9), OCHRE)
  skirt(ctx.snow, offset(deck, 0.06), at(13.95), inner, at(14.04), SNOW)
  lid(ctx.snow, inner, at(12.92), SNOW)
  if (near) for (let i = 0; i < sides; i++) {
    const w = side(deck, i, base)
    for (const y of [12.72, 13.1, 13.82]) ctx.wood.box(w, 0, w.length, y, y + 0.1, 0, 0.05, stain('#d98d5c'))
    const cells = 3
    for (let k = 0; k < cells; k++) {
      const [a, b] = [(w.length * k) / cells, (w.length * (k + 1)) / cells]
      for (const [p, q] of [[13.2, 13.82], [13.82, 13.2]]) ctx.wood.poly([w.at(a, p - 0.03, 0.04), w.at(b, q - 0.03, 0.04), w.at(b, q + 0.04, 0.04), w.at(a, p + 0.04, 0.04)], [w.n[0], 0, w.n[1]], stain('#d98d5c'))
      ctx.wood.box(w, a - 0.04, a + 0.04, 13.1, 13.9, 0, 0.05, stain('#d98d5c'))
    }
    // Curved brackets under the balcony.
    const [dx, dz] = [deck[i][0] - c[0], deck[i][1] - c[1]].map((v) => v / BALCONY)
    const g = axes(c, Math.atan2(dz, dx), base)
    block(ctx.wood, g, [SHAFT - 0.05, SHAFT + 0.18], [-0.12, 0.12], [10.7, 12.4], DARK)
    block(ctx.wood, g, [SHAFT - 0.05, SHAFT + 0.55], [-0.12, 0.12], [11.6, 12.4], DARK)
    block(ctx.wood, g, [SHAFT - 0.05, BALCONY - 0.3], [-0.12, 0.12], [12.1, 12.62], DARK)
  }

  // The turning room at the top: dark panels, windows and white posts at the corners.
  const drum = ngon(c, DRUM, sides)
  for (let i = 0; i < sides; i++) {
    const w = side(drum, i, base)
    const o = i % 3 === 1 ? [{ s: w.length / 2, w: 1.3, y: 13.9, h: 1.9, bars: [2, 3] }] : []
    facade(ctx, w, [0, w.length], [12.9, 16.6], o, { ...look, colour: rgb('#5a4f4a'), frame: rgb('#d9a56c'), lit: 1, builder: ctx.wood, depth: 0.06 })
    ctx.paint.box(w, -0.17, 0.17, 12.9, 18.2, -0.12, 0.13, WHITE, { back: true })
    ctx.paint.box(w, w.length - 0.17, w.length, 12.9, 16.6, 0, 0.13, WHITE)
    ctx.glow.box(w, 0, w.length, 16.42, 16.5, 0.1, 0.2, [3.4, 2.9, 2.2])
    if (near) for (const y of [17.1, 18]) ctx.paint.box(w, 0, w.length, y, y + 0.07, -0.04, 0.04, WHITE, { back: true })
  }
  const roof = offset(drum, 0.35)
  skirt(ctx.wood, roof, at(16.55), roof, at(16.8), RED)
  lid(ctx.wood, roof, at(16.55), RED, -1)
  lid(ctx.snow, roof, at(16.84), SNOW)

  ctx.paint.add(new THREE.CylinderGeometry(0.05, 0.07, 5.6, 6), m(19.6), WHITE)
  const wall = axes(c, 0.5, base).south(0)
  ;['#1f62ad', '#17171a', '#e9e9e9'].forEach((colour, k) => {
    for (const s of [1, -1]) ctx.fabric.poly([[0.08, 22.2], [0.9, 22.02], [1.7, 21.9], [1.7, 21.5], [0.9, 21.62], [0.08, 21.8]].map(([a, y], i) => wall.at(a, y - k * 0.4, i === 1 || i === 4 ? 0.14 : 0)), [wall.n[0] * s, 0, wall.n[1] * s], rgb(colour))
  })
}
