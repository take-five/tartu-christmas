import { rgb } from '../../geo/MeshBuilder.js'
import { ARC, gable, opening, wallFace, windowHood } from '../facade.js'
import { cellarWindow, dentils, downpipe, quoins } from '../facade/details.js'
import { doorSteps, panelDoor } from '../facade/doors.js'
import { openSign } from '../facade/shopfront.js'
import { shopSeed } from '../facade/shopKinds.js'
import { kindAt } from '../facade/shopsIn.js'
import { sash, shutters, surround } from '../facade/windows.js'
import { OFFICE } from '../facade/glass.js'
import { asFigure } from '../../rooms/front.js'
import { ROOF, SURFACE, surfaceValue } from '../wallSurfaces.js'
import { balcony, floodlight, swag, wallLamp } from './parts.js'
import { crownOf, riseOf } from '../facade/arch.js'
import { cells } from './cells.js'
import { middles, openingsOf } from './format.js'
import { between, courses, panel, pilaster, slats, statue, stripes } from './ornaments.js'
import { bay } from './bay.js'
import { canopy, column } from './canopy.js'
import { mural, painting } from './mural.js'
import { attic, dormer, mansard } from './roofParts.js'
import { wallFlag } from './flags.js'
import { greens } from './greens.js'
import { addSign, hangs } from './signs.js'
import { tower } from './tower.js'
import { turret } from './turret.js'
import { wallParts } from './wallParts.js'

const SNOW = rgb('#c9d2e0')
const PASSAGE = { depth: 3, back: rgb('#15120f') }
const BLIND = { depth: 0.12, blind: true }
const PLINTH = 0.09
/** The light in a room that nobody uses in the evening. */
const DARK = 0.015
/** The light of an open shop. */
export const LIT = 1.15
// The wood texture is dark, and doors are painted.
const DOOR_LIGHT = 1.9
/** The wall goes this far into the ground. */
const FOOT = 0.4
/** A door higher above the ground opens to a balcony, and has no steps. */
const UPSTAIRS = 2
/** A joint is darker than the stones beside it. */
const JOINT = 0.55

/** The ground in front of a door, in metres above the base of the house. */
function soilUnder(wall, s, ground) {
  const [x, , z] = wall.at(s, 0, 0.4)
  return ground(x, z)
}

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
 * of one window. `tops` are the edges of a measured roof above the wall, and a wall without them ends at `usual`, under a roof
 * that reaches over it. `roofAt(x, z)` is the height of the roof. Both levels of detail call `lit` and `random` equally often.
 * The result is what the caller needs for the street signs and the number: `taken` as [s0, s1, y0, y1], the doors with
 * their middle `s` and their distance `out` from the wall, the lower edge `top` of the cornice, and `plinthTop`.
 */
export function addDescribedWall(ctx, wall, front, { usual, tops, holes = [], ...rest }) {
  const drawn = wallParts(front, { length: wall.length, tops, usual }).map((part) => {
    const { s0, s1, out, to } = part
    const face = { ...wall, length: s1 - s0, at: (s, y, d = 0) => wall.at(s0 + s, y, d + out) }
    const { taken, doors, top, plinthTop } = addPart(ctx, face, part.front, { ...rest, holes: holes.map((h) => ({ ...h, s0: h.s0 - s0, s1: h.s1 - s0 })).filter((h) => h.s1 > 0 && h.s0 < s1 - s0), eave: part.eave, measured: Boolean(tops), sOf: (x) => to - x })
    above(ctx, face, part, rest)
    return {
      // A street sign hangs on the line of the wall, and a part that stands forward would hide it.
      taken: [...taken.map(([a, b, ...heights]) => [a + s0, b + s0, ...heights]), ...(out ? [[s0, s1, -Infinity, Infinity]] : [])],
      doors: doors.map((o) => ({ ...o, s: o.s + s0, out })),
      top, plinthTop,
    }
  })
  return { taken: drawn.flatMap((d) => d.taken), doors: drawn.flatMap((d) => d.doors), top: Math.min(...drawn.map((d) => d.top)), plinthTop: Math.max(...drawn.map((d) => d.plinthTop)) }
}

