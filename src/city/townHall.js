import * as THREE from 'three'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { area, offset } from '../geo/polygon.js'
import { WHITE } from '../light/Bulbs.js'
import { rng } from '../random.js'
import { lifted } from '../tiles/lifted.js'
import { SNOW, faceNormal } from './building.js'
import { panelDoor } from './facade/doors.js'
import { gable, moulding, opening, wallOf, windowFrame, windowTrim } from './facade.js'
import { courses } from './fronts/ornaments.js'
import { chimney, tower } from './townHallTower.js'

// Heights and colours come from photos of 2015 to 2022 on Wikimedia Commons and from the roof survey.
const [EAVE, GROUND, SECOND] = [14.4, 5, 9.3]
/** The roof is flatter near the eaves: [metres in from its edge, height above EAVE]. The last one is the ridge. */
const ROOF = [[0, 0.4], [4.2, 3.8], [10.38, 9.6]]
const RIDGE = EAVE + ROOF.at(-1)[1]
const OVERHANG = 0.7
/** The middles of the windows on the long walls. */
const COLUMNS = [3.2, 6.5, 9.6, 13.7, 18.2, 22.4, 26.7, 29.9, 32.9]
/** The gable over the three middle windows. */
const GABLE = { w: 14.7, rise: 3.4 }
const PINK = rgb('#e6b9ab')
const BASE = rgb('#b03a2c')
const JOINT = rgb('#ecdccf')
const TRIM = rgb('#f6efe6')
const FRAME = rgb('#7a2e25')
const DOOR = rgb('#2c473e')
const TILES = rgb('#96402c')

export const ids = [30236407]

