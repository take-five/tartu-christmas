import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { WARM } from '../light/Bulbs.js'
import { block, snowOn } from './gothic.js'
import { medallion, strip, walkway } from './walkway.js'

const CONCRETE = rgb('#b3aa9b')
const SHADE = rgb('#978f82')
const SNOW = rgb('#c9d2e0')
const BRONZE = rgb('#4d625a')

const HALF = 1.65
// The arch starts this far from both ends and rises to 1.35 m below the deck.
const [START, CROWN, FOOT, RING] = [2.7, 1.35, 4.2, 0.62]

export const ids = [53879353]

const frame = (site) => walkway(site, { shift: 0.8, half: HALF, over: 1.5 })
export const deck = (site) => frame(site).deck

export function build(ctx, site) {
  const near = !site.far
  const { f, length, level } = frame(site)
  const middle = length / 2
  const reach = middle - START
  const y = level(middle)
  const under = (s) => y - CROWN - (FOOT - CROWN) * ((s - middle) / reach) ** 2
  const n = near ? 22 : 8
  const at = (k) => START + (2 * reach * k) / n
  const parts = [-1.5, START, middle, length - START, length + 1.5]

  for (let k = 1; k < parts.length; k++) {
    strip(ctx.plaster, f, [parts[k - 1], parts[k]], [-HALF - 0.12, HALF + 0.12], (s) => level(s) - 0.34, level, CONCRETE, { top: ctx.snow, topColour: SNOW })
  }
  for (let k = 0; k < n; k++) strip(ctx.plaster, f, [at(k), at(k + 1)], [-HALF + 0.1, HALF - 0.1], under, (s) => under(s) + RING, k % 2 && near ? SHADE.map((v, i) => (v + CONCRETE[i]) / 2) : CONCRETE)
  for (let s = START + 0.9; s < length - START; s += (2 * reach - 1.8) / 8) {
    const low = under(s) + RING - 0.1
    if (level(s) - 0.34 - low < 0.12) continue
    for (const t of [-HALF + 0.3, HALF - 0.3]) block(ctx.plaster, f, [s - 0.16, s + 0.16], [t - 0.18, t + 0.18], [low, level(s) - 0.3], CONCRETE)
  }
  // Solid ends of the bridge. They reach into the banks.
  for (const [a, b] of [[-1.5, START + 0.35], [length - START - 0.35, length + 1.5]]) {
    const inner = a < middle ? b : a
    const foot = Math.min(site.ground(...f.point(inner, -HALF)), site.ground(...f.point(inner, HALF)), y - FOOT) - 0.6
    block(ctx.plaster, f, [a, b], [-HALF, HALF], [foot, level(a) - 0.3], SHADE)
    ctx.colliders.push({ ring: f.ring(a, b, -HALF, HALF), y1: level(a) - 0.8 })
  }
  for (const side of [-1, 1]) parapet(ctx, f, side, length, level, near)
  christmasLights(ctx, f, middle, under, y)
}

