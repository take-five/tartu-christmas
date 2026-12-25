import { ROOF, SURFACE } from '../wallSurfaces.js'
import { crownOf } from '../facade/arch.js'
import { HOODS, PANES, SURROUNDS } from '../facade/windows.js'
import { colour, listOf, listOr, number, oneOf, place, shape, sources, text, yes } from '../facts.js'
import { SHOP_KINDS } from '../facade/shopKinds.js'
import { cells } from './cells.js'
import { hangs, isPrinted } from './signs.js'
import { wallParts } from './wallParts.js'

// The format of data/fronts/<id>.json. tools/fronts/README.md explains it for a person who describes a house.
// `x` is in metres from the left end of the wall for a viewer in front of it, and it is the middle of a part.
// `y` is in metres above the base of the house. A field with `!` is required.
/** True for a round arch, or the rise of a flatter one in metres. */
const arch = { test: (v) => v === true || (Number.isFinite(v) && v >= 0.05 && v <= 10), say: 'true for a round arch, or its rise in metres' }

const Y = number(-12, 60)
const X = number(0, 200)
const SIZE = number(0.05, 60)
/** The longest side of a shopping centre has 88 m. */
/** The middles of a row, as a list or as { from, to, count } at equal distances. */
const row = listOr(X, { from: X, 'from!': true, to: X, 'to!': true, count: number(2, 60), 'count!': true })
const spot = { test: (v) => Array.isArray(v) && v.length === 2 && X.test(v[0]) && Y.test(v[1]), say: 'a point [x, y] on the wall' }
const DORMERS = ['box', 'arch', 'eye', 'tri']
const surface = oneOf(Object.keys(SURFACE))

