import * as THREE from 'three'
import { SNOW } from '../../city/building.js'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { columnAt } from '../parts/building.js'
import { lettering } from '../parts/lettering.js'
import { bar } from '../parts/span.js'
import { FRONT, BULB, LAMP, RED, STEEL, WHITE } from './plan.js'

const ROCKET = [657.5, 370.5]
const BARREL = [671.5, 361]
const DUCK = [733.3, 402.6]
const BLUE = rgb('#2f6fae')
const YELLOW = rgb('#e6b413')
const PLANK = rgb('#8b6f52')
const BAND = rgb('#7d8286')

const cylinder = (builder, [x, z], y0, y1, r0, r1, colour, sides) => builder.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, sides, 1, true), new THREE.Matrix4().makeTranslation(x, (y0 + y1) / 2, z), colour)
const ball = (builder, [x, y, z], [a, b, c], colour, parts) => builder.add(new THREE.SphereGeometry(1, parts, Math.ceil(parts * 0.6)), new THREE.Matrix4().makeScale(a, b, c).setPosition(x, y, z), colour)

/** Model of an Ariane 5, about 18 m high. The bands are from photos, and the size comes from a photo and its shadow. */
function rocket(ctx, ground, far) {
  const sides = far ? 8 : 24
  const y = ground(...ROCKET) - 0.1
  const part = (y0, y1, colour, r0 = 1.1, r1 = r0) => cylinder(ctx.paint, ROCKET, y + y0, y + y1, r0, r1, colour, sides)
  part(0, 1, STEEL, 0.7, 1.1)
  for (const [y0, y1, colour] of [[1, 6.4, WHITE], [6.4, 6.6, RED], [6.6, 7.6, BAND], [7.6, 7.8, RED], [7.8, 8.8, WHITE], [8.8, 9, RED], [9, 10.9, WHITE], [10.9, 11.05, RED], [11.05, 12, BAND], [12, 12.25, RED], [12.25, 12.5, WHITE], [12.5, 12.65, RED], [12.65, 15.2, WHITE]]) part(y0, y1, colour)
  const nose = [[15.2, 1.1], [16.2, 1], [17, 0.78], [17.6, 0.48], [18, 0.05]]
  nose.slice(1).forEach(([top, r], i) => part(nose[i][0], top, rgb('#bfbdb6'), nose[i][1], r))
  for (const side of [-1, 1]) {
    const at = [ROCKET[0] + FRONT.r[0] * 1.6 * side, ROCKET[1] + FRONT.r[1] * 1.6 * side]
    cylinder(ctx.paint, at, y, y + 4.4, 0.6, 0.6, WHITE, sides)
    cylinder(ctx.paint, at, y + 4.4, y + 6, 0.6, 0.05, WHITE, sides)
    ctx.colliders.push({ x: at[0], z: at[1], r: 0.75 })
  }
  ctx.colliders.push({ x: ROCKET[0], z: ROCKET[1], r: 1.2 })
  if (!far) for (const turn of [-1, 1]) {
    const n = FRONT.n.map((v) => v * turn)
    lettering(ctx.paint, wallFrame(ROCKET, FRONT.r, n), 'AHHAA', { s: 0, y: y + 13.2, height: 0.42, width: 1.5, weight: 0.2, d: 1.02, depth: 0.12, colour: RED, sides: false })
  }
  // Two lamps in the ground light the rocket. They are a guess.
  for (const side of [-1, 1]) {
    const [x, z] = [ROCKET[0] + FRONT.n[0] * 2.6 + FRONT.r[0] * side * 1.8, ROCKET[1] + FRONT.n[1] * 2.6 + FRONT.r[1] * side * 1.8]
    for (const h of [1.5, 7, 12.5]) ctx.field.add(x, y + h, z, '#fff1d8', h > 2 ? 9 : 6, 8)
  }
}

