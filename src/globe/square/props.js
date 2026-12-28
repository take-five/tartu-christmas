import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { FOUNTAIN, LANTERNS, place } from '../../square/layout.js'
import { beam, propFrame } from '../../square/propFrame.js'
import { rinkFloor } from '../../square/rink.js'
import { heap } from '../magic/drifts.js'
import { icicle } from '../magic/icicles.js'
import { BARRELS, BAUBLES, BRAZIERS, GLASS_HOUSES, LAMP_LINES, PRESENTS, SLEDS, SPRUCES } from './plan.js'

const [IRON, WOOD] = [rgb('#23242c'), rgb('#8f6a50')]
const SNOW = [0.8, 0.82, 0.92]
const ball = new THREE.SphereGeometry(1, 10, 8)
const at = (x, y, z, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)
const spot = ({ u, v }, ground) => { const [x, z] = place(u, v); return [x, ground(x, z), z] }

/** The snow and the room of a glass ball. The ball is of felt, see felt/things/place.js. */
function bauble(ctx, item, ground) {
  const [x, , z] = spot(item, ground)
  heap(ctx.snow, [x, z], ground, item.r * 1.7, item.r * 0.42)
  ctx.colliders.push({ x, z, r: item.r * 0.95 })
}

function brazier(ctx, item, ground) {
  const [x, y, z] = spot(item, ground)
  for (let k = 0; k < 3; k++) { const a = k * 2.1; beam(ctx.metal, [x + Math.cos(a) * 0.4, y, z + Math.sin(a) * 0.4], [x + Math.cos(a) * 0.22, y + 0.75, z + Math.sin(a) * 0.22], 0.025, IRON) }
  for (const [h, r] of [[0.62, 0.26], [0.85, 0.36], [1.12, 0.44]]) ctx.metal.add(new THREE.TorusGeometry(r, 0.025, 5, 16).rotateX(Math.PI / 2), at(x, y + h, z), IRON)
  for (let k = 0; k < 9; k++) { const a = k * 0.698; beam(ctx.metal, [x + Math.cos(a) * 0.26, y + 0.62, z + Math.sin(a) * 0.26], [x + Math.cos(a) * 0.46, y + 1.2, z + Math.sin(a) * 0.46], 0.016, IRON) }
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4
    const r = 0.06 + 0.024 * k
    ctx.glow.add(ball, at(x + Math.cos(a) * r, y + 0.8 + 0.02 * (k % 4), z + Math.sin(a) * r, 0.09), [5 + (k % 3) * 2, 1.4 + (k % 3) * 0.6, 0.25])
    if (k < 7) ctx.glow.add(new THREE.ConeGeometry(0.09, 0.4 + 0.12 * (k % 3), 6), at(x + Math.cos(a) * r * 0.8, y + 1.06, z + Math.sin(a) * r * 0.8), [6, 2.6 + (k % 2), 0.6])
  }
  ctx.field.add(x, y + 1.5, z, '#ff8434', 38, 11)
  ctx.colliders.push({ x, z, r: 0.5 })
}

/** Snow and ice on the fountain, because its students have left the plinth. */
function frozenFountain(ctx, ground, random) {
  const [x, z] = place(FOUNTAIN.u, FOUNTAIN.v)
  const y = rinkFloor(ground)
  const cushion = [[0.68, 1.5], [0.76, 1.62], [0.72, 1.8], [0.55, 1.98], [0.3, 2.1], [0, 2.14]].map(([r, h]) => new THREE.Vector2(r, h))
  ctx.snow.add(new THREE.LatheGeometry(cushion, 24), at(x, y, z), SNOW)
  const ring = (count, r, h, most) => {
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + random() * 0.1
      const long = most * (0.25 + 0.75 * random() ** 1.6)
      icicle(ctx.snow, [x + Math.sin(a) * r, y + h, z + Math.cos(a) * r], long, 0.03 + long * 0.05, 6)
    }
  }
  ring(26, 0.64, 1.56, 0.95)
  ring(110, FOUNTAIN.radius + 0.15, 0.72, 0.5)
}