/** Half the width of the white wall around the main door. */
const PORTAL = 1.75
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
    const xs = wall.length > 25 ? COLUMNS.map((x) => (x / 36.3) * wall.length) : [0.5, 1.5, 2.5, 3.5].map((k) => (k * wall.length) / 4)
    const edges = [0, ...xs.slice(1).map((x, k) => (x + xs[k]) / 2), wall.length]
    const middle = (xs.length - 1) / 2
    const gaps = []
    for (const [level, [y0, y1, y, h]] of [[0, GROUND, 1.6, 2.3], [GROUND, SECOND, 6.6, 1.6], [SECOND, EAVE, 10.2, 2.2]].entries()) {
      for (const [k, s] of xs.entries()) {
        const door = front && level === 0 && k === middle
        const o = { s, w: 1.35, y, h }
        if (door) Object.assign(o, { w: 2.0, y: 0.5, h: 2.7, arch: true, solid: DOOR, archTrim: TRIM })
        if (!level) gaps.push(door ? [s - PORTAL, s + PORTAL, 0, GROUND] : [s - o.w / 2 - 0.2, s + o.w / 2 + 0.2, o.y, o.y + o.h + 0.2])
        opening(ctx, wall, { s0: edges[k], s1: edges[k + 1], y0, y1 }, o, level ? PINK : BASE, random() < 0.7 ? random.range(0.5, 1) : 0.02, random)
        if (door) {
          panelDoor(ctx, wall, o, DOOR, 0.5)
          portal(ctx, wall, o)
          continue
        }
        windowFrame(ctx, wall, o, FRAME)
        windowTrim(ctx, wall, o, TRIM)
        if (front && level === 1 && Math.abs(k - middle) < 2) curvedHood(ctx, wall, s, y + h + 0.3)
        if (front && level) outline(ctx.bulbs, wall, o)
      }
    }
    courses(ctx, wall, { from: 1.3, to: GROUND - 0.3, step: 0.58 }, JOINT, (y0, y1) => gaps.filter(([, , low, high]) => high > y0 && low < y1))
    for (const [k, x] of edges.entries()) {
      const end = k === 0 || k === xs.length
      const wide = end || (xs.length > 4 && (k === 3 || k === 6))
      const half = wide ? 0.55 : 0.4
      const s = Math.max(half, Math.min(wall.length - half, x))
      const deep = wide ? 0.26 : 0.14
      ctx.plaster.box(wall, s - half, s + half, GROUND + 0.25, EAVE - 0.4, 0, deep, TRIM)
      if (wide) ctx.plaster.box(wall, s - half - 0.1, s + half + 0.1, EAVE - 1.5, EAVE - 0.4, 0, deep + 0.12, TRIM)
      if (front) ctx.bulbs.line([wall.at(s, GROUND + 0.4, deep + 0.06), wall.at(s, EAVE - (wide ? 1.6 : 0.5), deep + 0.06)], 0.2, WHITE, 0.03)
    }
    if (front) {
      const s = wall.length / 2
      const { w: width, rise } = GABLE
      gable(ctx, wall, s, width, EAVE + 0.4, rise, 0.75, PINK, TRIM)
      // The small roof behind the gable ends where the main roof is as high as its ridge.
      const back = OVERHANG - ROOF[1][0] * (rise / (ROOF[1][1] - ROOF[0][1]))
      const [tip, end] = [wall.at(s, EAVE + 0.4 + rise, 0.4), wall.at(s, EAVE + 0.4 + rise, back)]
      for (const side of [-1, 1]) upward(ctx.roof, [wall.at(s + (side * width) / 2, EAVE + 0.4, 0.4), tip, end], TILES)
      const [y, d] = [EAVE + 0.8, 0.85]
      ctx.bulbs.line([wall.at(s - width / 2, y, d), wall.at(s, y + rise, d), wall.at(s + width / 2, y, d), wall.at(s - width / 2, y, d)], 0.2, WHITE, 0.035)
      shell(ctx, wall, s, EAVE + 1.75)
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

  hippedRoof(ctx.roof, ring)
  const rim = offset(ring, 0.78).map(([x, z]) => [x, EAVE + 0.45, z])
  ctx.bulbs.line([...rim, rim[0]], 0.2, WHITE, 0.035)
  roofOutline(ctx.bulbs, ring, main)
  const { r, n } = walls[main]
  const frame = wallFrame([0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length), r, n)
  tower(ctx, frame, RIDGE)
  for (const s of [-7.5, 7.5]) chimney(ctx, frame, s, RIDGE)
}

/** A flat face of the roof that looks up. */
function upward(roof, points, colour) {
  const n = faceNormal(points)
  roof.poly(points, n[1] < 0 ? n.map((v) => -v) : n, colour)
}

/** The corners of the roof at one of the levels in ROOF, `lift` metres above its surface. */
const roofLevel = (ring, [inward, y], lift = 0) => offset(ring, OVERHANG - inward).map(([x, z]) => [x, EAVE + y + lift, z])

function hippedRoof(roof, ring) {
  const levels = ROOF.map((level) => roofLevel(ring, level))
  levels.slice(1).forEach((high, k) => high.forEach((p, i) => {
    const j = (i + 1) % high.length
    upward(roof, [levels[k][i], levels[k][j], high[j], p], TILES)
  }))
  upward(roof, levels.at(-1), TILES)
}

/** A flat arch of stone over a window. */
function curvedHood(ctx, wall, s, y) {
  const [half, rise, thick, d, count] = [1.05, 0.42, 0.16, 0.28, 6]
  const at = (k, more, out) => wall.at(s + (k / count - 0.5) * 2 * half, y + rise * (1 - (k / (count / 2) - 1) ** 2) + more, out)
  const out = [wall.n[0], 0, wall.n[1]]
  ctx.plaster.box(wall, s - half, s + half, y - 0.12, y, 0, d, TRIM)
  for (let k = 0; k < count; k++) {
    ctx.plaster.poly([at(k, 0, d), at(k + 1, 0, d), at(k + 1, thick, d), at(k, thick, d)], out, TRIM)
    ctx.plaster.poly([wall.at(s + (k / count - 0.5) * 2 * half, y, 0.06), wall.at(s + ((k + 1) / count - 0.5) * 2 * half, y, 0.06), at(k + 1, 0, 0.06), at(k, 0, 0.06)], out, TRIM)
    upward(ctx.snow, [at(k, thick, 0), at(k, thick, d), at(k + 1, thick, d), at(k + 1, thick, 0)], SNOW)
  }
}

