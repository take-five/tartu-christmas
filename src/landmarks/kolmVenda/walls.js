import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { offset } from '../../geo/polygon.js'
import { face } from '../parts/building.js'
import { facing, windowWall } from '../parts/windowWall.js'
import { Y, head } from './plan.js'
import { balcony } from './timber.js'

export const WHITE = rgb('#dfddd8')
const DARK = rgb('#45423f')
const PANEL = rgb('#b98848')
const FRAME = rgb('#8b8d8f')
const EDGE = rgb('#a9a9a8')

/** Wall `i` of an outline, for a viewer in front of it. */
export const wallOf = (ring, i) => facing(ring[(i + 1) % ring.length], ring[i], 0)

/** A piece of wall from `y0` to `y1`. Dark parts have the upright ribs of the concrete. */
export function piece(ctx, wall, [y0, y1], openings, { far, random, dark = false, x0 = 0, x1 = wall.length }) {
  ctx.plaster.surface = dark ? surfaceValue(SURFACE.uprightBoards, 0.5) : surfaceValue(SURFACE.plaster, 0.2)
  const inside = openings.filter((o) => o.y >= y0 && o.y + o.h <= y1 && o.x - o.w / 2 > x0 && o.x + o.w / 2 < x1)
  windowWall(ctx, wall, [x0, x1, y0, y1], inside, dark ? DARK : WHITE, { far, random, frame: FRAME, lit: 0.45, plain: false })
  for (const { x, w, y, h, wood, timber } of inside) {
    const s = wall.length - x
    if (wood) face(ctx.wood, wall, s - w / 2, s + w / 2, ...wood, PANEL, 0.03)
    if (timber && !far) for (const k of [-1, 1]) ctx.wood.box(wall, s + k * (w / 2 + 0.09) - 0.07, s + k * (w / 2 + 0.09) + 0.07, y, y + h, 0, 0.18, PANEL)
  }
}

/** A wall with doors to white balconies in each of the `storeys`, one above the other. */
export function balconyWall(ctx, wall, range, { doors, windows }, storeys, options) {
  const openings = doors.flatMap((x) => storeys.map((n) => ({ x, w: 2, y: head(n) - 2.25, h: 2.25, panes: 'pair' })))
  piece(ctx, wall, range, [...windows, ...openings], options)
  for (const x of doors) for (const n of storeys) balcony(ctx, wall, x, head(n) - 2.35, options.far)
}

/** Flat roof with snow behind a low parapet. */
export function roof(ctx, ring, y, rim = 0.3) {
  const inner = offset(ring, -0.3)
  ctx.snow.concave(inner.map(([x, z]) => [x, y, z]), [0, 1, 0], SNOW)
  ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.2)
  ring.forEach((_, i) => {
    const j = (i + 1) % ring.length
    const wall = wallOf(ring, i)
    const at = ([x, z], h) => [x, h, z]
    ctx.plaster.poly([at(inner[i], y), at(inner[j], y), at(inner[j], y + rim), at(inner[i], y + rim)], [-wall.n[0], 0, -wall.n[1]], WHITE)
    ctx.snow.poly([at(ring[i], y + rim), at(ring[j], y + rim), at(inner[j], y + rim), at(inner[i], y + rim)], [0, 1, 0], SNOW)
    ctx.metal.box(wall, 0, wall.length, y + rim - 0.08, y + rim + 0.01, 0, 0.04, EDGE)
  })
}

/** A level face that people see from below. */
export const underside = (ctx, ring, y) => ctx.plaster.concave(ring.map(([x, z]) => [x, y, z]), [0, -1, 0], WHITE)