function barrel(ctx, [u, v], ground) {
  const [x, y, z] = spot({ u, v }, ground)
  const side = new THREE.LatheGeometry([[0, 0], [0.29, 0], [0.35, 0.25], [0.37, 0.45], [0.35, 0.65], [0.29, 0.9], [0.25, 0.9], [0.25, 0.85], [0, 0.85]].map(([r, h]) => new THREE.Vector2(r, h)), 14)
  ctx.wood.add(side, at(x, y, z), WOOD)
  for (const [h, r] of [[0.12, 0.325], [0.3, 0.365], [0.6, 0.365], [0.78, 0.325]]) ctx.metal.add(new THREE.TorusGeometry(r, 0.018, 4, 16).rotateX(Math.PI / 2), at(x, y + h, z), IRON)
  ctx.snow.add(ball, at(x, y + 0.9, z, 0.31, 0.17), SNOW)
  ctx.colliders.push({ x, z, r: 0.4 })
}

/** Thick wires with large round lamps from lantern to lantern. */
function lampLine(ctx, posts, ground, random) {
  for (let i = 1; i < posts.length; i++) {
    const [a, b] = [posts[i - 1], posts[i]].map((post) => { const [x, y, z] = spot(post, ground); return [x, y + 3.32, z] })
    const length = Math.hypot(b[0] - a[0], b[2] - a[2])
    if (length > 24) continue
    const sag = length * 0.05
    const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]
    const count = Math.round(length / 0.95)
    for (let k = 1; k <= count; k++) {
      beam(ctx.metal, p((k - 1) / count), p(k / count), 0.014, IRON)
      if (k === count) continue
      const [x, y, z] = p(k / count)
      ctx.metal.add(new THREE.CylinderGeometry(0.05, 0.065, 0.09, 7), at(x, y - 0.06, z), IRON)
      ctx.glow.add(ball, at(x, y - 0.2, z, 0.125, 0.135), random.pick([[5.6, 2.7, 0.9], [5.6, 2.7, 0.9], [5.2, 1.7, 1.1], [4.4, 3.4, 1.9]]))
      if (k % 4 === 2) ctx.field.add(x, y - 0.4, z, '#ff9e52', 6, 7)
    }
  }
}

/** The glass houses of the market get their full snow. In the city warm air melts it. */
function glassRoof(ctx, { u, v, front, length, width, high, low }, ground) {
  const f = propFrame(u, v, ...front)
  const [L, W] = [length / 2 + 0.05, width / 2 + 0.05]
  const floor = Math.max(...[[0, 0], [-L, -W], [L, -W], [-L, W], [L, W]].map(([s, d]) => { const [x, , z] = f.at(s, 0, d); return ground(x, z) }))
  const top = (s) => floor + low + ((high - low) * (s + L)) / (2 * L) + 0.13
  const slope = (high - low) / (2 * L)
  const n = [-f.r[0] * slope, 1, -f.r[1] * slope].map((c) => c / Math.hypot(1, slope))
  for (let k = 0; k < 4; k++) {
    const [a, b] = [-L + (k * L) / 2, -L + ((k + 1) * L) / 2]
    ctx.snow.poly([[a, -W], [b, -W], [b, W], [a, W]].map(([s, d]) => { const [x, , z] = f.at(s, 0, d); return [x, top(s), z] }), n, SNOW)
  }
}

export function addProps(ctx, ground) {
  const random = rng(2412)
  for (const item of BAUBLES) bauble(ctx, item, ground)
  for (const item of BRAZIERS) brazier(ctx, item, ground)
  for (const item of BARRELS) barrel(ctx, item, ground)
  for (const line of LAMP_LINES) lampLine(ctx, line, ground, random)
  for (const house of GLASS_HOUSES) glassRoof(ctx, house, ground)
  frozenFountain(ctx, ground, rng(1998))
  // The presents, the sledges and the firs are of felt, see felt/things/place.js. Only their room belongs to the square.
  for (const [x, , z] of SLEDS.map((item) => spot(item, ground))) ctx.colliders.push({ x, z, r: 0.5 })
  for (const [x, , z] of PRESENTS.map((item) => spot(item, ground))) ctx.colliders.push({ x, z, r: 0.75 })
  for (const [x, , z] of SPRUCES.map((item) => spot(item, ground))) ctx.colliders.push({ x, z, r: 0.45 })
  for (const lamp of LANTERNS) heap(ctx.snow, place(lamp.u, lamp.v), ground, 0.75, 0.3)
}
