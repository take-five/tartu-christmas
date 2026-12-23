import * as THREE from 'three'
import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { columnAt } from '../parts/building.js'
import { lettering } from '../parts/lettering.js'
import { bar, lerp, steps } from '../parts/span.js'
import { BLACK, BULB, F, LAMP, TIN, WOOD, spot, wall } from './plan.js'

// Things in the yard are from night photos of the winter of 2019 and a photo of April 2024. Their exact places are a guess.
const GARLAND = [[1.7, 0.12, 0.06], [2, 1.4, 0.6], [0.1, 1.2, 0.4]]
/** Garlands over the yard: from the wall on the west side to the wall on the east side, as [u, v]. */
const LINES = [[[30, 18.2], [33, 39.9]], [[43.5, 22.4], [38, 39.9]], [[49.6, 22.4], [56, 39.9]], [[62, 11.2], [58, 39.9]], [[70, 11.2], [74, 39.9]], [[84, 11.2], [80, 39.9]]]
const HANG = 25.6

function garlands(ctx, far) {
  LINES.forEach(([a, b], line) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const at = (t) => F.at(lerp(a[0], b[0], t), HANG - 4 * t * (1 - t) * length * 0.045, lerp(a[1], b[1], t))
    const count = Math.round(length / 0.75)
    for (let k = 1; k < count; k++) {
      const [x, y, z] = at(k / count)
      ctx.bulbs.add(x, y - 0.08, z, GARLAND[k % 3], 0.06)
    }
    if (!far) for (let k = 0; k < 10; k++) bar(ctx.metal, at(k / 10), at((k + 1) / 10), 0.01, BLACK)
    for (const t of [0.25, 0.5, 0.75]) {
      const [x, y, z] = at(t)
      ctx.field.add(x, y - 0.6, z, line % 2 ? '#ffc98c' : '#ffb98a', 22, 15)
    }
  })
  // A shining ball hangs over the middle of the yard.
  const [x, y, z] = F.at(50.5, HANG - 1.9, 29)
  ctx.glow.add(new THREE.SphereGeometry(0.45, far ? 6 : 16, far ? 4 : 10), new THREE.Matrix4().makeTranslation(x, y, z), [0.7, 0.85, 1.1])
  ctx.metal.box(F, 50.48, 50.52, y + 0.4, HANG - 0.95, 28.98, 29.02, TIN, { back: true })
  ctx.field.add(x, y, z, '#d6e6ff', 12, 11)
}

/** Lamps on the walls and a spotlight for the painted tower. The photos show the light, but the places of the lamps are a guess. */
function wallLamps(ctx) {
  const spots = [[wall.v1(11.1), [58, 68, 78, 88]], [wall.v0(40), [27, 40, 52, 66, 78, 89]], [wall.u0(94.6), [16, 27, 36]], [wall.u1(19.4), [24, 33]]]
  for (const [w, places] of spots) for (const s of places) {
    ctx.bulbs.add(...w.at(s, 23.7, 0.35), BULB, 0.12)
    ctx.field.add(...w.at(s, 24.4, 1.6), LAMP, 17, 10)
  }
  for (const y of [22, 28, 33]) ctx.field.add(...F.at(51.5, y, 24.6), '#e6f0ff', 17, 10)
}

/** Strings of small lamps from the top of a pole make the shape of a Christmas tree. */
function lightTree(ctx, u, v, height, ground, far) {
  const [x, z] = spot([u, v])
  const y = ground(x, z)
  columnAt(ctx.metal, [x, y - 0.2, z], y + height, 0.05, BLACK, far ? 3 : 6)
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * 2 * Math.PI
    for (let i = 0; i < 22; i++) {
      const t = i / 21
      const r = 1.25 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62)
      ctx.bulbs.add(x + Math.cos(a) * r, y + height - t * (height - 0.5), z + Math.sin(a) * r, [1.9, 1.5, 0.9], 0.05)
    }
  }
  ctx.field.add(x, y + 2, z, LAMP, 13, 8)
  ctx.colliders.push({ x, z, r: 0.9 })
}