/** Concrete parapet with sunk panels and a taller piece with a round relief in the middle. */
function parapet(ctx, f, side, length, level, near) {
  const t = side * (HALF + 0.02)
  const middle = length / 2
  const y = level(middle)
  const wall = side < 0 ? f.south(t - 0.14) : f.north(t + 0.14)
  strip(ctx.plaster, f, [-1.5, length + 1.5], [t - 0.13, t + 0.13], (s) => level(s) - 0.02, (s) => level(s) + 1, CONCRETE)
  strip(ctx.snow, f, [-1.5, length + 1.5], [t - 0.17, t + 0.17], (s) => level(s) + 1, (s) => level(s) + 1.12, SNOW)
  ctx.colliders.push({ ring: f.ring(-1.5, length + 1.5, t - 0.15, t + 0.15), y0: level(0) - 0.8 })
  if (near) for (let k = 0; k < 14; k++) {
    const s = 0.2 + ((length - 0.4) * (k + 0.5)) / 14
    if (Math.abs(s - middle) < 1.4) continue
    const [a, b] = [level(s) + 0.16, level(s) + 0.84]
    for (const [s0, s1, y0, y1] of [[s - 0.62, s + 0.62, a - 0.09, a], [s - 0.62, s + 0.62, b, b + 0.09], [s - 0.62, s - 0.53, a, b], [s + 0.53, s + 0.62, a, b]]) ctx.plaster.box(wall, s0, s1, y0, y1, 0, 0.05, SHADE)
    ctx.plaster.box(wall, s + 0.76, s + 0.9, level(s), level(s) + 1, 0, 0.07, CONCRETE)
  }
  const shape = [[-1, -0.05], [-1, 1.2], [-0.55, 1.68], [0.55, 1.68], [1, 1.2], [1, -0.05]]
  const out = [wall.n[0], 0, wall.n[1]]
  ctx.plaster.poly(shape.map(([s, h]) => wall.at(middle + s, y + h, 0.1)), out, CONCRETE)
  ctx.plaster.poly(shape.map(([s, h]) => wall.at(middle + s, y + h, -0.36)), out.map((v) => -v), CONCRETE)
  for (let k = 1; k < shape.length; k++) {
    const [[s0, h0], [s1, h1]] = [shape[k - 1], shape[k]]
    const l = Math.hypot(s1 - s0, h1 - h0)
    const normal = [(-(h1 - h0) / l) * wall.r[0], (s1 - s0) / l, (-(h1 - h0) / l) * wall.r[1]]
    const top = normal[1] > 0.5
    ;(top ? ctx.snow : ctx.plaster).poly([wall.at(middle + s0, y + h0, 0.1), wall.at(middle + s1, y + h1, 0.1), wall.at(middle + s1, y + h1, -0.36), wall.at(middle + s0, y + h0, -0.36)], normal, top ? SNOW : CONCRETE)
  }
  const [x, h, z] = wall.at(middle, y + 0.82, 0.13)
  const m = new THREE.Matrix4().makeRotationY(Math.atan2(wall.n[0], wall.n[1])).setPosition(x, h, z)
  // A portrait relief looks one way and a wreath looks the other way.
  if (side < 0) medallion(ctx, m, 0.62, BRONZE, near)
  else ctx.metal.add(new THREE.TorusGeometry(0.55, 0.1, near ? 6 : 3, near ? 24 : 8), m, BRONZE)
  if (near) snowOn(ctx, wall, -1.5, middle - 1, level(0) - 0.32, 0, 0.1, 0.05)
}

/** Two lamps and swags of bulbs hang under the arch in December. */
function christmasLights(ctx, f, middle, under, y) {
  const hooks = [-6.6, -3, 3, 6.6].map((d) => middle + d)
  for (let k = 1; k < hooks.length; k++) {
    const [a, b] = [hooks[k - 1], hooks[k]]
    for (const sag of k === 2 ? [0.7, 1.05] : [0.35]) {
      ctx.bulbs.line(Array.from({ length: 13 }, (_, i) => {
        const [t, s] = [i / 12, a + ((b - a) * i) / 12]
        return f.at(s, 0, under(a) * (1 - t) + under(b) * t - 0.1 - 4 * sag * t * (1 - t))
      }), 0.24, WARM, 0.04, 0.1)
    }
  }
  for (const s of [hooks[1], hooks[2]]) {
    const [x, h, z] = f.at(s, 0, under(s) - 0.18)
    ctx.glow.add(new THREE.SphereGeometry(0.12, 8, 6), new THREE.Matrix4().makeTranslation(x, h, z), [8, 4.4, 1.6])
    ctx.field.add(x, h - 0.6, z, '#ff9f4a', 34, 18)
  }
  for (const side of [-1, 1]) for (const d of [-7, 7]) {
    const [x, h, z] = f.at(middle + d, side * 5.5, y - 0.8)
    ctx.field.add(x, h, z, '#e8ecff', 9, 10)
  }
}