/** The back, the top and the ends of a wall that stands above the roof behind it. */
function freeWall(ctx, face, a, b, y0, y1, d, colour) {
  if (b - a < 0.05) return
  const [r, n] = [face.r, face.n]
  ctx.plaster.poly([face.at(a, y0, d), face.at(b, y0, d), face.at(b, y1, d), face.at(a, y1, d)], [-n[0], 0, -n[1]], colour)
  ctx.plaster.poly([face.at(a, y1, d), face.at(b, y1, d), face.at(b, y1, 0), face.at(a, y1, 0)], [0, 1, 0], colour)
  for (const [s, side] of [[a, -1], [b, 1]]) ctx.plaster.poly([face.at(s, y0, d), face.at(s, y0, 0), face.at(s, y1, 0), face.at(s, y1, d)], [r[0] * side, 0, r[1] * side], colour)
}

/** The wall or the steep roof between the masonry of a part and the roof, and the ends of a part that stands forward. */
function above(ctx, face, { front, s0, out, eave, tops }, { look, ground, roofAt }) {
  const back = tops.map((t) => ({ ...t, s0: t.s0 - s0, s1: t.s1 - s0 }))
  const at = (s, y) => face.at(s, y, -out)
  const n = [face.n[0], 0, face.n[1]]
  if (front.mansard) mansard(ctx, face, back.map((t) => ({ ...t, d: -out })), eave, front.mansard, rgb(front.mansard.colour), look, roofAt)
  else {
    ctx.plaster.surface = front.surface ? surfaceValue(SURFACE[front.surface], look.seed) : look.skin.gable
    for (const { s0: a, s1: b, y0, y1 } of back) if (Math.max(y0, y1) > eave + 0.01) ctx.plaster.poly([at(a, eave), at(b, eave), at(b, y1), at(a, y0)], n, front.colour ? rgb(front.colour) : look.wall)
  }
  // Where the described eave is above the measured roof, the wall stands free and needs a back, a top and ends.
  for (const { s0: a, s1: b, y0, y1 } of back) if (Math.max(y0, y1) < eave - 0.3 && !front.mansard) freeWall(ctx, face, Math.max(a, 0), Math.min(b, face.length), Math.min(y0, y1) - 0.5, eave, -out - THICK, front.colour ? rgb(front.colour) : look.wall)
  if (!out) return
  const low = soilAt(face, ground)[0] - FOOT
  ctx.plaster.surface = look.skin.wall
  const colour = front.colour ? rgb(front.colour) : look.wall
  for (const [s, side] of [[0, -1], [face.length, 1]]) ctx.plaster.poly([at(s, low), face.at(s, low), face.at(s, eave), at(s, eave)], [face.r[0] * side, 0, face.r[1] * side], colour)
  ctx.plaster.poly([at(0, eave), at(face.length, eave), face.at(face.length, eave), face.at(0, eave)], [0, 1, 0], colour)
}

/** The thickness of a wall that stands above the roof. */
const THICK = 0.3