/** Small house of white slats and clear plastic with violet light in it. */
function greenhouse(ctx, ground, far) {
  const [u0, u1, v0, v1] = [29, 33.6, 20.6, 23.2]
  const y = ground(...spot([31, 22]))
  const [wallTop, ridge, m] = [y + 2, y + 3, (v0 + v1) / 2]
  const white = rgb('#cfcbd6')
  const violet = [0.14, 0.05, 0.42]
  for (const s of steps(u0, u1, far ? 2 : 7)) {
    const line = [[v0, y], [v0, wallTop], [m, ridge], [v1, wallTop], [v1, y]]
    for (let k = 1; k < line.length; k++) bar(ctx.paint, F.at(s, line[k - 1][1], line[k - 1][0]), F.at(s, line[k][1], line[k][0]), 0.045, white)
  }
  for (const [v, h] of [[v0, wallTop], [v1, wallTop], [m, ridge], [v0, y + 0.1], [v1, y + 0.1]]) bar(ctx.paint, F.at(u0, h, v), F.at(u1, h, v), 0.045, white)
  ctx.glow.box(F, u0 + 0.1, u1 - 0.1, y, wallTop, v0 + 0.1, v1 - 0.1, violet, { back: true })
  for (const v of [v0 + 0.05, v1 - 0.05]) ctx.glow.poly([F.at(u0 + 0.1, wallTop, v), F.at(u1 - 0.1, wallTop, v), F.at(u1 - 0.1, ridge - 0.08, m), F.at(u0 + 0.1, ridge - 0.08, m)], [0, 1, 0], violet)
  ctx.field.add(...F.at((u0 + u1) / 2, y + 1.6, v1 + 1.2), '#8a5cff', 13, 8)
  ctx.colliders.push({ ring: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(spot) })
}

/** Benches, tables and barrels stand along the black walls. */
function furniture(ctx, ground, far) {
  const crate = (u, v, w, d, h, colour) => {
    const y = ground(...spot([u, v]))
    ctx.wood.box(F, u - w / 2, u + w / 2, y - 0.1, y + h, v - d / 2, v + d / 2, colour, { back: true, topColour: SNOW })
    ctx.colliders.push({ ring: [[u - w / 2, v - d / 2], [u + w / 2, v - d / 2], [u + w / 2, v + d / 2], [u - w / 2, v + d / 2]].map(spot) })
  }
  for (const [u, v, w, d, h] of [[36.6, 21.6, 2.4, 2, 0.45], [66, 13.6, 3, 0.8, 0.75], [71.5, 13.6, 3, 0.8, 0.75], [44, 37.4, 3, 0.8, 0.75], [50, 37.4, 3, 0.8, 0.75], [90.8, 20, 0.7, 3, 0.5]]) crate(u, v, w, d, h, WOOD)
  for (const [u, v] of [[47, 36.2], [53.4, 37.8], [78, 38], [64, 37.8]]) {
    const [x, z] = spot([u, v])
    const y = ground(x, z)
    columnAt(ctx.metal, [x, y - 0.1, z], y + 1, 0.38, BLACK, far ? 6 : 14)
    ctx.snow.add(new THREE.CircleGeometry(0.38, far ? 6 : 14).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(x, y + 1, z), SNOW)
    ctx.colliders.push({ x, z, r: 0.45 })
  }
}

/** Large numbers of small lamps mark the doors to the stairs. */
function numbers(ctx) {
  for (const [w, s, text] of [[wall.v0(40), 60.6, '7'], [wall.u1(19.4), 26.6, '9'], [wall.u0(94.6), 20, '6']]) {
    lettering(ctx.glow, w, text, { s, y: 20.2, height: 1.7, weight: 0.16, d: 0.35, depth: 0.08, colour: BULB, sides: false })
    ctx.field.add(...w.at(s, 21, 1.4), LAMP, 9, 6)
  }
}

export function yard(ctx, { ground, far }) {
  garlands(ctx, far)
  wallLamps(ctx)
  lightTree(ctx, 47, 24.4, 5.4, ground, far)
  lightTree(ctx, 66.5, 36.4, 5.4, ground, far)
  greenhouse(ctx, ground, far)
  furniture(ctx, ground, far)
  numbers(ctx)
}
