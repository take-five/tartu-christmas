import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { area, edge, offset } from '../geo/polygon.js'
import { roofFaces } from '../geo/roof.js'
import { WHITE } from '../light/Bulbs.js'
import { rng } from '../random.js'
import { lifted } from '../tiles/lifted.js'
import { SNOW, faceNormal } from './building.js'
import { panelDoor } from './facade/doors.js'
import { gable, moulding, opening, wallOf, windowFrame, windowTrim } from './facade.js'

const [EAVE, GROUND, SLOPE, CAP] = [12.4, 4.4, 0.78, 6.9]
const PINK = rgb('#e6b9ab')
const BASE = rgb('#bb8f83')
const TRIM = rgb('#f6efe6')
const FRAME = rgb('#f1ece4')
const DOOR = rgb('#4a2c1c')
const COPPER = rgb('#4d6f63')

export const ids = [30236407]

/** The foot of the walls and steps goes this far below the main entrance, because the ground is not level. */
const FOOT = -0.4

/** Everything is built from the height of the square in front of the main entrance. */
export function build(ctx, { id, ring, ground }) {
  if (area(ring) <= 0) throw new Error('town hall ring must have positive area')
  // The main facade is the long wall that looks east, down the square.
  const walls = ring.map((_, i) => wallOf(ring, i))
  const main = walls.reduce((best, w, i) => (w.length > 25 && w.n[0] > walls[best].n[0] ? i : best), 0)
  const [x, , z] = walls[main].at(walls[main].length / 2, 0, 2.6)
  lifted(ctx, ground(x, z), () => hall(ctx, { id, ring }, walls, main))
}

function hall(ctx, { id, ring }, walls, main) {
  ctx.colliders.push({ ring })
  const random = rng(id)

  walls.forEach((wall, i) => {
    const front = i === main
    const bays = Math.round(wall.length / 3.25) | 1
    const step = wall.length / bays
    const middle = (bays - 1) / 2
    for (let level = 0; level < 3; level++) {
      const [y0, y1] = [[0, GROUND], [GROUND, 8.6], [8.6, EAVE]][level]
      for (let k = 0; k < bays; k++) {
        const s = (k + 0.5) * step
        const door = front && level === 0 && k === middle
        const o = level === 0
          ? { s, w: 1.35, y: 1.25, h: 2.0 }
          : { s, w: 1.35, y: y0 + (level === 1 ? 0.95 : 0.75), h: level === 1 ? 2.45 : 1.85 }
        if (door) Object.assign(o, { w: 2.0, y: 0.5, h: 2.3, arch: true, solid: DOOR, archTrim: TRIM })
        opening(ctx, wall, { s0: k * step, s1: (k + 1) * step, y0, y1 }, o, level ? PINK : BASE, random() < 0.7 ? random.range(0.5, 1) : 0.02, random)
        if (door) {
          panelDoor(ctx, wall, o, DOOR, 0.5)
          continue
        }
        windowFrame(ctx, wall, o, FRAME)
        windowTrim(ctx, wall, o, TRIM, front && level === 1 ? 'flat' : null)
        if (front && level) outline(ctx.bulbs, wall, o)
      }
    }
    for (let k = 0; k <= bays; k++) {
      const s = Math.max(0.4, Math.min(wall.length - 0.4, k * step))
      const deep = front && Math.abs(k - bays / 2) < 2 ? 0.3 : 0.16
      ctx.plaster.box(wall, s - 0.3, s + 0.3, GROUND + 0.25, EAVE - 0.7, 0, deep, TRIM)
      ctx.plaster.box(wall, s - 0.4, s + 0.4, EAVE - 0.7, EAVE - 0.4, 0, deep + 0.08, TRIM)
      if (front) ctx.bulbs.line([wall.at(s, GROUND + 0.4, deep + 0.06), wall.at(s, EAVE - 0.5, deep + 0.06)], 0.2, WHITE, 0.03)
    }
    if (front) {
      const s = wall.length / 2
      const width = 3 * step + 1.2
      gable(ctx, wall, s, width, EAVE + 0.4, 2.9, 0.75, PINK, TRIM)
      // Its back shows above the roof from a high place.
      ctx.plaster.poly([wall.at(s - width / 2, EAVE + 0.4), wall.at(s + width / 2, EAVE + 0.4), wall.at(s, EAVE + 3.3)], [-wall.n[0], 0, -wall.n[1]], PINK)
      const [y, d] = [EAVE + 0.8, 0.85]
      ctx.bulbs.line([wall.at(s - width / 2, y, d), wall.at(s, y + 2.9, d), wall.at(s + width / 2, y, d), wall.at(s - width / 2, y, d)], 0.2, WHITE, 0.035)
      coatOfArms(ctx, wall, s, EAVE + 1.6)
      steps(ctx, wall, s)
      for (let k = 0; k < 6; k++) {
        const [x, , z] = wall.at(((k + 0.5) / 6) * wall.length, 0, 1.5)
        ctx.field.add(x, GROUND + 0.6, z, '#ffd2b0', 11, 15)
      }
    }
  })

  moulding(ctx.plaster, ring, [[0.14, FOOT], [0.14, 0.8], [0, 0.9]], rgb('#6f6a66'))
  moulding(ctx.plaster, ring, [[0, GROUND - 0.2], [0.2, GROUND - 0.08], [0.2, GROUND + 0.14], [0, GROUND + 0.16]], TRIM)
  moulding(ctx.snow, ring, [[0.2, GROUND + 0.14], [0, GROUND + 0.22]], SNOW)
  moulding(ctx.plaster, ring, [[0, EAVE - 0.4], [0.18, EAVE - 0.3], [0.2, EAVE - 0.05], [0.5, EAVE + 0.1], [0.72, EAVE + 0.2], [0.72, EAVE + 0.42]], TRIM)

  const eaves = offset(ring, 0.7)
  for (const face of roofFaces(eaves, [0, 1, 2, 3], SLOPE, CAP)) {
    const points = face.points.map(([x, y, z]) => [x, y + EAVE + 0.4, z])
    ctx.roof.poly(points, faceNormal(points), rgb('#96402c'))
  }
  const rim = offset(ring, 0.78).map(([x, z]) => [x, EAVE + 0.45, z])
  ctx.bulbs.line([...rim, rim[0]], 0.2, WHITE, 0.035)
  roofOutline(ctx.bulbs, ring, main)
  tower(ctx, ring, walls[main])
}