function addPart(ctx, wall, front, { near, eave, measured, look, ground, random, lit, roofAt, sOf, holes }) {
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

  const described = openingsOf(front).map((o) => ({ ...o, s: sOf(o.x), zones, wet: 0.9, ...(o.kind === 'passage' ? PASSAGE : o.kind === 'blind' ? BLIND : {}) }))
  // A real passage takes the place of its dark picture, and keeps its arch.
  const through = holes.filter(({ room }) => !room?.isDescribed).map(({ s0, s1, top }) => {
    const [s, w, y] = [(s0 + s1) / 2, s1 - s0, low - FOOT]
    const { arch } = described.find((o) => o.kind === 'passage' && Math.abs(o.s - s) < (o.w + w) / 2) ?? {}
    const rise = arch ? riseOf({ arch, w }) : 0
    return { kind: 'passage', name: 'through', through: true, s, w, y, h: top - rise - y, arch, zones, wet: 0.9 }
  })
  const openings = [...described.filter((o) => !through.some((t) => Math.abs(o.s - t.s) < (o.w + t.w) / 2 && o.y < t.y + t.h)), ...through]
  // A room that the player can enter is behind the described openings, and they stay as they are.
  for (const { s0, s1, room } of holes) if (room?.isDescribed) for (const o of described) if (Math.abs(o.s - (s0 + s1) / 2) < 0.1 && o.behind) o.room = room
  for (const o of openings) o.upstairs = o.door && !o.steps && o.y - soilUnder(wall, o.s, ground) > UPSTAIRS
  for (const o of openings) if (o.kind === 'panel') Object.assign(o, { solid: rgb(o.colour ?? look.door).map((c) => c * DOOR_LIGHT), light: o.light ?? 0 })

  for (const cell of cells({ s0: 0, s1: length, y0: low - FOOT, y1: eave }, openings) ?? []) {
    const { o } = cell
    if (!o) {
      wallFace(ctx, wall, [cell.s0, cell.s1, cell.y0, cell.y1], zones, colour, [0, 0, 0.55, 0.55])
      continue
    }
    const office = o.behind === 'office'
    const shop = !office && (o.behind !== undefined || o.kind === 'shop' || o.kind === 'glass')
    const [sx, , sz] = wall.at(o.s, 0, 0)
    const known = shop ? o.behind ?? kindAt(look.shops, sx, sz) : null
    const kind = shop ? known ?? 'gifts' : null
    const glazed = shop || office || o.kind === 'sash'
    const chosen = glazed || o.light ? lit(shop) : 0
    // All windows of a shop that we know are lit together. Only a shop without a source can be closed.
    const light = kind === 'empty' ? Math.min(chosen, DARK) : known && !look.dark ? Math.max(chosen, LIT) : chosen
    if (near && o.arch && o.surround && o.surround !== 'none') Object.assign(o, { archTrim: paintOf(o.trim, trim), archBand: o.surround === 'wide' ? 0.42 : 0.2 })
    const seed = office ? () => OFFICE + random() : shop ? () => shopSeed(kind, random(), o.door) : random
    const fill = (c, what) => opening(ctx, wall, c, what, zoneAt(o.y + o.h / 2), light, seed)
    // The page leaves the glass out while it draws the room, and the leaf of a door too.
    const closed = (draw) => (o.room ? asFigure(ctx, o.room, wall.at(o.s, o.y), draw) : draw())
    if (o.room) fill(cell, { ...o, through: true, solid: null })
    closed(() => fill(o.room ? { s0: o.s - o.w / 2, s1: o.s + o.w / 2, y0: o.y, y1: o.y + o.h } : cell, o))
    if (shop && light > 0.5) {
      const [x, , z] = wall.at(o.s, 0, 1.5)
      ctx.field.add(x, ground(x, z) + 1.5, z, '#ffb060', 1.9, 6)
    }
    if (o.awning) awning(ctx, wall, o, rgb(o.awning))
    if (!near) continue
    const reach = o.w / 2 + (o.shutters ? 0.2 + o.w * 0.48 : 0.35)
    taken.push([o.s - reach, o.s + reach, o.y - 0.32, crownOf(o) + (o.hood ? 0.7 : 0.35)])
    trimSkin()
    if (o.kind === 'glass' && light > 0.5) closed(() => openSign(ctx, wall, o, o.hours?.map((line) => look.texts?.get(line)).filter(Boolean)))
    dress(ctx, wall, o, { closed: o.door ? closed : (draw) => draw(), trim: paintOf(o.trim, trim), frame: paintOf(o.frame, frame), kind: o.surround ?? look.surround, panes: o.panes ?? look.panes, door: rgb(o.colour ?? look.door), ground })
  }

  const beside = (y0, y1) => openings.filter((o) => o.y < y1 && crownOf(o) > y0).map((o) => [o.s - o.w / 2, o.s + o.w / 2])
  // The joints are thin, and nobody sees them from afar.
  if (near) for (const row of front.courses ?? []) courses(ctx, wall, row, row.colour ? rgb(row.colour) : zoneAt(row.from).map((c) => c * JOINT), beside)

  if (near) for (const { x0, x1, colour: c, ...row } of front.stripes ?? []) {
    ctx.plaster.surface = surface
    const [a, b] = [sOf(x0), sOf(x1)].sort((p, q) => p - q)
    stripes(ctx, wall, { ...row, s0: a, s1: b }, rgb(c), openings.map((o) => ({ s0: o.s - o.w / 2, s1: o.s + o.w / 2, y0: o.y, y1: crownOf(o) })))
  }

  if (near) for (const { colour: c, ...rows } of front.slats ?? []) {
    trimSkin()
    slats(ctx, wall, rows, rgb(c))
  }

  const gaps = openings.filter((o) => (o.door && !o.upstairs) || o.kind === 'passage' || o.y < (front.plinth?.to ?? -Infinity)).map((o) => [o.s - o.w / 2 - 0.1, o.s + o.w / 2 + 0.1])
  if (front.plinth) plinth(ctx, wall, front.plinth, { low: low - FOOT, gaps, sOf, colour: paintOf(front.plinth.colour, look.plinth), surface: skinOf(front.plinth.surface, skin.plinth), near })

  trimSkin()
  for (const { y, h, d, colour: c } of front.bands ?? []) {
    for (const span of between(beside(y, y + h), -d, length + d)) ledge(ctx, wall, span, y, y + h, d, paintOf(c, trim), near)
    taken.push([0, length, y - 0.02, y + h + d * 1.8])
  }
  const whole = (d) => [-d, length + d]
  const roofEdge = eave + (measured ? 0.03 : 0.2)
  if (!measured) ledge(ctx, wall, whole(0.52), front.cornice ? roofEdge : eave, eave + 0.36, 0.52, trim, near, false)
  if (front.cornice) {
    const { h, d, colour: c, dentils: blocks } = front.cornice
    ledge(ctx, wall, whole(d * 0.45), eave - h, eave - h * 0.5, d * 0.45, paintOf(c, trim), near, false)
    ledge(ctx, wall, whole(d), eave - h * 0.5, roofEdge, d, paintOf(c, trim), near, near && measured)
    if (blocks && near) dentils(ctx, wall, eave - h, paintOf(c, trim))
  }
  for (const { x: places, from, to, colour: c, capital, ...size } of [front.pilasters ?? []].flat()) {
    const [y0, y1] = [from ?? low - 0.1, to ?? eave - (front.cornice?.h ?? 0.3)]
    for (const s of places.map(sOf)) {
      ctx.plaster.surface = surface
      pilaster(ctx, wall, { ...size, s, y0, y1 }, paintOf(c, trim), paintOf(capital, paintOf(c, trim)), near)
      taken.push([s - size.w / 2 - 0.1, s + size.w / 2 + 0.1, y0, y1])
    }
    trimSkin()
  }
  for (const { x, y, w, h, d, colour: c, surface: own } of front.panels ?? []) for (const s of middles(x).map(sOf)) {
    ctx.plaster.surface = skinOf(own, skin.trim)
    panel(ctx, wall, { s, y, w, h, d }, paintOf(c, trim), near)
    taken.push([s - w / 2, s + w / 2, y, y + h])
  }
  trimSkin()
  for (const { x, y, h, colour: c } of front.statues ?? []) {
    statue(ctx, wall, { s: sOf(x), y, h }, paintOf(c, trim), near)
    taken.push([sOf(x) - 0.5, sOf(x) + 0.5, y - 0.7, y + h])
  }
  for (const { x, y = eave, colour: c, ...a } of front.attics ?? []) attic(ctx, wall, { ...a, s: sOf(x), y }, paintOf(c, trim), near)
  for (const { x, colour: c, ...d } of front.dormers ?? []) for (const s of middles(x).map(sOf)) {
    dormer(ctx, wall, { ...d, s }, { face: paintOf(c, trim), cover: look.roof, frame, light: lit(false), seed: random(), roofAt, near, look })
  }
  trimSkin()
  const free = () => openings.map((o) => {
    const edge = o.surround === 'none' ? 0 : 0.16
    return { s0: o.s - o.w / 2 - edge, s1: o.s + o.w / 2 + edge, y0: o.y - Math.min(edge, 0.13), y1: crownOf(o) + edge }
  })
  if (front.painting) {
    painting(ctx, wall, front.painting, free(), sOf)
    for (const { points } of front.painting) {
      const [across, up] = [points.map(([x]) => sOf(x)), points.map(([, y]) => y)]
      taken.push([Math.min(...across), Math.max(...across), Math.min(...up), Math.max(...up)])
    }
    trimSkin()
  }
  if (front.mural) {
    const { x, ...size } = front.mural
    mural(ctx, wall, { ...size, s: sOf(x) }, free(), near)
    taken.push([sOf(x) - size.w / 2, sOf(x) + size.w / 2, size.y, size.y + size.h])
    trimSkin()
  }
  if (front.gable) pediment(ctx, wall, { ...front.gable, s: sOf(front.gable.x), y: eave }, colour, trim, lit, random)
  /** The seed and the light of a room behind a pane. */
  const room = () => [random(), lit(false)]
  for (const b of front.balconies ?? []) {
    balcony(ctx, wall, { ...b, s: sOf(b.x) }, paintOf(b.colour, trim), near)
    if (b.greens && near) greens(ctx, wall, sOf(b.x), b.y + 1, b.w, b.d)
    for (const s of (b.columns ?? []).map(sOf)) column(ctx, wall, { s, d: b.d - 0.35, w: 0.55, y0: soilUnder(wall, s, ground) - 0.1, y1: b.y - 0.22 }, paintOf(b.colour, trim), near)
  }
  for (const { x, colour: c, ...b } of front.bays ?? []) {
    bay(ctx, wall, { ...b, s: sOf(x) }, { face: paintOf(c, colour), trim, frame, near, room })
    taken.push([sOf(x) - b.w / 2, sOf(x) + b.w / 2, b.y, b.y + b.h])
  }
  for (const { x, colour: c, ...a } of front.canopies ?? []) {
    canopy(ctx, wall, { ...a, s: sOf(x) }, rgb(c), { near, soil: (s, d) => ground(...[0, 2].map((k) => wall.at(s, 0, d)[k])) - 0.1 })
    taken.push([sOf(x) - a.w / 2, sOf(x) + a.w / 2, a.y - 0.1, a.y + (a.rise ?? 0.3) + 0.1])
  }
  if (front.tower) {
    const { x, colour: c, cover, ...t } = front.tower
    tower(ctx, wall, { y: eave, ...t, s: sOf(x) }, { face: paintOf(c, colour), trim, frame, cover: paintOf(cover, look.roof), skin: look.roofSkin, near, room })
  }
  if (front.turret) {
    const { x, colour: c, cover, ...t } = front.turret
    turret(ctx, wall, { ...t, s: sOf(x) }, { face: paintOf(c, colour), trim, frame, cover: paintOf(cover, look.roof), skin: surfaceValue(ROOF.tin, look.seed), near, room })
  }
  for (const { x, ...f } of front.flags ?? []) wallFlag(ctx, wall, { ...f, s: sOf(x) }, near)
  for (const { x, y } of front.lamps ?? []) wallLamp(ctx, wall, sOf(x), y, near)
  for (const { x, y } of front.floodlights ?? []) floodlight(ctx, wall, sOf(x), y)
  const edges = { top: eave - (front.cornice?.h ?? 0.42), plinthTop: front.plinth?.to ?? -Infinity }
  if (!near) return { taken, doors: [], ...edges }

  for (const x of front.pipes ?? []) {
    const s = sOf(x)
    const [px, , pz] = wall.at(s, 0, 0.3)
    downpipe(ctx, wall, s, ground(px, pz), eave - 0.2, look.pipe)
    taken.push([s - 0.18, s + 0.18, low, eave])
  }
  const ends = front.quoins ?? []
  if (ends.length) quoins(ctx, wall, (front.plinth?.to ?? low) + 0.05, eave - (front.cornice?.h ?? 0.45), trim, { left: ends.includes('left'), right: ends.includes('right') })
  for (const sign of front.signs ?? []) {
    const s = sOf(sign.x)
    const half = hangs(sign) ? 0.15 : sign.w / 2
    addSign(ctx, wall, sign, s, look.texts?.get(sign.text))
    taken.push([s - half, s + half, sign.y, sign.y + sign.h])
  }
  return { taken, doors: openings.filter((o) => o.door), ...edges }
}