/** What one sees behind the glass. Without it, a shop has the kind that OpenStreetMap knows at this place. */
const behind = oneOf(['office', ...SHOP_KINDS])
const opening = { w: SIZE, 'w!': true, h: SIZE, 'h!': true, y: Y, 'y!': true, arch, frame: colour, trim: colour, surround: oneOf(SURROUNDS), hood: oneOf(HOODS), awning: colour, behind }
const PILASTERS = { x: listOf(X), 'x!': true, w: SIZE, 'w!': true, d: number(0.02, 1.5), 'd!': true, from: Y, to: Y, round: yes, colour, capital: colour }
/** What a wall or a part of a wall can have. */
const FACE = {
  colour, surface,
  zones: listOf({ to: Y, 'to!': true, colour, 'colour!': true, surface }),
  windows: listOf({ x: row, 'x!': true, ...opening, kind: oneOf(['sash', 'shop', 'blind']), panes: oneOf(Object.keys(PANES)), shutters: colour, apron: oneOf(['panel', 'swag']), greens: yes }),
  doors: listOf({ x: X, 'x!': true, ...opening, kind: oneOf(['panel', 'glass']), colour, light: SIZE, steps: number(1, 8), hours: listOf(text) }),
  passages: listOf({ x: X, 'x!': true, w: SIZE, 'w!': true, h: SIZE, 'h!': true, y: Y, 'y!': true, arch }),
  plinth: { to: Y, 'to!': true, colour, surface, cellar: { x: listOf(X), 'x!': true, y: Y, 'y!': true, w: SIZE, 'w!': true, h: SIZE, 'h!': true } },
  bands: listOf({ y: Y, 'y!': true, h: SIZE, 'h!': true, d: number(0.02, 0.6), 'd!': true, colour }),
  cornice: { h: SIZE, 'h!': true, d: number(0.05, 1.2), 'd!': true, colour, dentils: yes },
  pilasters: listOr(PILASTERS, PILASTERS),
  quoins: listOf(oneOf(['left', 'right'])),
  gable: { x: X, 'x!': true, w: SIZE, 'w!': true, rise: SIZE, 'rise!': true, lunette: SIZE, oval: SIZE, curved: yes },
  // A painting on the wall. `x` is its middle, and openings stay free.
  mural: { x: X, 'x!': true, y: Y, 'y!': true, w: SIZE, 'w!': true, h: SIZE, 'h!': true },
  // A painting as flat shapes. A later one lies in front, and openings stay free. It can reach into the gable.
  painting: listOf({ colour, 'colour!': true, points: listOf(spot), 'points!': true }),
  balconies: listOf({ x: X, 'x!': true, y: Y, 'y!': true, w: SIZE, 'w!': true, d: number(0.3, 3), 'd!': true, colour, parapet: colour, columns: listOf(X), greens: yes }),
  // A bay hangs on the wall from `y` to `y + h`. A tower is one more storey above the eave, under a steep roof of the height `roof`.
  // On a cut corner it can be wider than the wall,
  // and then it starts at `y`, `back` metres behind the wall.
  bays: listOf({ x: X, 'x!': true, y: Y, 'y!': true, w: SIZE, 'w!': true, h: SIZE, 'h!': true, d: number(0.3, 3), 'd!': true, floors: number(1, 6), colour }),
  tower: { x: X, 'x!': true, y: Y, back: number(0, 3), w: SIZE, 'w!': true, d: number(0.5, 20), 'd!': true, h: SIZE, 'h!': true, roof: SIZE, 'roof!': true, top: number(0, 1), colour, cover: colour },
  // A round turret at a corner hangs from `y` to `y + h`, with its middle `back` metres behind the wall. Its roof is a cone of tin.
  turret: { x: X, 'x!': true, y: Y, 'y!': true, back: number(0, 5), w: SIZE, 'w!': true, h: SIZE, 'h!': true, roof: SIZE, 'roof!': true, floors: number(1, 6), console: number(0.1, 3), colour, cover: colour },
  canopies: listOf({ x: X, 'x!': true, y: Y, 'y!': true, w: SIZE, 'w!': true, d: number(0.3, 5), 'd!': true, rise: number(0.1, 3), posts: yes, colour, 'colour!': true }),
  pipes: listOf(X),
  // `glow` is the colour of letters that shine, and without a `colour` they have no board. A `round` sign has one word on each line, and a `lit` one shines.
  // A `stacked` one is a banner with upright letters of the colour `ink` below each other. It and a `round` one can hang `out` metres in front of the wall.
  signs: listOf({ text, 'text!': true, kind: oneOf(['board', 'hanging', 'round', 'roundHanging', 'stacked']), turned: yes, x: X, 'x!': true, y: Y, 'y!': true, w: SIZE, 'w!': true, h: SIZE, 'h!': true, colour, glow: colour, lit: yes, ink: colour, out: number(0, 1) }),
  // `y` is the foot of the pole. The colours are bands from the top, or from the pole when `upright`. A `text` such as "W&R|WILLY" has its large line first.
  flags: listOf({ x: X, 'x!': true, y: Y, 'y!': true, colours: listOf(colour), 'colours!': true, upright: yes, text }),
  lamps: listOf({ x: X, 'x!': true, y: Y, 'y!': true }),
  // Lamps with a wide light for car parks, on shops and halls.
  floodlights: listOf({ x: X, 'x!': true, y: Y, 'y!': true }),
  courses: listOf({ from: Y, 'from!': true, to: Y, 'to!': true, step: number(0.2, 3), 'step!': true, colour }),
  // Painted stripes from `x0` to `x1`, one at each `step`. The first one starts at `x1`, and nobody sees them from afar.
  stripes: listOf({ from: Y, 'from!': true, to: Y, 'to!': true, x0: X, 'x0!': true, x1: X, 'x1!': true, step: number(0.2, 5), 'step!': true, w: number(0.05, 2), 'w!': true, colour, 'colour!': true }),
  // Metal slats across the whole wall, `d` metres in front of the windows, one at each `step`. Nobody sees them from afar.
  slats: listOf({ from: Y, 'from!': true, to: Y, 'to!': true, step: number(0.1, 3), 'step!': true, h: number(0.03, 1), 'h!': true, d: number(0.05, 0.6), 'd!': true, colour, 'colour!': true }),
  panels: listOf({ x: row, 'x!': true, y: Y, 'y!': true, w: SIZE, 'w!': true, h: SIZE, 'h!': true, d: number(0.02, 1.5), colour, surface }),
  statues: listOf({ x: X, 'x!': true, y: Y, 'y!': true, h: number(0.5, 5), 'h!': true, colour }),
  // The height of the masonry, where it ends below the roof edge.
  eave: number(2, 40),
  // `to` is its upper edge where the measured roof has a hole.
  mansard: { colour, 'colour!': true, cover: oneOf(Object.keys(ROOF)), out: number(0.05, 1.5), to: Y },
  attics: listOf({ kind: oneOf(['wall', 'rail']), x: X, 'x!': true, w: SIZE, 'w!': true, h: SIZE, 'h!': true, y: Y, d: number(0, 0.6), colour }),
  // `back` is the distance from the wall to the front of the dormer. It is below 0 in front of the wall.
  dormers: listOf({ kind: oneOf(DORMERS), 'kind!': true, x: row, 'x!': true, y: Y, w: SIZE, 'w!': true, h: SIZE, 'h!': true, back: number(-1.5, 8), colour }),
}
const WALL = {
  // The index of the left end of the wall in the ring of public/city.json. The evidence sheets have the same number.
  ringPoint: number(0, 500), 'ringPoint!': true,
  length: number(0.05, 200), 'length!': true,
  ...FACE,
  // Parts from left to right that fill the wall. All `x` count from the left end of the whole wall.
  parts: listOf({ from: X, 'from!': true, to: X, 'to!': true, out: number(0, 3), ...FACE }),
}
const HOUSE = {
  id: number(1, 1e12), 'id!': true,
  address: text, 'address!': true,
  sources: { any: text },
  empty: yes,
  colour, surface, sideSurface: surface, trim: colour, frame: colour, pipe: colour,
  // `steps` are the walls that stand on a measured roof, where a part of it is higher than the part beside it.
  // `corners` corrects the height of corners of a measured roof, where the survey is wrong.
  roof: { cover: oneOf(Object.keys(ROOF)), colour, corners: listOf({ at: place, 'at!': true, y: Y, 'y!': true }), steps: { colour, 'colour!': true, surface }, eave: number(2, 40), slope: number(0.02, 4), rise: number(0.1, 15), chimneys: listOf({ at: place, 'at!': true, w: SIZE, h: SIZE, 'h!': true, colour }) },
  walls: listOf(WALL),
}

