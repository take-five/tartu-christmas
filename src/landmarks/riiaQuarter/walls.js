import { opening } from '../../city/facade.js'
import { bar } from '../../city/facade/windows.js'
import { cells } from '../../city/fronts/cells.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { face, pane } from '../parts/building.js'

export const BOARDS = { colour: rgb('#5c5d65'), surface: surfaceValue(SURFACE.uprightBoards, 0.3) }
export const BRICK = { colour: rgb('#b3644c'), surface: surfaceValue(SURFACE.brick, 0.4) }
export const SHINGLES = { colour: rgb('#6d737f'), surface: surfaceValue(SURFACE.paintedBrick, 0.5) }
export const DARK = rgb('#35363b')
const LAMP = [2.6, 2, 1.3]
const REVEAL = 0.14

/** Wall between two places on the ground. `y` is the height of the survey base. */
export function wallBetween(a, b, y) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const r = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  return { ...wallFrame(a, r, [r[1], -r[0]], y), length }
}

export const placeOn = (wall, s, d = 0) => {
  const [x, , z] = wall.at(s, 0, d)
  return [x, z]
}

/** The seed is used near and far, because the same rooms must be lit. */
export const windowAt = (random, s, y, w, h, lit = 0.42) => ({ s, y, w, h, depth: REVEAL, seed: random(), light: random() < lit ? random.range(0.4, 1) : 0.015 })

/** A piece of wall with its windows. `cladding` is a colour and a surface. */
export function clad(ctx, wall, box, list, cladding, far) {
  if (box.s1 - box.s0 < 0.02) return
  ctx.plaster.surface = cladding.surface
  const from = ctx.plaster.normal.length
  if (far) {
    face(ctx.plaster, wall, box.s0, box.s1, box.y0, box.y1, cladding.colour)
    for (const o of ordered(box, list)) pane(ctx, wall, o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h, o.seed, o.light, 0.03)
  } else {
    for (const { o, ...cell } of cells(box, list)) {
      if (!o) face(ctx.plaster, wall, cell.s0, cell.s1, cell.y0, cell.y1, cladding.colour)
      else {
        opening(ctx, wall, cell, o, cladding.colour, o.light, () => o.seed)
        frame(ctx, wall, o)
      }
    }
  }
  if (wall.bend) soften(ctx.plaster, wall, from)
}

/** The order in which `cells` returns the windows. */
const ordered = (box, list) => cells(box, list).flatMap(({ o }) => (o ? [o] : []))

function frame(ctx, wall, { s, y, w, h }) {
  const put = (s0, s1, y0, y1) => bar(ctx.paint, wall, s0, s1, y0, y1, -REVEAL, -REVEAL + 0.06, DARK)
  put(s - w / 2, s + w / 2, y + 0.75, y + 0.8)
  if (w > 1.5) put(s + w * 0.12, s + w * 0.12 + 0.08, y, y + h)
}

/** Faces around a bend share their normals, which makes the wall look round. */
function soften({ normal, position }, wall, from) {
  const { n, r, length, bend: [a, b] } = wall
  const [x, , z] = wall.at(0, 0)
  for (let i = from; i < normal.length; i += 3) {
    if (normal[i] !== n[0] || normal[i + 2] !== n[1]) continue
    const t = ((position[i] - x) * r[0] + (position[i + 2] - z) * r[1]) / length
    const m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    const l = Math.hypot(...m)
    normal[i] = m[0] / l
    normal[i + 2] = m[1] / l
  }
}

/** Small lamp on the wall that lights the ground in front of it. */
export function wallLamp(ctx, wall, s) {
  ctx.glow.box(wall, s - 0.06, s + 0.06, 2.95, 3.2, 0, 0.12, LAMP, { back: true })
  const [x, y, z] = wall.at(s, 2.6, 1.3)
  ctx.field.add(x, y, z, '#ffd9a8', 11, 9)
}