/** Frames, trims and small parts of one opening. They exist near the player only. */
function dress(ctx, wall, o, { closed, trim, frame, kind, panes, door, ground }) {
  if (o.kind === 'passage') return
  if (o.kind === 'panel') {
    closed(() => panelDoor(ctx, wall, o, door, null))
    if (!o.upstairs) doorSteps(ctx, wall, o, soilUnder(wall, o.s, ground))
  }
  else if (o.kind === 'glass') closed(() => sash(ctx, wall, o, door, 'door'))
  else if (o.kind === 'shop') sash(ctx, wall, o, frame, o.panes ?? (o.w > 2 ? 'wideShop' : 'shop'))
  else if (o.kind === 'sash') sash(ctx, wall, o, frame, panes)
  if (!o.arch && !(o.kind === 'shop' && !o.surround)) {
    if (!o.door) surround(ctx, wall, o, trim, kind)
    else if (o.surround && o.surround !== 'none') surround(ctx, wall, { ...o, y: o.y + 0.02 }, trim, o.surround === 'boards' ? 'door boards' : `door ${o.surround}`)
  }
  if (o.archTrim) for (const s of [o.s - o.w / 2 - o.archBand, o.s + o.w / 2]) ctx.plaster.box(wall, s, s + o.archBand, o.y, o.y + o.h, 0, 0.06, trim)
  if (o.archTrim && !o.door) ctx.plaster.box(wall, o.s - o.w / 2 - o.archBand - 0.06, o.s + o.w / 2 + o.archBand + 0.06, o.y - 0.11, o.y, 0, 0.15, trim)
  if (o.hood) windowHood(ctx, wall, o, trim, o.hood)
  if (o.shutters) shutters(ctx, wall, o, rgb(o.shutters))
  if (o.greens) greens(ctx, wall, o.s, o.y + 0.1, o.w - 0.1, 0.02)
  if (o.apron === 'panel') ctx.paint.box(wall, o.s - o.w / 2 - 0.12, o.s + o.w / 2 + 0.12, o.y - 0.4, o.y - 0.14, 0, 0.04, trim)
  if (o.apron === 'swag') swag(ctx, wall, o, trim)
}