const outline = (bulbs, wall, o) => {
  const [l, r, b, t, d] = [o.s - o.w / 2 - 0.1, o.s + o.w / 2 + 0.1, o.y, o.y + o.h + 0.1, 0.09]
  bulbs.line([wall.at(l, b, d), wall.at(l, t, d), wall.at(r, t, d), wall.at(r, b, d)], 0.24, WHITE.map((c) => c * 0.55), 0.024)
}

/** The two visible hips and the ridge. */
function roofOutline(bulbs, ring, main) {
  const levels = ROOF.map((level) => roofLevel(ring, level, 0.12))
  const next = (main + 1) % ring.length
  bulbs.line([...levels.map((points) => points[main]), ...levels.toReversed().map((points) => points[next])], 0.24, WHITE, 0.035)
}

/** An upright oval of `w` by `h` metres, `thick` metres deep. Its front is `d` metres before the wall. */
function oval(ctx, wall, s, y, w, h, d, thick, colour) {
  const [x, , z] = wall.at(s, y, d - thick / 2)
  const m = new THREE.Matrix4().makeRotationY(Math.atan2(wall.n[0], wall.n[1])).setPosition(x, y, z)
  ctx.plaster.add(new THREE.CylinderGeometry(0.5, 0.5, thick, 24).rotateX(Math.PI / 2).scale(w, h, 1), m, colour)
}

/** The white shell in the gable, with a crown above it and an oval window in it. */
function shell(ctx, wall, s, y) {
  for (const side of [-1, 1]) {
    oval(ctx, wall, s + side * 1.1, y + 0.08, 1.5, 1.15, 0.58, 0.14, TRIM)
    oval(ctx, wall, s + side * 1.62, y + 0.42, 0.42, 0.42, 0.63, 0.19, TRIM)
  }
  oval(ctx, wall, s, y, 2.1, 1.75, 0.62, 0.18, TRIM)
  oval(ctx, wall, s, y + 1.02, 0.6, 0.5, 0.62, 0.18, TRIM)
  oval(ctx, wall, s, y + 0.03, 1.36, 0.94, 0.68, 0.06, rgb('#d5cdc2'))
  oval(ctx, wall, s, y + 0.03, 1.14, 0.74, 0.7, 0.04, rgb('#26282c'))
}

/** The white wall around the main door, and the white ornaments on both leaves of the door. */
function portal(ctx, wall, { s, w, y, h }) {
  const [inner, crown] = [w / 2, y + h + w / 2]
  for (const side of [-1, 1]) {
    const [a, b] = [s + side * inner, s + side * PORTAL].toSorted((p, q) => p - q)
    ctx.plaster.box(wall, a, b, y, GROUND - 0.2, 0, 0.06, TRIM)
    const leaf = s + side * w * 0.23
    ctx.plaster.box(wall, leaf - 0.26, leaf + 0.26, y + 0.25, y + 0.95, -0.14, -0.12, TRIM)
    oval(ctx, wall, leaf, y + 1.75, 0.4, 0.4, -0.12, 0.02, TRIM)
    oval(ctx, wall, leaf, y + 1.75, 0.2, 0.2, -0.11, 0.02, DOOR)
    ctx.plaster.box(wall, leaf - 0.32, leaf + 0.32, y + 2.2, y + 2.4, -0.14, -0.12, TRIM)
  }
  ctx.plaster.box(wall, s - inner, s + inner, crown + 0.16, GROUND - 0.2, 0, 0.06, TRIM)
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
