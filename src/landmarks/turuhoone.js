import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { rng } from '../random.js'
import { flat, flatRoof, face, footing, frontFrame, pane, rectangle, sign } from './parts/building.js'
import { wallOf } from '../city/facade.js'
import { pig } from './parts/pig.js'

// Market hall from the 1930s: a dark hall with columns on a low pink base.
// Heights are above the ground and come from the 3D building model.
export const ids = [30230139]
const [LOW, EAVE, ROOF, TOP] = [4.0, 11.5, 12.6, 15.2]
const PINK = rgb('#d3a58c')
const STONE = rgb('#857767')
const COLUMN = rgb('#9a8b7a')
const PLINTH = rgb('#8a8780')
const METAL = rgb('#5d666d')
const RED = rgb('#6b2d22')
const DOOR = rgb('#5b2a1c')

/** The bronze pig. */
export const replaces = [1208773047]

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const { far } = site
  const random = rng(ids[0])
  const front = frontFrame(site.ring, 0)
  const { base, low } = footing(site)
  // The first two edges of the footprint are one straight front.
  const width = 47.5

  // Low base with small windows, and the lower annex behind it.
  const lowRing = rectangle(front, 0, width, 0, 32)
  lowRing.forEach((_, i) => {
    const wall = wallOf(lowRing, i)
    face(ctx.plaster, wall, 0, wall.length, low - 0.3, base + 0.6, PLINTH, 0.06)
    face(ctx.plaster, wall, 0, wall.length, base, base + LOW, PINK)
    if (i === 2) return
    const bays = Math.round(wall.length / 3.6)
    const step = wall.length / bays
    for (let k = 0; k < bays; k++) {
      const s = (k + 0.5) * step
      const [seed, on] = [random(), random() < 0.45 ? random.range(0.3, 0.7) : 0.012]
      if (k === bays >> 1) door(ctx, wall, s, base, far)
      else smallWindow(ctx, wall, s, base + 2, seed, on, far)
    }
    for (let s = 5; s < wall.length; s += 9) ctx.field.add(...wall.at(s, base + 3.4, 1.4), '#ffcf96', 7, 11)
  })
  flat(ctx.snow, lowRing, base + LOW + 0.12, SNOW)
  flatRoof(ctx, lowRing, base + LOW, METAL, { rim: 0.12, over: 0.35 })
  const annex = rectangle(front, 7, 39, 32, 41.4)
  annex.forEach((_, i) => {
    if (i === 0) return
    const wall = wallOf(annex, i)
    face(ctx.plaster, wall, 0, wall.length, low - 0.3, base + 2.2, PINK)
    for (let s = 2; s < wall.length - 1; s += 3.4) smallWindow(ctx, wall, s, base + 0.9, random(), random() < 0.3 ? 0.4 : 0.012, far)
  })
  flatRoof(ctx, annex, base + 2.2, METAL, { rim: 0.15, over: 0.4 })

  // Main hall: a tall window in every bay between half columns.
  const hall = rectangle(front, 1.6, 45, 1.6, 30.2)
  hall.forEach((_, i) => {
    const wall = wallOf(hall, i)
    const bays = Math.round((wall.length - 2.4) / 3.35)
    const step = (wall.length - 2.4) / bays
    face(ctx.plaster, wall, 0, wall.length, base + LOW - 0.2, base + EAVE, STONE)
    for (let k = 0; k < bays; k++) {
      const s = 1.2 + (k + 0.5) * step
      const [l, r, b, t] = [s - 0.98, s + 0.98, base + LOW + 0.75, base + EAVE - 1.25]
      pane(ctx, wall, l, r, b, t, random(), random.range(0.45, 0.7), 0.03)
      if (far) continue
      for (const x of [l, l + 0.65, l + 1.31, r]) ctx.paint.box(wall, x - 0.035, x + 0.035, b, t, 0, 0.1, RED)
      for (let q = 0; q <= 6; q++) ctx.paint.box(wall, l, r, b + ((t - b) * q) / 6 - 0.03, b + ((t - b) * q) / 6 + 0.03, 0, 0.1, RED)
      ctx.snow.box(wall, l - 0.1, r + 0.1, b - 0.1, b, 0, 0.25, SNOW)
    }
    for (let k = 0; k <= bays; k++) {
      const s = 1.2 + k * step
      ctx.plaster.box(wall, s - 0.36, s + 0.36, base + LOW, base + EAVE - 0.7, 0, 0.46, COLUMN)
      if (!far) ctx.plaster.box(wall, s - 0.45, s + 0.45, base + EAVE - 0.95, base + EAVE - 0.68, 0, 0.54, COLUMN)
    }
    ctx.plaster.box(wall, -0.5, wall.length + 0.5, base + EAVE - 0.7, base + EAVE - 0.1, 0, 0.55, STONE)
    ctx.plaster.box(wall, -1.2, wall.length + 1.2, base + EAVE - 0.1, base + EAVE + 0.15, 0, 1.2, METAL)
    // Warm light on the columns from the low roof.
    for (let s = 3.5; s < wall.length; s += 7) ctx.field.add(...wall.at(s, base + LOW + 1.4, 2.6), '#ffc58a', 11, 12)
  })
  const slope = (outer, inner, y0, y1, builder, colour) => outer.forEach((p, i) => {
    const j = (i + 1) % 4
    const { n } = wallOf(outer, i)
    builder.poly([[p[0], y0, p[1]], [outer[j][0], y0, outer[j][1]], [inner[j][0], y1, inner[j][1]], [inner[i][0], y1, inner[i][1]]], [n[0] * 0.12, 0.99, n[1] * 0.12], colour)
  })
  const monitor = rectangle(front, 9.5, 37.4, 9.5, 22.1)
  slope(rectangle(front, 0.4, 46.2, 0.4, 31.4), monitor, base + EAVE + 0.16, base + ROOF, ctx.snow, SNOW)
  monitor.forEach((_, i) => {
    const wall = wallOf(monitor, i)
    face(ctx.plaster, wall, 0, wall.length, base + ROOF - 0.1, base + TOP - 0.8, METAL)
    const bays = Math.round(wall.length / 2)
    for (let k = 0; k < bays; k++) pane(ctx, wall, (k + 0.1) * wall.length / bays, (k + 0.9) * wall.length / bays, base + ROOF + 0.3, base + TOP - 1.2, random(), 0.35, 0.03)
    ctx.plaster.box(wall, -0.5, wall.length + 0.5, base + TOP - 0.85, base + TOP - 0.65, 0, 0.5, METAL)
  })
  slope(rectangle(front, 9, 37.9, 9, 22.6), rectangle(front, 15.4, 31.2, 15.4, 16.2), base + TOP - 0.64, base + TOP, ctx.snow, SNOW)
  flat(ctx.snow, rectangle(front, 15.4, 31.2, 15.4, 16.2), base + TOP, SNOW)

  // The sign stands on the roof towards the Central Park.
  sign(ctx, wallOf(hall, 3), { s: 12.5, y: base + EAVE + 0.35, height: 1.25, count: 9, breakAt: 5, glow: [0.95, 0.95, 0.92], d: 0.6 })

  const [x, , z] = front.at(23, 0, 6)
  pig(ctx, { x, z, y: site.ground(x, z), n: front.n, far })
}