/** A straight moulding. A `d` beyond the ends of the wall brings it round the corners. */
function ledge(ctx, wall, [s0, s1], y0, y1, depth, colour, near, snow = near) {
  // The files have whole centimetres, and the wall of the next part can stand out equally far.
  const d = depth + 0.008
  if (near) ctx.plaster.box(wall, s0, s1, y0, y1, 0, d, colour)
  else {
    // From afar the ends of a moulding are too small to see.
    const out = [wall.n[0], 0, wall.n[1]]
    ctx.plaster.poly([wall.at(s0, y0, d), wall.at(s1, y0, d), wall.at(s1, y1, d), wall.at(s0, y1, d)], out, colour)
    ctx.plaster.poly([wall.at(s0, y0, 0), wall.at(s1, y0, 0), wall.at(s1, y0, d), wall.at(s0, y0, d)], [0, -1, 0], colour)
    ctx.plaster.poly([wall.at(s0, y1, 0), wall.at(s1, y1, 0), wall.at(s1, y1, d), wall.at(s0, y1, d)], [0, 1, 0], colour)
  }
  if (snow) ctx.snow.poly([wall.at(s0, y1 + 0.03, d), wall.at(s1, y1 + 0.03, d), wall.at(s1, y1 + 0.03 + d * 0.5, 0), wall.at(s0, y1 + 0.03 + d * 0.5, 0)], [wall.n[0] * 0.4, 0.92, wall.n[1] * 0.4], SNOW)
}