const outline = (bulbs, wall, o) => {
  const [l, r, b, t, d] = [o.s - o.w / 2 - 0.1, o.s + o.w / 2 + 0.1, o.y, o.y + o.h + 0.1, 0.09]
  bulbs.line([wall.at(l, b, d), wall.at(l, t, d), wall.at(r, t, d), wall.at(r, b, d)], 0.24, WHITE.map((c) => c * 0.55), 0.024)
}

/** The two visible hips and the ridge. */
function roofOutline(bulbs, ring, main) {
  const { a, b, dir, normal } = edge(offset(ring, 0.72), main)
  const run = CAP / SLOPE
  const corner = (p, along) => [p[0] + (dir[0] * along - normal[0]) * run, EAVE + 0.55 + CAP, p[1] + (dir[1] * along - normal[1]) * run]
  bulbs.line([[a[0], EAVE + 0.55, a[1]], corner(a, 1), corner(b, -1), [b[0], EAVE + 0.55, b[1]]], 0.24, WHITE, 0.035)
}

function coatOfArms(ctx, wall, s, y) {
  const disc = new THREE.CylinderGeometry(0.75, 0.75, 0.16, 24).rotateX(Math.PI / 2)
  const [x, h, z] = wall.at(s, y, 0.55)
  const m = new THREE.Matrix4().makeRotationY(Math.atan2(wall.n[0], wall.n[1])).setPosition(x, h, z)
  ctx.plaster.add(disc, m, TRIM)
  ctx.plaster.add(new THREE.CylinderGeometry(0.6, 0.6, 0.2, 24).rotateX(Math.PI / 2), m, rgb('#8a2f2a'))
  for (const dx of [-0.25, 0.25]) {
    const [tx, , tz] = wall.at(s + dx, 0, 0.68)
    ctx.plaster.add(new THREE.CylinderGeometry(0.12, 0.14, 0.6, 8), new THREE.Matrix4().makeTranslation(tx, y - 0.05, tz), TRIM)
  }
}

function steps(ctx, wall, s) {
  for (let k = 0; k < 4; k++) {
    const reach = 2.6 - k * 0.4
    ctx.plaster.box(wall, s - 2.6 + k * 0.25, s + 2.6 - k * 0.25, k ? k * 0.13 : FOOT, (k + 1) * 0.13, 0, reach, rgb('#8d8983'), { topColour: rgb('#b9bfc9') })
  }
  for (const side of [-1.7, 1.7]) {
    const [x, y, z] = wall.at(s + side, 3.1, 0.45)
    ctx.metal.box(wall, s + side - 0.03, s + side + 0.03, 3.3, 3.36, 0, 0.45, rgb('#1c1e20'))
    ctx.glow.add(new THREE.CylinderGeometry(0.16, 0.1, 0.36, 6), new THREE.Matrix4().makeTranslation(x, y, z), [6, 3.4, 1.4])
    ctx.field.add(x + wall.n[0] * 0.4, y, z + wall.n[1] * 0.4, '#ffb060', 7, 10)
  }
}

