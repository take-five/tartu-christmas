import { rgb } from '../../geo/MeshBuilder.js'
import { ARC, gable, opening, wallFace, windowHood } from '../facade.js'
import { cellarWindow, dentils, downpipe, quoins } from '../facade/details.js'
import { panelDoor } from '../facade/doors.js'
import { hangingBoard, signBoard } from '../facade/labels.js'
import { sash, shutters, surround } from '../facade/windows.js'
import { SURFACE, surfaceValue } from '../wallSurfaces.js'
import { balcony, swag, wallLamp } from './parts.js'
import { cells } from './cells.js'
import { openingsOf } from './format.js'

const SNOW = rgb('#c9d2e0')
const PASSAGE = { depth: 3, back: rgb('#15120f') }
const BLIND = { depth: 0.12, blind: true }
const PLINTH = 0.09
// The wood texture is dark, and doors are painted.
const DOOR_LIGHT = 1.9
/** The wall goes this far into the ground. */
const FOOT = 0.4

/** The lowest and highest ground along a wall, in metres above the base of the house. */
export function soilAt(wall, ground) {
  const heights = Array.from({ length: 9 }, (_, k) => {
    const [x, , z] = wall.at((k / 8) * wall.length, 0, 0.3)
    return ground(x, z)
  })
  return [Math.min(...heights), Math.max(...heights)]
}

/**
 * Draws a wall as data/fronts describes it. `look` has the colours and surfaces of the house, and `lit(shop)` is the light
 * of one window. A roof that is not `measured` reaches over the wall. Both levels of detail call `lit` and `random` equally often. The result is what the caller needs for
 * the street signs and the number: `taken` as [s0, s1, y0, y1], and the doors with their middle `s`.
 */