function plinth(ctx, wall, { to, cellar }, { low, gaps, sOf, colour, surface, near }) {
  ctx.plaster.surface = surface
  const { at, n } = wall
  for (const [from, a] of between(gaps, -PLINTH, wall.length + PLINTH)) {
    ctx.plaster.poly([at(from, low, PLINTH), at(a, low, PLINTH), at(a, to, PLINTH), at(from, to, PLINTH)], [n[0], 0, n[1]], colour)
    ctx.plaster.poly([at(from, to, PLINTH), at(a, to, PLINTH), at(a, to + 0.05, 0), at(from, to + 0.05, 0)], [n[0] * 0.5, 0.87, n[1] * 0.5], colour)
    if (near) for (const [s, side] of [[from, -1], [a, 1]]) ctx.plaster.poly([at(s, low, 0), at(s, low, PLINTH), at(s, to, PLINTH), at(s, to + 0.05, 0)], [wall.r[0] * side, 0, wall.r[1] * side], colour)
  }
  if (near && cellar) for (const x of cellar.x) cellarWindow(ctx, wall, sOf(x), cellar.y, cellar.w, cellar.h, PLINTH)
}

function pediment(ctx, wall, { s, w, y, rise, lunette, oval, curved }, face, trim, lit, random) {
  const depth = 0.45
  if (curved) curvedGable(ctx, wall, { s, w, y, rise, depth }, face, trim)
  else gable(ctx, wall, s, w, y, rise, depth, face, trim)
  // Its back shows above the roof from a high place.
  if (!curved) ctx.plaster.poly([wall.at(s - w / 2, y), wall.at(s + w / 2, y), wall.at(s, y + rise)], [-wall.n[0], 0, -wall.n[1]], face)
  if (oval) ovalWindow(ctx, wall, { s, y: y + rise * 0.42, h: oval, d: depth * 0.6 }, trim, { seed: random(), light: lit(false) })
  if (!lunette) return
  const foot = y + rise * 0.16
  const points = Array.from({ length: ARC + 1 }, (_, k) => [Math.cos((Math.PI * k) / ARC), Math.sin((Math.PI * k) / ARC)])
  const out = [wall.n[0], 0, wall.n[1]]
  const half = lunette / 2
  ctx.plaster.poly(points.map(([a, b]) => wall.at(s + a * (half + 0.1), foot - 0.06 + b * (half + 0.12) * 0.85, depth * 0.6 + 0.02)), out, trim)
  ctx.window.poly(points.map(([a, b]) => wall.at(s + a * half, foot + b * half * 0.85, depth * 0.6 + 0.04)), out, [1, 1, 1], points.map(([a, b]) => [0.5 - a / 2, b]), [lunette, half * 0.85, random(), lit(false)])
}

