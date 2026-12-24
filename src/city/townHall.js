import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { area, offset } from '../geo/polygon.js'
import { rng } from '../random.js'
import { lifted } from '../tiles/lifted.js'
import { SNOW, faceNormal } from './building.js'
import { gable, moulding, wallOf } from './facade.js'
import { wallFlags } from './townHall/flags.js'
import { addForecourt, forecourtObstacles } from './townHall/forecourt.js'
import { GOLDEN } from './townHall/lights.js'
import { COLOURS, EAVE, FIELD_TOP, FOOT, LEDGE, PLINTH, RED_TOP } from './townHall/plan.js'
import { shell } from './townHall/shell.js'
import { addSteps, stepsFloor } from './townHall/steps.js'
import { chimney, tower } from './townHall/tower.js'
import { addWall } from './townHall/walls.js'

/** The roof is flatter near the eaves: [metres in from its edge, height above EAVE]. The last one is the ridge. */
const ROOF = [[0, 0.4], [4.2, 3.8], [10.38, 9.6]]
const RIDGE = EAVE + ROOF.at(-1)[1]
const OVERHANG = 0.7
/** The gable over the three middle windows. */
const GABLE = { w: 14.7, rise: 3.4, depth: 0.75 }
const TILES = rgb('#96402c')

export const ids = [30236407]

/** The main facade is the long wall that looks east, down the square. */
function mainWall(ring) {
  const walls = ring.map((_, i) => wallOf(ring, i))
  const main = walls.reduce((best, w, i) => (w.length > 25 && w.n[0] > walls[best].n[0] ? i : best), 0)
  return { walls, main }
}

/** Everything is built from the height of the square in front of the main entrance. */
function baseOf(wall, ground) {
  const [x, , z] = wall.at(wall.length / 2, 0, 2.6)
  return ground(x, z)
}

export function build(ctx, { id, ring, ground, far }) {
  if (area(ring) <= 0) throw new Error('town hall ring must have positive area')
  const { walls, main } = mainWall(ring)
  const detail = !far && !ctx.plain
  lifted(ctx, baseOf(walls[main], ground), () => hall(ctx, { id, ring, detail }, walls, main))
  addForecourt(ctx, walls[main], ground, detail)
}

/** The steps before the main door. */
export function floors({ ring, ground }) {
  const { walls, main } = mainWall(ring)
  return [stepsFloor(walls[main], walls[main].length / 2, baseOf(walls[main], ground))]
}

/** The poles and lamps before the front. The visitors of the square need them, because they do not know the obstacles of the tiles. */
export function obstacles({ ring }) {
  const { walls, main } = mainWall(ring)
  return forecourtObstacles(walls[main])
}

function hall(ctx, { id, ring, detail }, walls, main) {
  ctx.colliders.push({ ring })
  const random = rng(id)
  walls.forEach((wall, i) => addWall(ctx, wall, { isFront: i === main, detail }, random))
  front(ctx, walls[main], detail)

  const { white, granite, stone } = COLOURS
  moulding(ctx.plaster, ring, [[0.06, FOOT], [0.06, PLINTH - 0.06], [0, PLINTH]], granite)
  moulding(ctx.plaster, ring, [[0, RED_TOP], [0.2, RED_TOP + 0.08], [0.26, RED_TOP + 0.2], [0.22, RED_TOP + 0.34], [0.1, LEDGE]], stone)
  moulding(ctx.snow, ring, [[0.23, RED_TOP + 0.34], [0.06, LEDGE + 0.03]], SNOW)
  moulding(ctx.plaster, ring, [[0.06, FIELD_TOP + 0.3], [0.11, FIELD_TOP + 0.3], [0.11, FIELD_TOP + 0.52], [0.16, FIELD_TOP + 0.55], [0.16, FIELD_TOP + 0.76], [0.06, FIELD_TOP + 0.8]], white)
  moulding(ctx.plaster, ring, [[0.06, EAVE - 0.16], [0.16, EAVE - 0.1], [0.16, EAVE + 0.09], [0.5, EAVE + 0.1], [0.72, EAVE + 0.2], [0.72, EAVE + 0.42]], white)

  hippedRoof(ctx.roof, ring)
  const rim = offset(ring, 0.78).map(([x, z]) => [x, EAVE + 0.45, z])
  ctx.bulbs.line([...rim, rim[0]], 0.2, GOLDEN, 0.035)
  roofOutline(ctx.bulbs, ring, main)
  const { r, n } = walls[main]
  const frame = wallFrame([0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length), r, n)
  tower(ctx, frame, RIDGE, detail)
  for (const s of [-7.5, 7.5]) chimney(ctx, frame, s, RIDGE)
}

/** The gable, the steps, the flags and the flood lights. */
function front(ctx, wall, detail) {
  const s = wall.length / 2
  const { w: width, rise, depth } = GABLE
  const foot = EAVE + 0.4
  gable(ctx, wall, s, width, foot, rise, depth, COLOURS.pink, COLOURS.white)
  // The small roof behind the gable ends where the main roof is as high as its ridge.
  const back = OVERHANG - ROOF[1][0] * (rise / (ROOF[1][1] - ROOF[0][1]))
  const [tip, end] = [wall.at(s, foot + rise, 0.4), wall.at(s, foot + rise, back)]
  for (const side of [-1, 1]) {
    upward(ctx.roof, [wall.at(s + (side * width) / 2, foot, 0.4), tip, end], TILES)
    // Blocks under the slope of the gable.
    if (detail) for (let k = 2; k < 15; k++) {
      const [m, y] = [s + (side * width * k) / 30, foot + rise * (1 - k / 15)]
      ctx.plaster.box(wall, m - 0.11, m + 0.11, y - 0.2, y + 0.04, depth * 0.6, depth - 0.06, COLOURS.white)
    }
  }
  // The bulbs along the eaves are the third side of the triangle.
  const [y, d] = [EAVE + 0.8, 0.85]
  ctx.bulbs.line([wall.at(s - width / 2, y, d), wall.at(s, y + rise, d), wall.at(s + width / 2, y, d)], 0.2, GOLDEN, 0.035)
  ctx.bulbs.line([wall.at(0.1, LEDGE, 0.3), wall.at(wall.length - 0.1, LEDGE, 0.3)], 0.2, GOLDEN, 0.028)
  shell(ctx, wall, s, EAVE + 1.8, depth * 0.6, detail)
  addSteps(ctx, wall, s)
  wallFlags(ctx, wall, s, detail)
  // Away from the flags beside the door, which would be white in the light.
  for (const side of [-15.2, -9.2, -4.4, 4.4, 9.2, 15.2]) {
    const [x, , z] = wall.at(s + side, 0, 2.4)
    ctx.field.add(x, LEDGE + 1.2, z, '#ffd2b0', 10, 15)
  }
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

/** The two visible hips and the ridge. */
function roofOutline(bulbs, ring, main) {
  const levels = ROOF.map((level) => roofLevel(ring, level, 0.12))
  const next = (main + 1) % ring.length
  bulbs.line([...levels.map((points) => points[main]), ...levels.toReversed().map((points) => points[next])], 0.24, GOLDEN, 0.035)
}