function door(ctx, wall, s, y, far) {
  ctx.plaster.box(wall, s - 1.9, s + 1.9, y, y + 3.1, 0, 0.12, PLINTH)
  for (const ds of [-0.85, 0.85]) {
    ctx.wood.box(wall, s + ds - 0.75, s + ds + 0.75, y + 0.15, y + 2.6, 0.1, 0.17, DOOR)
    if (!far) for (const h of [0.4, 1.1, 1.8]) ctx.wood.box(wall, s + ds - 0.5, s + ds + 0.5, y + h, y + h + 0.5, 0.17, 0.2, RED)
  }
  ctx.plaster.box(wall, s - 2.2, s + 2.2, y + 3.0, y + 3.15, 0, 1.2, METAL)
  ctx.snow.box(wall, s - 2.15, s + 2.15, y + 3.15, y + 3.23, 0, 1.15, SNOW)
}

function smallWindow(ctx, wall, s, y, seed, level, far) {
  pane(ctx, wall, s - 0.8, s + 0.8, y, y + 1, seed, level, 0.02)
  if (far) return
  for (const x of [-0.8, 0, 0.8]) ctx.paint.box(wall, s + x - 0.04, s + x + 0.04, y, y + 1, 0, 0.08, RED)
  for (const h of [0, 1]) ctx.paint.box(wall, s - 0.84, s + 0.84, y + h - 0.04, y + h + 0.04, 0, 0.08, RED)
  ctx.snow.box(wall, s - 0.85, s + 0.85, y - 0.1, y - 0.04, 0, 0.15, SNOW)
}
