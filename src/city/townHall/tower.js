import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { SNOW } from '../building.js'
import { curve, plate, strip } from './relief.js'
import { GOLDEN } from './lights.js'

/** Sheet metal that has become almost black. */
const SHEET = rgb('#2a2d2e')
/** The painted cornice of the belfry. */
const EDGE = rgb('#5b2a21')
const STONE = rgb('#f6f4ef')
const GOLD = rgb('#d9a441')
const DIAL = [1.15, 0.98, 0.68]
const INK = rgb('#17120e')

const HALF = 1.8
const CLOCK = 1.15
/** The open belfry, in metres above the ridge. */
const [SILL, ARCH, TOP] = [2.8, 5.8, 6.7]
/** The middle of the bell above the ridge, and its colour in the lamps of the belfry. */
export const belfryHeight = 4.8
export const BELL = [1.3, 0.75, 0.3]
/** Radius and height above the ridge, from the cornice of the belfry to the foot of the spire. */
const DOME = [[1.6, TOP], [2.1, 6.9], [2.1, 7.1], [1.7, 7.4], [1.1, 7.95], [0.85, 8.4], [1.1, 8.85], [1, 9.25], [0.5, 9.8], [0.55, 10], [0.5, 10.4], [0.22, 10.7], [0.1, 11.3], [0.04, 12.2]]
const URN = new THREE.LatheGeometry([[0.12, 0], [0.06, 0.12], [0.2, 0.35], [0.16, 0.55], [0.04, 0.68], [0, 0.74]].map(([r, y]) => new THREE.Vector2(r, y)), 6)

/** The lower part of the tower, a square whose corners are cut off. */
function body(paint, frame, y0, y1) {
  const cut = HALF - 0.5
  const ring = [[-cut, HALF], [cut, HALF], [HALF, cut], [HALF, -cut], [cut, -HALF], [-cut, -HALF], [-HALF, -cut], [-HALF, cut]]
  ring.forEach(([s0, d0], k) => {
    const [s1, d1] = ring[(k + 1) % ring.length]
    const [s, d] = [s0 + s1, d0 + d1].map((v, _, m) => v / Math.hypot(...m))
    paint.poly([frame.at(s0, y0, d0), frame.at(s1, y0, d1), frame.at(s1, y1, d1), frame.at(s0, y1, d0)], [frame.r[0] * s + frame.n[0] * d, 0, frame.r[1] * s + frame.n[1] * d], SHEET)
  })
}

/** The clock tower on the ridge. `frame` is a wall frame whose origin is the middle of the tower. */
export function tower(ctx, frame, ridge, detail) {
  const turn = Math.atan2(frame.n[0], frame.n[1])
  const [cx, , cz] = frame.at(0, 0, 0)
  const at = (y) => new THREE.Matrix4().makeRotationY(turn).setPosition(cx, ridge + y, cz)
  const box = (builder, s0, s1, y0, y1, d0, d1, colour) => builder.box(frame, s0, s1, ridge + y0, ridge + y1, d0, d1, colour, { back: true })

  body(ctx.paint, frame, ridge - 1.6, ridge + SILL - 0.2)
  box(ctx.paint, -HALF - 0.15, HALF + 0.15, SILL - 0.2, SILL, -HALF - 0.15, HALF + 0.15, EDGE)
  for (const s of [-1.3, 1.3]) for (const d of [-1.3, 1.3]) box(ctx.paint, s - 0.4, s + 0.4, SILL, ARCH, d - 0.4, d + 0.4, SHEET)
  box(ctx.paint, -1.7, 1.7, ARCH, TOP, -1.7, 1.7, SHEET)
  // The bell in the light of the belfry.
  ctx.glow.add(new THREE.CylinderGeometry(0.25, 0.55, 0.9, 8, 1, true), at(belfryHeight), BELL)
  ctx.metal.add(new THREE.LatheGeometry(DOME.map(([r, y]) => new THREE.Vector2(r, y)), 8, Math.PI / 8), at(0), SHEET)
  ctx.metal.add(new THREE.SphereGeometry(0.27, 10, 6), at(12.6), GOLD)
  box(ctx.metal, -0.03, 0.03, 12, 15.4, -0.03, 0.03, SHEET)
  box(ctx.metal, 0, 0.65, 14.3, 14.7, -0.02, 0.02, SHEET)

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
    // The round head of the opening, and the cornice that bends over it.
    if (detail) {
      plate(ctx.paint, side, [[-0.92, ARCH], ...curve([0, ARCH - 0.75], [0.88, 0.7], Math.PI, 0, 8), [0.92, ARCH]], 1.3, 1.66, SHEET)
      strip(ctx.paint, side, curve([0, TOP - 0.2], [1.5, 0.62], Math.PI * 0.86, Math.PI * 0.14, 8), 0.24, 1.97, EDGE)
      const [ux, uy, uz] = side.at(1.78, TOP + 0.4, 1.78)
      ctx.metal.add(URN, new THREE.Matrix4().makeTranslation(ux, uy, uz), SHEET)
    }
    ctx.bulbs.line([side.at(HALF - 0.2, 0.2, HALF - 0.2), side.at(HALF - 0.2, SILL, HALF - 0.2)], 0.18, GOLDEN, 0.035)
    ctx.bulbs.line([side.at(1.76, SILL, 1.76), side.at(1.76, TOP, 1.76)], 0.18, GOLDEN, 0.035)
    ctx.bulbs.line(DOME.slice(1).map(([r, y]) => side.at((r + 0.06) * Math.SQRT1_2, y, (r + 0.06) * Math.SQRT1_2)), 0.18, GOLDEN, 0.035)
  }
  const [fx, , fz] = frame.at(0, 0, 4)
  ctx.field.add(fx, ridge + CLOCK, fz, '#ffc99a', 14, 11)
}

function clock(ctx, side) {
  const [x, y, z] = side.at(0, CLOCK, HALF + 0.03)
  const m = new THREE.Matrix4().makeRotationY(Math.atan2(side.n[0], side.n[1])).setPosition(x, y, z)
  ctx.glow.add(new THREE.CircleGeometry(0.9, 24), m, DIAL)
  ctx.metal.add(new THREE.TorusGeometry(0.93, 0.07, 6, 24), m, SHEET)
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
