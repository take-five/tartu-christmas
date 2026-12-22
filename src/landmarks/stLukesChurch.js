import { faceNormal } from '../city/building.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { SNOW, bars, inset, plain, wallsOf } from './masonry.js'

export const ids = [30222479]

const WHITE = rgb('#e9eaea')
const PANEL = rgb('#cfd0cd')
const COPING = rgb('#7d8288')
const FRAME = rgb('#30343a')
const DOOR = rgb('#54301f')
const CLADDING = rgb('#7d736b')
const FASCIA = rgb('#4a3026')

// Heights are scene metres. Roof planes come from the LOD2 model, the tower top
// from the surface model.
const HALL = [[-390.2, 283.2], [-372.83, 283.48], [-373.2, 299.5], [-390.2, 299.5]]
const SOUTH = [[-390.2, 299.5], [-373.2, 299.5], [-371.71, 304.27], [-390.23, 304.34]]
const EAST = [[-373.23, 298.25], [-362.84, 290.56], [-359.57, 295.02], [-371.71, 304.27], [-373.2, 299.5]]
const CANOPY = [[-394.2, 280.9], [-386.26, 280.9], [-386.26, 283.2], [-390.2, 283.2], [-390.2, 289.85], [-394.4, 289.85]]
const hallRoof = (x, z) => 36.9 - (z - 283.2) * 0.215
const southRoof = (x, z) => 31.8 - (z - 298.7) * 0.22
const eastRoof = (x, z) => 31.8 - ((x + 373.23) * 0.595 + (z - 298.25) * 0.804) * 0.24
const TOWER = 43.9

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const near = !site.far
  const random = rng(site.id)
  const base = site.ground(-381, 283.4)
  const low = Math.min(...site.ring.map(([x, z]) => site.ground(x, z))) - 0.4
  const c = { ctx, near, random, base, low }

  const [north, , , west] = block(c, HALL, hallRoof, WHITE)
  slits(c, north, west)
  const [, , south, stone] = block(c, SOUTH, southRoof, PANEL)
  const wing = block(c, EAST, eastRoof, WHITE)
  for (const s of [3, 6.4, 9.8, 13.2]) glazed(c, south, s, 1.0, 1.4, 1.5)
  for (const s of [3.4, 6.8, 10.2]) glazed(c, wing[2], s, 1.0, 1.4, 1.5)
  glazed(c, wing[1], 2.8, 1.0, 1.4, 1.5)
  // Stone panels on the west end.
  if (near) {
    for (const y of [1.3, 2.6]) plain(ctx.paint, stone, 0, stone.length, y, y + 0.03, COPING, 0.012)
    for (const s of [1.2, 2.4, 3.6]) plain(ctx.paint, stone, s, s + 0.03, 0, 3.2, COPING, 0.012)
  }
  for (const s of [1.0, 2.8]) glazed(c, stone, s, 1.75, 1.6, 0.35)
  entrance(c, west)
  tower(c)
  for (const [x, y, z, power] of [[-393, 2.4, 284, 16], [-392.6, 2.2, 295, 9], [-381, 2.6, 281, 8], [-371, 2.4, 287, 8], [-393.6, 11, 286.5, 9]]) ctx.field.add(x, base + y, z, '#ffd2a0', power, 11)
}

/** Building part with one sloping roof plane and a metal coping around it. */
function block(c, ring, roof, colour) {
  const { ctx, base, low } = c
  const walls = wallsOf(ring, base)
  walls.forEach((wall, i) => {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]]
    const [ya, yb] = [roof(...a) - base, roof(...b) - base]
    const out = [wall.n[0], 0, wall.n[1]]
    const strip = (y0, y1, d, builder, tint) => builder.poly([wall.at(0, y0 + ya, d), wall.at(wall.length, y0 + yb, d), wall.at(wall.length, y1 + yb, d), wall.at(0, y1 + ya, d)], out, tint)
    ctx.plaster.poly([wall.at(0, low - base), wall.at(wall.length, low - base), wall.at(wall.length, yb), wall.at(0, ya)], out, colour)
    strip(-0.12, 0.08, 0.05, ctx.paint, COPING)
  })
  const top = ring.map(([x, z]) => [x, roof(x, z) + 0.08, z])
  ctx.snow.poly(top, faceNormal(top), SNOW)
  return walls
}

function glazed(c, wall, s, y, w, h, light = c.random() < 0.5 ? c.random.range(0.4, 0.75) : 0.03) {
  const o = { s, y, w, h }
  inset(c.ctx, wall, o, { light, rim: FRAME, width: 0.07, depth: 0.07, seed: c.random(), near: c.near })
  if (c.near && w > 0.9 && h > 0.9) bars(c.ctx, wall, o, FRAME, 2, 1)
}

function slits(c, north, west) {
  // Tall slit at the north-east corner. Strips of coloured glass stand in it.
  const s = north.length - 0.65
  glazed(c, north, s, 4.0, 0.65, 5.0, 0.8)
  if (c.near) ['#c65a3a', '#e0a13c', '#8c2f3a', '#d9c7a0'].forEach((colour, k) => plain(c.ctx.paint, north, s - 0.3, s - 0.02, 4.4 + k * 1.1, 5.2 + k * 1.1, rgb(colour), 0.05))
  glazed(c, north, 1.6, 0.5, 2.2, 2.0)
  for (const at of [7.2, 9.2, 11.2]) glazed(c, north, at, 1.0, 0.9, 1.3)
  // The west wall runs from south to north.
  for (const at of [6.7, 8.0, 9.4]) glazed(c, west, at, 0.5, 0.55, 2.4, 0.5)
  glazed(c, west, 9.3, 5.0, 0.5, 1.0)
  glazed(c, west, 5.9, 5.1, 2.0, 0.32, 0.5)
  glazed(c, west, 14.4, 5.0, 1.5, 0.6)
}