/** The middles of a row of windows. */
export const middles = (x) => (Array.isArray(x) ? x : Array.from({ length: x.count }, (_, i) => x.from + ((x.to - x.from) * i) / (x.count - 1)))

/** All windows, doors and passages of a described wall, each with its own middle `x`. */
export const openingsOf = ({ windows = [], doors = [], passages = [] }) => [
  ...windows.flatMap((row, i) => middles(row.x).map((x) => ({ kind: 'sash', ...row, x, name: `windows[${i}] at ${Number(x.toFixed(2))} m` }))),
  ...doors.map((door, i) => ({ ...door, door: true, kind: door.kind ?? 'panel', name: `doors[${i}]` })),
  ...passages.map((passage, i) => ({ ...passage, kind: 'passage', name: `passages[${i}]` })),
]

function wallProblems(wall, real, path, measured) {
  const problems = []
  if (Math.abs(real.length - wall.length) > 0.3) problems.push(`${path}: wall ${wall.ringPoint} is ${real.length.toFixed(1)} m long on the map, and the file says ${wall.length} m`)
  if (real.shared) problems.push(`${path}: wall ${wall.ringPoint} stands against another house`)
  if (!wall.parts && wall.eave === undefined && real.eaves.length > 1) problems.push(`${path}: wall ${wall.ringPoint} has parts of different height (${real.eaves.map((y) => y.toFixed(1)).join(', ')} m). Describe them in parts`)
  for (const key of Object.keys(wall.parts ? FACE : {})) if (wall[key] !== undefined) problems.push(`${path}.${key} belongs into one of the parts`)
  const parts = wall.parts ?? []
  parts.forEach(({ from }, i) => {
    const before = i ? parts[i - 1].to : 0
    if (from !== before) problems.push(`${path}.parts[${i}] starts at ${from} m, and the part before it ends at ${before} m`)
  })
  const end = parts.at(-1)?.to
  if (end !== undefined && Math.abs(end - real.length) > 0.3) problems.push(`${path}: the parts end at ${end} m along a wall of ${real.length.toFixed(2)} m`)
  if (problems.length) return problems
  const extent = wall.parts ? 'part' : 'wall'
  return wallParts(wall, { length: real.length, tops: real.tops, usual: Math.max(...real.eaves) }).flatMap((part, i) => partProblems(part, real, wall.parts ? `${path}.parts[${i}]` : path, { measured, extent }))
}