/** The metal roof of a curved gable goes this far back into the roof of the house, where the survey can have a hole. */
const BARREL = 4.5

/** A gable with a round upper edge and a rim. */
function curvedGable(ctx, wall, { s, w, y, rise, depth }, face, trim) {
  const rim = Math.min(0.42, rise * 0.24)
  const edge = (k, more) => {
    const a = (Math.PI * k) / ARC
    return [s + Math.cos(a) * (w / 2 + more), y + Math.sin(a) * (rise + more)]
  }
  const fan = Array.from({ length: ARC + 1 }, (_, k) => edge(k, 0))
  for (const [d, side] of [[depth * 0.6, 1], [0, -1]]) ctx.plaster.poly(fan.map(([a, b]) => wall.at(a, b, d)), [wall.n[0] * side, 0, wall.n[1] * side], face)
  for (let k = 0; k < ARC; k++) {
    const [a, b, c, e] = [edge(k, 0), edge(k + 1, 0), edge(k + 1, rim), edge(k, rim)]
    const m = (Math.PI * (k + 0.5)) / ARC
    const up = [wall.r[0] * Math.cos(m), Math.sin(m), wall.r[1] * Math.cos(m)]
    ctx.plaster.poly([a, b, c, e].map(([q, h]) => wall.at(q, h, depth)), [wall.n[0], 0, wall.n[1]], trim)
    ctx.plaster.poly([wall.at(...a, 0), wall.at(...b, 0), wall.at(...b, depth), wall.at(...a, depth)], up.map((v) => -v), trim)
    ctx.snow.poly([wall.at(...e, -BARREL), wall.at(...c, -BARREL), wall.at(...c, depth + 0.05), wall.at(...e, depth + 0.05)], up, SNOW)
  }
}

/** An upright oval pane with a raised rim. `y` is its middle. */
function ovalWindow(ctx, wall, { s, y, h, d }, trim, { seed, light }) {
  const w = h * 0.68
  const turns = Array.from({ length: 12 }, (_, k) => [Math.cos((Math.PI * k) / 6) / 2, Math.sin((Math.PI * k) / 6) / 2])
  const out = [wall.n[0], 0, wall.n[1]]
  ctx.plaster.poly(turns.map(([a, b]) => wall.at(s + a * (w + 0.36), y + b * (h + 0.36), d + 0.03)), out, trim)
  ctx.window.poly(turns.map(([a, b]) => wall.at(s + a * w, y + b * h, d + 0.05)), out, [1, 1, 1], turns.map(([a, b]) => [0.5 - a, 0.5 + b]), [w, h, seed, light])
}

function awning(ctx, wall, o, colour) {
  const [l, r, y, d] = [o.s - o.w / 2 - 0.15, o.s + o.w / 2 + 0.15, o.y + o.h + 0.15, 1.2]
  const [a, b, c, e] = [wall.at(l, y, 0.03), wall.at(r, y, 0.03), wall.at(r, y - 0.8, d), wall.at(l, y - 0.8, d)]
  const up = [wall.n[0] * 0.5, 0.86, wall.n[1] * 0.5]
  ctx.fabric.poly([a, b, c, e], up, colour)
  ctx.fabric.poly([e, c, wall.at(r, y - 1, d), wall.at(l, y - 1, d)], [wall.n[0], 0, wall.n[1]], colour)
  ctx.snow.poly([a, b, c, e].map((p) => [p[0], p[1] + 0.05, p[2]]), up, SNOW)
}