/** Doors in dark wood under a flat canopy on thin posts. */
function entrance(c, west) {
  const { ctx, near, base, low } = c
  const [y0, y1] = [30.35 - base, 30.75 - base]
  const at = (x, y, z) => [x, base + y, z]
  for (const [y, n, builder, colour] of [[y1, 1, ctx.snow, SNOW], [y0, -1, ctx.wood, FASCIA]]) builder.poly(CANOPY.slice(0, 2).concat([[-386.26, 283.2], [-394.25, 283.2]]).map(([x, z]) => at(x, y, z)), [0, n, 0], colour)
  for (const [y, n, builder, colour] of [[y1, 1, ctx.snow, SNOW], [y0, -1, ctx.wood, FASCIA]]) builder.poly([[-394.25, 283.2], [-390.2, 283.2], [-390.2, 289.85], [-394.4, 289.85]].map(([x, z]) => at(x, y, z)), [0, n, 0], colour)
  for (const wall of wallsOf(CANOPY, base)) plain(ctx.paint, wall, 0, wall.length, y0, y1, FASCIA)
  for (const [x, z] of [[-394, 281.1], [-394.1, 285.4], [-394.2, 289.6], [-390.2, 281.1]]) {
    const post = { r: [1, 0], n: [0, 1], at: (s, y, d) => [x + s, base + y, z + d] }
    ctx.paint.box(post, -0.06, 0.06, low - base, y0, -0.06, 0.06, FRAME)
  }
  const s = west.length - 3.2
  plain(ctx.wood, west, s - 2.9, s + 2.9, low - base, y0, DOOR, 0.04)
  for (const ds of [-1.9, 0, 1.9]) inset(ctx, west, { s: s + ds, y: 0.15, w: 1.5, h: 2.4 }, { light: 0.7, rim: DOOR, width: 0.08, depth: 0.1, lift: 0.06, seed: c.random(), near })
}

/**
 * Two thin slabs with a straight north edge and a south edge that sweeps out
 * towards the ground. The gap between them holds a cross.
 */
function tower({ ctx, near, base, low }) {
  const top = TOWER - base
  const foot = low - base
  const steps = near ? 14 : 6
  const [x0, x1, north] = [-392.75, -390.35, 286.2]
  const sweep = Array.from({ length: steps + 1 }, (_, k) => {
    const t = k / steps
    return [289 + 3.3 * (1 - t) ** 1.7 - 0.6 * t, foot + (top - foot) * t]
  })
  const at = (x, y, z) => [x, base + y, z]
  const gap = [-391.85, -391.25]
  for (const [a, b] of [[x0, gap[0]], [gap[1], x1]]) {
    ctx.plaster.poly([at(a, foot, north), at(b, foot, north), at(b, top, north), at(a, top, north)], [0, 0, -1], WHITE)
  }
  const strips = (x, nx, z0) => sweep.slice(1).forEach(([z, y], k) => ctx.plaster.poly([at(x, sweep[k][1], z0), at(x, sweep[k][1], sweep[k][0]), at(x, y, z), at(x, y, z0)], [nx, 0, 0], WHITE))
  strips(x0, -1, north)
  strips(x1, 1, north)
  // The gap goes through the tower above the cladding.
  const clad = Math.round(steps * 0.72)
  const [slot0, slot1] = [sweep[clad][1], top - 1.1]
  const wide = (y0, y1, z, n, colour) => ctx.plaster.poly([at(gap[0], y0, z), at(gap[1], y0, z), at(gap[1], y1, z), at(gap[0], y1, z)], [0, 0, n], colour)
  for (const [y0, y1] of [[foot, 6.5], [slot1, top]]) wide(y0, y1, north, -1, WHITE)
  wide(6.5, slot0, north + 0.5, -1, rgb('#4b5058'))
  const deep = 289
  for (const [x, n] of [[gap[0], 1], [gap[1], -1]]) ctx.plaster.poly([at(x, 6.5, north), at(x, slot1, north), at(x, slot1, deep), at(x, 6.5, deep)], [n, 0, 0], PANEL)
  const cross = { r: [-1, 0], n: [0, -1], at: (s, y, d) => at((gap[0] + gap[1]) / 2 - s, y, 287.6 - d) }
  ctx.paint.box(cross, -0.09, 0.09, slot0, slot1, -0.09, 0.09, FRAME)
  ctx.paint.box(cross, -0.55, 0.55, slot1 - 1.5, slot1 - 1.15, -1.75, 1.75, FRAME)
  sweep.slice(1).forEach(([z, y], k) => {
    const [z0, y0] = sweep[k]
    for (const [a, b] of k < clad || y > slot1 ? [[x0, x1]] : [[x0, gap[0]], [gap[1], x1]]) {
      const points = [at(a, y0, z0), at(b, y0, z0), at(b, y, z), at(a, y, z)]
      const n = faceNormal(points)
      ctx.plaster.poly(points, n[2] < 0 ? n.map((v) => -v) : n, k < clad ? CLADDING : WHITE)
    }
  })
  ctx.snow.poly([at(x0, top, north), at(x1, top, north), at(x1, top, sweep.at(-1)[0]), at(x0, top, sweep.at(-1)[0])], [0, 1, 0], SNOW)
}
