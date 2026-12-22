import { ROOF, SURFACE } from '../wallSurfaces.js'
import { HOODS, PANES, SURROUNDS } from '../facade/windows.js'
import { cells } from './cells.js'

// The format of data/fronts/<id>.json. tools/fronts/README.md explains it for a person who describes a house.
// `x` is in metres from the left end of the wall for a viewer in front of it, and it is the middle of a part.
// `y` is in metres above the base of the house. A field with `!` is required.
const number = (low, high) => ({ test: (v) => Number.isFinite(v) && v >= low && v <= high, say: `a number from ${low} to ${high}` })
const oneOf = (names) => ({ test: (v) => names.includes(v), say: `one of ${names.join(', ')}` })
const listOf = (type) => ({ list: type })
/** A list, or something else that is not a list. */
const listOr = (type, other) => ({ list: type, other })
const text = { test: (v) => typeof v === 'string' && v.length > 0, say: 'a text' }
const yes = { test: (v) => v === true, say: 'true, or the field is left out' }
const colour = { test: (v) => /^#[0-9a-f]{6}$/.test(v), say: 'a colour such as #c26a55' }
const place = { test: (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite), say: 'a place [x, z] on the map' }

const Y = number(-12, 60)
const X = number(0, 200)
const SIZE = number(0.05, 60)
/** The middles of a row, as a list or as { from, to, count } at equal distances. */
const row = listOr(X, { from: X, 'from!': true, to: X, 'to!': true, count: number(2, 60), 'count!': true })
const surface = oneOf(Object.keys(SURFACE))

const opening = { w: SIZE, 'w!': true, h: SIZE, 'h!': true, y: Y, 'y!': true, arch: yes, frame: colour, trim: colour, surround: oneOf(SURROUNDS), hood: oneOf(HOODS) }
const WALL = {
  // The index of the left end of the wall in the ring of public/city.json. The evidence sheets have the same number.
  ringPoint: number(0, 500), 'ringPoint!': true,
  length: SIZE, 'length!': true,
  colour, surface,
  zones: listOf({ to: Y, 'to!': true, colour, 'colour!': true, surface }),
  windows: listOf({ x: row, 'x!': true, ...opening, kind: oneOf(['sash', 'shop', 'blind']), panes: oneOf(Object.keys(PANES)), shutters: colour, apron: oneOf(['panel', 'swag']), awning: colour }),
  doors: listOf({ x: X, 'x!': true, ...opening, kind: oneOf(['panel', 'glass']), colour, light: SIZE }),
  passages: listOf({ x: X, 'x!': true, w: SIZE, 'w!': true, h: SIZE, 'h!': true, y: Y, 'y!': true, arch: yes }),
  plinth: { to: Y, 'to!': true, colour, surface, cellar: { x: listOf(X), 'x!': true, y: Y, 'y!': true, w: SIZE, 'w!': true, h: SIZE, 'h!': true } },
  bands: listOf({ y: Y, 'y!': true, h: SIZE, 'h!': true, d: number(0.02, 0.6), 'd!': true, colour }),
  cornice: { h: SIZE, 'h!': true, d: number(0.05, 1.2), 'd!': true, colour, dentils: yes },
  pilasters: { x: listOf(X), 'x!': true, w: SIZE, 'w!': true, d: number(0.02, 0.6), 'd!': true, colour },
  quoins: listOf(oneOf(['left', 'right'])),
  gable: { x: X, 'x!': true, w: SIZE, 'w!': true, rise: SIZE, 'rise!': true, lunette: SIZE },
  balconies: listOf({ x: X, 'x!': true, y: Y, 'y!': true, w: SIZE, 'w!': true, d: number(0.3, 3), 'd!': true, colour }),
  pipes: listOf(X),
  signs: listOf({ text, 'text!': true, kind: oneOf(['board', 'hanging']), x: X, 'x!': true, y: Y, 'y!': true, w: SIZE, 'w!': true, h: SIZE, 'h!': true, colour, 'colour!': true }),
  lamps: listOf({ x: X, 'x!': true, y: Y, 'y!': true }),
}
const HOUSE = {
  id: number(1, 1e12), 'id!': true,
  address: text, 'address!': true,
  sources: { any: text },
  colour, surface, trim: colour, frame: colour, pipe: colour,
  roof: { cover: oneOf(Object.keys(ROOF)), colour, eave: number(2, 40), slope: number(0.02, 4), rise: number(0.1, 15), chimneys: listOf({ at: place, 'at!': true, w: SIZE, h: SIZE, 'h!': true, colour }) },
  walls: listOf(WALL),
}

/** Fields that only people read. The page does not load them. */
const NOTES = new Set(['source', 'sources', 'address', 'length'])

function shape(value, type, path, problems) {
  if (type.test) return void (type.test(value) || problems.push(`${path} is ${JSON.stringify(value)}, and it must be ${type.say}`))
  if (type.other && !Array.isArray(value)) return shape(value, type.other, path, problems)
  if (type.list) {
    if (!Array.isArray(value)) return void problems.push(`${path} must be a list`)
    return value.forEach((item, i) => shape(item, type.list, `${path}[${i}]`, problems))
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return void problems.push(`${path} must have fields`)
  if (type.any) return Object.entries(value).forEach(([key, item]) => shape(item, type.any, `${path}.${key}`, problems))
  const at = (key) => (path ? `${path}.${key}` : key)
  for (const [key, item] of Object.entries(value)) {
    if (key === 'source') shape(item, text, at(key), problems)
    else if (key.endsWith('!') || !type[key]) problems.push(`${at(key)} is an unknown field`)
    else shape(item, type[key], at(key), problems)
  }
  for (const key of Object.keys(type)) if (key.endsWith('!') && !(key.slice(0, -1) in value)) problems.push(`${at(key.slice(0, -1))} is missing`)
}

function sources(value, known, path, problems) {
  if (!value || typeof value !== 'object') return
  if (typeof value.source === 'string' && value.source !== 'guess' && !known.has(value.source)) problems.push(`${path || 'the house'} has the source "${value.source}", which is not in sources`)
  for (const [key, item] of Object.entries(value)) if (key !== 'sources') sources(item, known, Array.isArray(value) ? `${path}[${key}]` : path ? `${path}.${key}` : key, problems)
}

/** The middles of a row of windows. */
export const middles = (x) => (Array.isArray(x) ? x : Array.from({ length: x.count }, (_, i) => x.from + ((x.to - x.from) * i) / (x.count - 1)))

const crown = (o) => o.y + o.h + (o.arch ? o.w / 2 : 0)

/** All windows, doors and passages of a described wall, each with its own middle `x`. */
export const openingsOf = ({ windows = [], doors = [], passages = [] }) => [
  ...windows.flatMap((row, i) => middles(row.x).map((x) => ({ kind: 'sash', ...row, x, name: `windows[${i}] at ${Number(x.toFixed(2))} m` }))),
  ...doors.map((door, i) => ({ ...door, door: true, kind: door.kind ?? 'panel', name: `doors[${i}]` })),
  ...passages.map((passage, i) => ({ ...passage, kind: 'passage', name: `passages[${i}]` })),
]

function wallProblems(wall, real, path) {
  const problems = []
  if (Math.abs(real.length - wall.length) > 0.3) problems.push(`${path}: wall ${wall.ringPoint} is ${real.length.toFixed(1)} m long on the map, and the file says ${wall.length} m`)
  if (real.shared) problems.push(`${path}: wall ${wall.ringPoint} stands against another house`)
  if (real.eaves.length > 1) problems.push(`${path}: wall ${wall.ringPoint} has parts of different height (${real.eaves.map((y) => y.toFixed(1)).join(', ')} m), and the format has no field for that yet`)
  const eave = Math.max(...real.eaves)
  const within = (name, [x0, x1, y0, y1], high = eave) => {
    if (x0 < -0.01 || x1 > real.length + 0.01) problems.push(`${path}.${name} goes from ${x0.toFixed(2)} to ${x1.toFixed(2)} m along a wall of ${real.length.toFixed(2)} m`)
    if (y1 > high + 0.01) problems.push(`${path}.${name} ends at ${y1.toFixed(2)} m, above the wall, which is ${high.toFixed(2)} m high`)
    if (y0 < real.soil - 0.5) problems.push(`${path}.${name} starts at ${y0.toFixed(2)} m, and the lowest ground at this wall is at ${real.soil.toFixed(2)} m`)
  }
  const openings = openingsOf(wall)
  for (const o of openings) within(o.name, [o.x - o.w / 2, o.x + o.w / 2, o.y, crown(o)])
  let crossing = false
  openings.forEach((a, i) => openings.slice(i + 1).forEach((b) => {
    if (Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 1e-6 || a.y >= crown(b) - 1e-6 || b.y >= crown(a) - 1e-6) return
    crossing = true
    problems.push(`${path}: ${a.name} and ${b.name} lie over each other`)
  }))
  if (!crossing && !cells({ s0: 0, s1: real.length, y0: real.soil, y1: eave }, openings.map((o) => ({ ...o, s: o.x })))) problems.push(`${path}: straight cuts cannot part the openings. Move or leave out one of them`)
  for (const [i, { x, w, y, h }] of (wall.signs ?? []).entries()) within(`signs[${i}]`, [x - (wall.signs[i].kind === 'hanging' ? 0 : w / 2), x + (wall.signs[i].kind === 'hanging' ? 0 : w / 2), y, y + h], eave + 1)
  for (const [i, { x, w, y }] of (wall.balconies ?? []).entries()) within(`balconies[${i}]`, [x - w / 2, x + w / 2, y, y])
  for (const [i, { x, y }] of (wall.lamps ?? []).entries()) within(`lamps[${i}]`, [x, x, y, y])
  for (const [i, { y, h }] of (wall.bands ?? []).entries()) within(`bands[${i}]`, [0, 0, y, y + h])
  for (const x of wall.pipes ?? []) within('pipes', [x, x, 0, 0])
  for (const x of wall.pilasters?.x ?? []) within('pilasters', [x - wall.pilasters.w / 2, x + wall.pilasters.w / 2, 0, 0])
  if (wall.gable) within('gable', [wall.gable.x - wall.gable.w / 2, wall.gable.x + wall.gable.w / 2, 0, 0])
  if (wall.plinth) within('plinth', [0, 0, wall.plinth.to, wall.plinth.to])
  ;(wall.zones ?? []).forEach(({ to }, i, all) => {
    if (i && to <= all[i - 1].to) problems.push(`${path}.zones[${i}] ends at ${to} m, below the zone before it`)
  })
  return problems
}

/**
 * Lists what is wrong with the description of a house. `house` is what the map knows, from `measureHouse`:
 * { id, address, measured, walls: [{ ringPoint, length, shared, eaves, soil }] }, or nothing for an unknown id.
 */
export function problemsOf(front, house) {
  const problems = []
  shape(front, HOUSE, '', problems)
  if (problems.length) return problems
  if (!house) return [`the map has no ordinary house with the id ${front.id}`]
  sources(front, new Set(Object.keys(front.sources ?? {})), '', problems)
  if (front.address !== house.address) problems.push(`the address is ${front.address}, and the map says ${house.address}`)
  if (house.measured) for (const key of ['eave', 'slope', 'rise']) if (front.roof?.[key] !== undefined) problems.push(`roof.${key} has no effect, because the roof of this house comes from survey data`)
  const seen = new Set()
  ;(front.walls ?? []).forEach((wall, i) => {
    const path = `walls[${i}]`
    if (seen.has(wall.ringPoint)) problems.push(`${path}: wall ${wall.ringPoint} is described twice`)
    seen.add(wall.ringPoint)
    const real = house.walls.find((w) => w.ringPoint === wall.ringPoint)
    if (!real) problems.push(`${path}: no wall has its left end at ring point ${wall.ringPoint}. The ring points of this house are ${house.walls.map((w) => w.ringPoint).join(', ')}`)
    else problems.push(...wallProblems(wall, real, path))
  })
  return problems
}

/** The description without the fields that only people read. */
export function packed(value) {
  if (Array.isArray(value)) return value.map(packed)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).filter(([key]) => !NOTES.has(key)).map(([key, item]) => [key, packed(item)]))
}

/** Every text on a sign, once. */
export const textsOf = (fronts) => [...new Set(fronts.flatMap(({ walls = [] }) => walls.flatMap(({ signs = [] }) => signs.map((s) => s.text))))].sort()