export function addDescribedWall(ctx, wall, front, { near, eave, measured, look, ground, random, lit }) {
  const { length } = wall
  const [low] = soilAt(wall, ground)
  const { skin, trim, frame } = look
  const paintOf = (hex, usual) => (hex ? rgb(hex) : usual)
  const skinOf = (name, usual) => (name ? surfaceValue(SURFACE[name], look.seed) : usual)
  const colour = paintOf(front.colour, look.wall)
  const surface = skinOf(front.surface, skin.wall)
  const zones = [...(front.zones ?? []).map((z) => ({ to: z.to, colour: rgb(z.colour), surface: skinOf(z.surface, surface) })), { to: Infinity, colour, surface }]
  const zoneAt = (y) => zones.find((z) => y < z.to).colour
  const taken = []
  const trimSkin = () => { ctx.plaster.surface = skin.trim }

  const openings = openingsOf(front).map((o) => ({ ...o, s: length - o.x, zones, wet: 0.9, ...(o.kind === 'passage' ? PASSAGE : o.kind === 'blind' ? BLIND : {}) }))
  for (const o of openings) if (o.kind === 'panel') Object.assign(o, { solid: rgb(o.colour ?? look.door).map((c) => c * DOOR_LIGHT), light: o.light ?? 0 })

  for (const cell of cells({ s0: 0, s1: length, y0: low - FOOT, y1: eave }, openings) ?? []) {
    const { o } = cell
    if (!o) {
      wallFace(ctx, wall, [cell.s0, cell.s1, cell.y0, cell.y1], zones, colour, [0, 0, 0.55, 0.55])
      continue
    }
    const shop = o.kind === 'shop' || o.kind === 'glass'
    const glazed = shop || o.kind === 'sash'
    const light = glazed || o.light ? lit(shop) : 0
    opening(ctx, wall, cell, o, zoneAt(o.y + o.h / 2), light, random)
    if (shop && light > 0.5) {
      const [x, , z] = wall.at(o.s, 0, 1.5)
      ctx.field.add(x, ground(x, z) + 1.5, z, '#ffb060', 1.9, 6)
    }
    if (o.awning) awning(ctx, wall, o, rgb(o.awning))
    if (!near) continue
    const reach = o.w / 2 + (o.shutters ? 0.2 + o.w * 0.48 : 0.35)
    taken.push([o.s - reach, o.s + reach, o.y - 0.32, o.y + o.h + (o.arch ? o.w / 2 : 0) + (o.hood ? 0.7 : 0.35)])
    trimSkin()
    dress(ctx, wall, o, { trim: paintOf(o.trim, trim), frame: paintOf(o.frame, frame), kind: o.surround ?? look.surround, panes: o.panes ?? look.panes, door: rgb(o.colour ?? look.door), ground })
  }

  const gaps = openings.filter((o) => o.door || o.kind === 'passage' || o.y < (front.plinth?.to ?? -Infinity)).map((o) => [o.s - o.w / 2 - 0.1, o.s + o.w / 2 + 0.1])
  if (front.plinth) plinth(ctx, wall, front.plinth, { low: low - FOOT, gaps, colour: paintOf(front.plinth.colour, look.plinth), surface: skinOf(front.plinth.surface, skin.plinth), near })

  trimSkin()
  for (const { y, h, d, colour: c } of front.bands ?? []) {
    const inWay = openings.filter((o) => o.y < y + h && o.y + o.h + (o.arch ? o.w / 2 : 0) > y).map((o) => [o.s - o.w / 2, o.s + o.w / 2])
    for (const span of between(inWay, -d, length + d)) ledge(ctx, wall, span, y, y + h, d, paintOf(c, trim), near)
    taken.push([0, length, y - 0.02, y + h + d * 1.8])
  }
  const whole = (d) => [-d, length + d]
  const roofEdge = eave + (measured ? 0.03 : 0.2)
  if (!measured) ledge(ctx, wall, whole(0.52), front.cornice ? roofEdge : eave, eave + 0.36, 0.52, trim, false)
  if (front.cornice) {
    const { h, d, colour: c, dentils: blocks } = front.cornice
    ledge(ctx, wall, whole(d * 0.45), eave - h, eave - h * 0.5, d * 0.45, paintOf(c, trim), false)
    ledge(ctx, wall, whole(d), eave - h * 0.5, roofEdge, d, paintOf(c, trim), near && measured)
    if (blocks && near) dentils(ctx, wall, eave - h, paintOf(c, trim))
  }
  if (front.pilasters) {
    const { x: middles, w, d, colour: c } = front.pilasters
    const [y0, y1] = [low - 0.1, eave - (front.cornice?.h ?? 0.3)]
    for (const x of middles) {
      const s = length - x
      ctx.plaster.surface = surface
      ctx.plaster.box(wall, s - w / 2, s + w / 2, y0, y1, 0, d, paintOf(c, trim))
      ctx.plaster.box(wall, s - w / 2 - 0.06, s + w / 2 + 0.06, y1 - 0.3, y1, 0, d + 0.06, paintOf(c, trim))
      taken.push([s - w / 2 - 0.1, s + w / 2 + 0.1, y0, y1])
    }
    trimSkin()
  }
  if (front.gable) pediment(ctx, wall, { ...front.gable, s: length - front.gable.x, y: eave }, colour, trim, lit, random)
  for (const b of front.balconies ?? []) balcony(ctx, wall, { ...b, s: length - b.x }, paintOf(b.colour, trim), near)
  for (const { x, y } of front.lamps ?? []) wallLamp(ctx, wall, length - x, y, near)
  if (!near) return { taken, doors: [] }

  for (const x of front.pipes ?? []) {
    const s = length - x
    const [px, , pz] = wall.at(s, 0, 0.3)
    downpipe(ctx, wall, s, ground(px, pz), eave - 0.2, look.pipe)
    taken.push([s - 0.18, s + 0.18, low, eave])
  }
  const ends = front.quoins ?? []
  if (ends.length) quoins(ctx, wall, (front.plinth?.to ?? low) + 0.05, eave - (front.cornice?.h ?? 0.45), trim, { left: ends.includes('left'), right: ends.includes('right') })
  for (const sign of front.signs ?? []) {
    const s = length - sign.x
    const cell = look.texts?.get(sign.text)
    const half = sign.kind === 'hanging' ? 0.15 : sign.w / 2
    ;(sign.kind === 'hanging' ? hangingBoard : signBoard)(ctx, wall, cell, { ...sign, s }, rgb(sign.colour))
    taken.push([s - half, s + half, sign.y, sign.y + sign.h])
  }
  return { taken, doors: openings.filter((o) => o.door) }
}

/** Frames, trims and small parts of one opening. They exist near the player only. */
function dress(ctx, wall, o, { trim, frame, kind, panes, door, ground }) {
  if (o.kind === 'passage') return
  const [x, , z] = wall.at(o.s, 0, 0.4)
  if (o.kind === 'panel') panelDoor(ctx, wall, o, door, ground(x, z))
  else if (o.kind === 'glass') sash(ctx, wall, o, door, 'door')
  else if (o.kind === 'shop') sash(ctx, wall, o, frame, o.panes ?? (o.w > 2 ? 'wideShop' : 'shop'))
  else if (o.kind === 'sash') sash(ctx, wall, o, frame, panes)
  if (!o.arch && !(o.kind === 'shop' && !o.surround)) {
    if (!o.door) surround(ctx, wall, o, trim, kind)
    else if (o.surround && o.surround !== 'none') surround(ctx, wall, { ...o, y: o.y + 0.02 }, trim, o.surround === 'boards' ? 'door boards' : `door ${o.surround}`)
  }
  if (o.hood) windowHood(ctx, wall, o, trim, o.hood)
  if (o.shutters) shutters(ctx, wall, o, rgb(o.shutters))
  if (o.apron === 'panel') ctx.paint.box(wall, o.s - o.w / 2 - 0.12, o.s + o.w / 2 + 0.12, o.y - 0.4, o.y - 0.14, 0, 0.04, trim)
  if (o.apron === 'swag') swag(ctx, wall, o, trim)
}