/** Wooden tub with a giant tap that seems to float. The water is off in winter. */
function tap(ctx, ground, far) {
  const [x, z] = BARREL
  const y = ground(x, z) - 0.05
  const sides = far ? 8 : 20
  cylinder(ctx.wood, BARREL, y, y + 1.25, 1.35, 1.45, PLANK, sides)
  if (!far) for (const h of [0.25, 0.95]) cylinder(ctx.metal, BARREL, y + h, y + h + 0.08, 1.42, 1.43, STEEL, sides)
  ctx.snow.add(new THREE.CircleGeometry(1.44, sides).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(x, y + 1.24, z), SNOW)
  columnAt(ctx.pane, [x, y + 1.2, z], y + 3.2, 0.14, [0.3, 0.42, 0.5], 8)
  const [dx, dz] = FRONT.r
  const pipe = (a, b, r) => bar(ctx.paint, [x + dx * a[0], y + a[1], z + dz * a[0]], [x + dx * b[0], y + b[1], z + dz * b[0]], r, BLUE)
  pipe([0, 3.1], [0, 3.9], 0.24)
  pipe([0.1, 3.9], [-1.7, 3.9], 0.24)
  pipe([-0.8, 3.9], [-0.8, 4.6], 0.15)
  bar(ctx.paint, [x + dx * -1.4, y + 4.65, z + dz * -1.4], [x + dx * -0.2, y + 4.65, z + dz * -0.2], 0.1, RED)
  ctx.colliders.push({ x, z, r: 1.55 })
}

/** The yellow rubber duck has moved around the centre. The aerial photo shows it in the yard on this side. */
function duck(ctx, ground, far) {
  const [x, z] = DUCK
  const y = ground(x, z)
  const parts = far ? 6 : 18
  ball(ctx.paint, [x, y + 0.85, z], [1.5, 0.95, 1.15], YELLOW, parts)
  ball(ctx.paint, [x + 0.85, y + 2.1, z], [0.75, 0.75, 0.72], YELLOW, parts)
  ball(ctx.paint, [x + 1.6, y + 2, z], [0.4, 0.13, 0.32], rgb('#d2591c'), Math.ceil(parts / 2))
  if (!far) for (const side of [-1, 1]) ball(ctx.paint, [x + 1.4, y + 2.32, z + side * 0.4], [0.12, 0.16, 0.1], [0.01, 0.01, 0.01], 8)
  ctx.colliders.push({ x, z, r: 1.5 })
}

function flags(ctx, ground, far) {
  const colours = [RED, WHITE, rgb('#2a5b9c'), RED]
  colours.forEach((colour, k) => {
    const [x, z] = [650.3 + k * 2.5, 390.4 + k * 2.84]
    const y = ground(x, z)
    columnAt(ctx.metal, [x, y - 0.2, z], y + 11, 0.06, WHITE, far ? 3 : 6)
    // There is little wind, so the cloth hangs.
    for (const sign of [-1, 1]) ctx.fabric.poly([[x, y + 10.8, z], [x + 0.75, y + 10.3, z + 0.2], [x + 0.45, y + 8.2, z + 0.1], [x, y + 8.6, z]], [0.2 * sign, 0, sign], colour)
    ctx.colliders.push({ x, z, r: 0.12 })
  })
}

/** Lamp columns on the square. The number and the light are a guess. */
function lamps(ctx, ground) {
  for (const [x, z] of [[664, 361], [673.8, 372.6], [648, 379]]) {
    const y = ground(x, z)
    columnAt(ctx.metal, [x, y - 0.2, z], y + 3.4, 0.12, WHITE, 8)
    columnAt(ctx.glow, [x, y + 3.4, z], y + 4, 0.12, [2.4, 2, 1.4], 8)
    ctx.bulbs.add(x, y + 3.7, z, BULB, 0.22)
    ctx.field.add(x, y + 3.6, z, LAMP, 14, 13)
    ctx.colliders.push({ x, z, r: 0.2 })
  }
}

export function things(ctx, { ground, far }) {
  rocket(ctx, ground, far)
  tap(ctx, ground, far)
  duck(ctx, ground, far)
  flags(ctx, ground, far)
  lamps(ctx, ground)
}