/** The height of the measured roof above the wall at `x`. The tops count from the right end of the wall. */
function roofOver({ length, tops = [] }, x) {
  const s = length - x
  const top = tops.find(({ s0, s1 }) => s >= s0 - 0.01 && s <= s1 + 0.01)
  return top && top.y0 + ((top.y1 - top.y0) * (s - top.s0)) / (top.s1 - top.s0)
}

function partProblems({ front: wall, from, to, eave }, real, path, { measured, extent }) {
  const problems = []
  const size = extent === 'wall' ? `a wall of ${real.length.toFixed(2)} m` : `a part from ${from.toFixed(2)} to ${to.toFixed(2)} m`
  const within = (name, [x0, x1, y0, y1], high = eave) => {
    if (x0 < from - 0.01 || x1 > to + 0.01) problems.push(`${path}.${name} goes from ${x0.toFixed(2)} to ${x1.toFixed(2)} m along ${size}`)
    if (y1 > high + 0.01) problems.push(`${path}.${name} ends at ${y1.toFixed(2)} m, above the wall, which is ${high.toFixed(2)} m high`)
    if (y0 < real.soil - 0.5) problems.push(`${path}.${name} starts at ${y0.toFixed(2)} m, and the lowest ground at this wall is at ${real.soil.toFixed(2)} m`)
  }
  const openings = openingsOf(wall)
  for (const o of openings) within(o.name, [o.x - o.w / 2, o.x + o.w / 2, o.y, crownOf(o)])
  let crossing = false
  openings.forEach((a, i) => openings.slice(i + 1).forEach((b) => {
    if (Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 1e-6 || a.y >= crownOf(b) - 1e-6 || b.y >= crownOf(a) - 1e-6) return
    crossing = true
    problems.push(`${path}: ${a.name} and ${b.name} lie over each other`)
  }))
  if (!crossing && !cells({ s0: from, s1: to, y0: real.soil, y1: eave }, openings.map((o) => ({ ...o, s: o.x })))) problems.push(`${path}: straight cuts cannot part the openings. Move or leave out one of them`)
  for (const [i, sign] of (wall.signs ?? []).entries()) {
    const { x, w, y, h } = sign
    const half = hangs(sign) ? 0 : w / 2
    within(`signs[${i}]`, [x - half, x + half, y, y + h], eave + 1)
    if (!sign.colour && !sign.glow) problems.push(`${path}.signs[${i}] needs a colour or a glow`)
    if (sign.kind === 'stacked' && !(sign.colour && sign.ink)) problems.push(`${path}.signs[${i}] needs a colour and an ink`)
  }
  for (const [i, { x, y }] of (wall.flags ?? []).entries()) within(`flags[${i}]`, [x, x, y, y])
  for (const [i, { x, w, y }] of (wall.balconies ?? []).entries()) within(`balconies[${i}]`, [x - w / 2, x + w / 2, y, y])
  for (const [i, { x, w, y, h }] of (wall.bays ?? []).entries()) within(`bays[${i}]`, [x - w / 2, x + w / 2, y, y + h])
  if (wall.turret) within('turret', [wall.turret.x, wall.turret.x, real.soil, real.soil])
  for (const [i, { x, w, y }] of (wall.canopies ?? []).entries()) within(`canopies[${i}]`, [x - w / 2, x + w / 2, y, y])
  if (wall.tower) within('tower', [wall.tower.x, wall.tower.x, real.soil, real.soil])
  for (const [i, { x, y }] of (wall.lamps ?? []).entries()) within(`lamps[${i}]`, [x, x, y, y])
  for (const [i, { x, y }] of (wall.floodlights ?? []).entries()) within(`floodlights[${i}]`, [x, x, y, y])
  for (const [i, { x, y, h }] of (wall.statues ?? []).entries()) within(`statues[${i}]`, [x, x, y, y + h])
  for (const [i, { y, h }] of (wall.bands ?? []).entries()) within(`bands[${i}]`, [from, from, y, y + h])
  for (const [i, { from: low, to: high }] of (wall.courses ?? []).entries()) within(`courses[${i}]`, [from, from, low, high])
  for (const [i, { x0, x1, from: low, to: high }] of (wall.stripes ?? []).entries()) within(`stripes[${i}]`, [x0, x1, low, high])
  for (const [i, { from: low, to: high }] of (wall.slats ?? []).entries()) within(`slats[${i}]`, [from, from, low, high])
  for (const [i, { x, w, y, h }] of (wall.panels ?? []).entries()) for (const m of middles(x)) within(`panels[${i}] at ${m} m`, [m - w / 2, m + w / 2, y, y + h])
  for (const [i, { x, w }] of (wall.attics ?? []).entries()) within(`attics[${i}]`, [x - w / 2, x + w / 2, real.soil, real.soil])
  for (const [i, { x, w }] of (wall.dormers ?? []).entries()) for (const m of middles(x)) within(`dormers[${i}] at ${m} m`, [m - w / 2, m + w / 2, real.soil, real.soil])
  for (const x of wall.pipes ?? []) within('pipes', [x, x, real.soil, real.soil])
  for (const { x, w, from: low = real.soil, to: high = low } of [wall.pilasters ?? []].flat()) for (const m of x) within('pilasters', [m - w / 2, m + w / 2, low, high])
  if (wall.gable) within('gable', [wall.gable.x - wall.gable.w / 2, wall.gable.x + wall.gable.w / 2, real.soil, real.soil])
  if (wall.mural) within('mural', [wall.mural.x - wall.mural.w / 2, wall.mural.x + wall.mural.w / 2, wall.mural.y, wall.mural.y + wall.mural.h])
  for (const [i, { points }] of (wall.painting ?? []).entries()) for (const [x, y] of points) within(`painting[${i}]`, [x, x, y, y], roofOver(real, x) ?? eave)
  if (wall.plinth) within('plinth', [from, from, wall.plinth.to, wall.plinth.to])
  if (wall.mansard && !measured) problems.push(`${path}.mansard needs a measured roof`)
  ;(wall.zones ?? []).forEach(({ to: top }, i, all) => {
    if (i && top <= all[i - 1].to) problems.push(`${path}.zones[${i}] ends at ${top} m, below the zone before it`)
  })
  return problems
}