/** The parts [s0, s1] of a line from `start` to `end` that the gaps leave. */
function between(gaps, start, end) {
  const spans = []
  let from = start
  for (const [a, b] of [...gaps.toSorted((p, q) => p[0] - q[0]), [end, Infinity]]) {
    if (a - from > 0.05) spans.push([from, a])
    from = Math.max(from, b)
  }
  return spans
}

/** A straight moulding. A `d` beyond the ends of the wall brings it round the corners. */
function ledge(ctx, wall, [s0, s1], y0, y1, d, colour, snow) {
  ctx.plaster.box(wall, s0, s1, y0, y1, 0, d, colour)
  if (snow) ctx.snow.poly([wall.at(s0, y1 + 0.03, d), wall.at(s1, y1 + 0.03, d), wall.at(s1, y1 + 0.03 + d * 0.5, 0), wall.at(s0, y1 + 0.03 + d * 0.5, 0)], [wall.n[0] * 0.4, 0.92, wall.n[1] * 0.4], SNOW)
}

function plinth(ctx, wall, { to, cellar }, { low, gaps, colour, surface, near }) {
  ctx.plaster.surface = surface
  const { at, n } = wall
  for (const [from, a] of between(gaps, -PLINTH, wall.length + PLINTH)) {
    ctx.plaster.poly([at(from, low, PLINTH), at(a, low, PLINTH), at(a, to, PLINTH), at(from, to, PLINTH)], [n[0], 0, n[1]], colour)
    ctx.plaster.poly([at(from, to, PLINTH), at(a, to, PLINTH), at(a, to + 0.05, 0), at(from, to + 0.05, 0)], [n[0] * 0.5, 0.87, n[1] * 0.5], colour)
    if (near) for (const [s, side] of [[from, -1], [a, 1]]) ctx.plaster.poly([at(s, low, 0), at(s, low, PLINTH), at(s, to, PLINTH), at(s, to + 0.05, 0)], [wall.r[0] * side, 0, wall.r[1] * side], colour)
  }
  if (near && cellar) for (const x of cellar.x) cellarWindow(ctx, wall, wall.length - x, cellar.y, cellar.w, cellar.h, PLINTH)
}

function pediment(ctx, wall, { s, w, y, rise, lunette }, face, trim, lit, random) {
  const depth = 0.45
  gable(ctx, wall, s, w, y, rise, depth, face, trim)
  // Its back shows above the roof from a high place.
  ctx.plaster.poly([wall.at(s - w / 2, y), wall.at(s + w / 2, y), wall.at(s, y + rise)], [-wall.n[0], 0, -wall.n[1]], face)
  if (!lunette) return
  const foot = y + rise * 0.16
  const points = Array.from({ length: ARC + 1 }, (_, k) => [Math.cos((Math.PI * k) / ARC), Math.sin((Math.PI * k) / ARC)])
  const out = [wall.n[0], 0, wall.n[1]]
  const half = lunette / 2
  ctx.plaster.poly(points.map(([a, b]) => wall.at(s + a * (half + 0.1), foot - 0.06 + b * (half + 0.12) * 0.85, depth * 0.6 + 0.02)), out, trim)
  ctx.window.poly(points.map(([a, b]) => wall.at(s + a * half, foot + b * half * 0.85, depth * 0.6 + 0.04)), out, [1, 1, 1], points.map(([a, b]) => [0.5 - a / 2, b]), [lunette, half * 0.85, random(), lit(false)])
}

function awning(ctx, wall, o, colour) {
  const [l, r, y, d] = [o.s - o.w / 2 - 0.15, o.s + o.w / 2 + 0.15, o.y + o.h + 0.15, 1.2]
  const [a, b, c, e] = [wall.at(l, y, 0.03), wall.at(r, y, 0.03), wall.at(r, y - 0.8, d), wall.at(l, y - 0.8, d)]
  const up = [wall.n[0] * 0.5, 0.86, wall.n[1] * 0.5]
  ctx.fabric.poly([a, b, c, e], up, colour)
  ctx.fabric.poly([e, c, wall.at(r, y - 1, d), wall.at(l, y - 1, d)], [wall.n[0], 0, wall.n[1]], colour)
  ctx.snow.poly([a, b, c, e].map((p) => [p[0], p[1] + 0.05, p[2]]), up, SNOW)
}
