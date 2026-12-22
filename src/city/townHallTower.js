import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { WHITE } from '../light/Bulbs.js'
import { SNOW } from './building.js'

/** Sheet metal that has become almost black. */
const SHEET = rgb('#2a2d2e')
const EDGE = rgb('#3a3432')
const STONE = rgb('#eeeae2')
const GOLD = rgb('#d9a441')
const INK = rgb('#17120e')

const HALF = 1.8
const CLOCK = 1.15
/** The open belfry, in metres above the ridge. */
const [SILL, ARCH, TOP] = [2.8, 5.8, 6.7]
/** Radius and height above the ridge, from the cornice of the belfry to the foot of the spire. */
const DOME = [[1.6, TOP], [2.1, 6.9], [2.1, 7.1], [1.7, 7.4], [1.1, 7.95], [0.85, 8.4], [1.1, 8.85], [1, 9.25], [0.5, 9.8], [0.25, 10.4], [0.1, 10.9], [0.05, 11.6]]

/** The clock tower on the ridge. `frame` is a wall frame whose origin is the middle of the tower. */
export function tower(ctx, frame, ridge) {
  const turn = Math.atan2(frame.n[0], frame.n[1])
  const [cx, , cz] = frame.at(0, 0, 0)
  const at = (y) => new THREE.Matrix4().makeRotationY(turn).setPosition(cx, ridge + y, cz)
  const box = (builder, s0, s1, y0, y1, d0, d1, colour) => builder.box(frame, s0, s1, ridge + y0, ridge + y1, d0, d1, colour, { back: true })

  box(ctx.paint, -HALF, HALF, -1.6, SILL - 0.2, -HALF, HALF, SHEET)
  box(ctx.paint, -HALF - 0.15, HALF + 0.15, SILL - 0.2, SILL, -HALF - 0.15, HALF + 0.15, EDGE)
  for (const s of [-1.3, 1.3]) for (const d of [-1.3, 1.3]) box(ctx.paint, s - 0.4, s + 0.4, SILL, ARCH, d - 0.4, d + 0.4, SHEET)
  box(ctx.paint, -1.7, 1.7, ARCH, TOP, -1.7, 1.7, SHEET)
  // The bell in the light of the belfry.
  ctx.glow.add(new THREE.CylinderGeometry(0.25, 0.55, 0.9, 8, 1, true), at(4.8), [1.3, 0.75, 0.3])
  ctx.metal.add(new THREE.LatheGeometry(DOME.map(([r, y]) => new THREE.Vector2(r, y)), 8, Math.PI / 8), at(0), SHEET)
  ctx.metal.add(new THREE.SphereGeometry(0.27, 10, 6), at(11.8), GOLD)
  box(ctx.metal, -0.03, 0.03, 12, 14.4, -0.03, 0.03, SHEET)
  box(ctx.metal, 0, 0.6, 13.4, 13.8, -0.02, 0.02, SHEET)

  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2
    const [c, s] = [Math.round(Math.cos(a)), Math.round(Math.sin(a))]
    const side = {
      r: frame.r.map((v, i) => v * c - frame.n[i] * s),
      n: frame.n.map((v, i) => v * c + frame.r[i] * s),
      at: (along, y, out = 0) => frame.at(along * c + out * s, ridge + y, out * c - along * s),
    }
    ctx.paint.box(side, -0.9, 0.9, SILL + 1.05, SILL + 1.17, 1.2, 1.5, STONE)
    for (const x of [-0.6, 0, 0.6]) ctx.paint.box(side, x - 0.1, x + 0.1, SILL, SILL + 1.05, 1.25, 1.45, STONE)
    clock(ctx, side)
    ctx.bulbs.line([side.at(HALF + 0.06, 0.2, HALF + 0.06), side.at(HALF + 0.06, SILL, HALF + 0.06)], 0.18, WHITE, 0.035)
    ctx.bulbs.line([side.at(1.76, SILL, 1.76), side.at(1.76, TOP, 1.76)], 0.18, WHITE, 0.035)
    ctx.bulbs.line(DOME.slice(1).map(([r, y]) => side.at((r + 0.06) * Math.SQRT1_2, y, (r + 0.06) * Math.SQRT1_2)), 0.18, WHITE, 0.035)
  }
  const [fx, , fz] = frame.at(0, 0, 4)
  ctx.field.add(fx, ridge + CLOCK, fz, '#ffc99a', 14, 11)
}

function clock(ctx, side) {
  const [x, y, z] = side.at(0, CLOCK, HALF + 0.03)
  const m = new THREE.Matrix4().makeRotationY(Math.atan2(side.n[0], side.n[1])).setPosition(x, y, z)
  ctx.glow.add(new THREE.CircleGeometry(0.9, 24), m, [1.9, 1.15, 0.5])
  ctx.metal.add(new THREE.TorusGeometry(0.93, 0.07, 6, 24), m, GOLD)
  // Ten to five: dusk in December.
  for (const [angle, length, width] of [[-Math.PI / 3, 0.72, 0.06], [Math.PI * 0.805, 0.5, 0.09]]) {
    ctx.paint.add(new THREE.BoxGeometry(width, length, 0.03).translate(0, length / 2, 0).rotateZ(-angle).translate(0, 0, 0.06), m, INK)
  }
  for (let h = 0; h < 12; h++) ctx.paint.add(new THREE.BoxGeometry(0.05, 0.15, 0.02).translate(0, 0.75, 0.05).rotateZ((h / 12) * Math.PI * 2), m, INK)
}

/** A white chimney with a wide cap. */
export function chimney(ctx, frame, s, ridge) {
  const block = (half, y0, y1) => ctx.plaster.box(frame, s - half, s + half, ridge + y0, ridge + y1, -half, half, STONE, { back: true })
  block(1.02, -1.4, 2.5)
  block(1.2, 2.5, 3)
  ctx.snow.box(frame, s - 1.18, s + 1.18, ridge + 3, ridge + 3.08, -1.18, 1.18, SNOW)
}