/**
 * Lists what is wrong with the description of a house. `house` is what the map knows, from `measureHouse`:
 * { id, address, measured, walls: [{ ringPoint, length, shared, eaves, soil, tops }] }, or nothing for an unknown id.
 */
export function problemsOf(front, house) {
  const problems = []
  shape(front, HOUSE, '', problems)
  if (problems.length) return problems
  if (!house) return [`the map has no ordinary house with the id ${front.id}`]
  sources(front, new Set(Object.keys(front.sources ?? {})), 'the house', problems)
  if (front.address !== house.address) problems.push(`the address is ${front.address}, and the map says ${house.address}`)
  if (house.measured) for (const key of ['eave', 'slope', 'rise']) if (front.roof?.[key] !== undefined) problems.push(`roof.${key} has no effect, because the roof of this house comes from survey data`)
  const seen = new Set()
  ;(front.walls ?? []).forEach((wall, i) => {
    const path = `walls[${i}]`
    if (seen.has(wall.ringPoint)) problems.push(`${path}: wall ${wall.ringPoint} is described twice`)
    seen.add(wall.ringPoint)
    const real = house.walls.find((w) => w.ringPoint === wall.ringPoint)
    if (!real) problems.push(`${path}: no wall has its left end at ring point ${wall.ringPoint}. The ring points of this house are ${house.walls.map((w) => w.ringPoint).join(', ')}`)
    else problems.push(...wallProblems(wall, real, path, house.measured))
  })
  return problems
}

/** Every text that the sheet of letters needs, once: the signs first, and then the opening hours. */
export function textsOf(fronts) {
  const faces = fronts.flatMap(({ walls = [] }) => walls.flatMap((wall) => [wall, ...(wall.parts ?? [])]))
  const signs = faces.flatMap(({ signs = [] }) => signs.filter(isPrinted).map((s) => s.text))
  const hours = faces.flatMap(({ doors = [] }) => doors.flatMap((door) => door.hours ?? []))
  return [...new Set([...signs.sort(), ...hours.sort()])]
}