function tower(ctx, ring, wall) {
  const [cx, cz] = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / 4)
  const turn = Math.atan2(wall.n[0], wall.n[1])
  const at = (y) => new THREE.Matrix4().makeRotationY(turn).setPosition(cx, y, cz)
  const base = EAVE + CAP - 1.6
  ctx.plaster.add(new THREE.BoxGeometry(4.2, 5.6, 4.2), at(base + 2.8), PINK)
  ctx.plaster.add(new THREE.BoxGeometry(4.9, 0.4, 4.9), at(base + 5.7), TRIM)
  ctx.snow.add(new THREE.BoxGeometry(4.8, 0.14, 4.8), at(base + 5.95), SNOW)
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const corner = new THREE.Vector3(x * 1.95, 0, z * 1.95).applyMatrix4(at(base + 2.8))
    ctx.plaster.add(new THREE.BoxGeometry(0.55, 5.6, 0.55), at(0).setPosition(corner), TRIM)
    const p = new THREE.Vector3(x * 2.3, 0, z * 2.3).applyMatrix4(at(0))
    ctx.bulbs.line([[p.x, base + 1.4, p.z], [p.x, base + 5.7, p.z]], 0.18, WHITE, 0.035)
  }
  // Octagonal lantern with open arches, then the copper dome and the spire.
  const belfry = base + 6
  ctx.plaster.add(new THREE.CylinderGeometry(1.5, 1.6, 3.2, 8, 1).rotateY(Math.PI / 8), at(belfry + 1.6), TRIM)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + turn
    const [nx, nz] = [Math.sin(a), Math.cos(a)]
    const q = (s, y) => [cx + nx * 1.47 + nz * s, belfry + y, cz + nz * 1.47 - nx * s]
    ctx.window.poly([q(-0.34, 0.5), q(0.34, 0.5), q(0.34, 2.5), q(-0.34, 2.5)], [nx, 0, nz], [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [0.7, 2, 0.4, 1.3])
  }
  const lathe = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 16)
  const dome = [[1.95, 0], [2.0, 0.2], [1.85, 0.7], [1.35, 1.3], [0.7, 1.7], [0.5, 2.0], [0.62, 2.4], [0.6, 2.7], [0.28, 3.2], [0.1, 4.2], [0.04, 5.6], [0, 5.6]]
  ctx.metal.add(lathe(dome), at(belfry + 3.2), COPPER)
  ctx.metal.add(new THREE.SphereGeometry(0.17, 12, 8), at(belfry + 8.3), rgb('#d9a441'))
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4 + turn
    ctx.bulbs.line(dome.map(([r, y]) => [cx + Math.sin(a) * (r + 0.06), belfry + 3.2 + y, cz + Math.cos(a) * (r + 0.06)]), 0.18, WHITE, 0.035)
  }
  for (let k = 0; k < 4; k++) clock(ctx, cx, base + 3.7, cz, turn + (k * Math.PI) / 2)
  const [fx, fz] = [cx + wall.n[0] * 4, cz + wall.n[1] * 4]
  ctx.field.add(fx, base + 2, fz, '#ffc99a', 14, 11)
}

function clock(ctx, cx, y, cz, a) {
  const [nx, nz] = [Math.sin(a), Math.cos(a)]
  const m = new THREE.Matrix4().makeRotationY(a).setPosition(cx + nx * 2.13, y, cz + nz * 2.13)
  ctx.glow.add(new THREE.CircleGeometry(1.0, 32), m.clone().setPosition(cx + nx * 2.16, y, cz + nz * 2.16), [1.9, 1.15, 0.5])
  ctx.metal.add(new THREE.TorusGeometry(1.05, 0.09, 8, 32), m, rgb('#d9a441'))
  // Ten to five: dusk in December.
  for (const [angle, length, width] of [[-Math.PI / 3, 0.8, 0.07], [Math.PI * 0.805, 0.55, 0.1]]) {
    const hand = new THREE.BoxGeometry(width, length, 0.03).translate(0, length / 2, 0).rotateZ(-angle).translate(0, 0, 0.08)
    ctx.paint.add(hand, m, rgb('#17120e'))
  }
  for (let h = 0; h < 12; h++) {
    const tick = new THREE.BoxGeometry(0.05, 0.16, 0.02).translate(0, 0.84, 0.06).rotateZ((h / 12) * Math.PI * 2)
    ctx.paint.add(tick, m, rgb('#17120e'))
  }
}
