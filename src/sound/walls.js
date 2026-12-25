import { boxOf } from '../geo/Lookup.js'
import { inside } from '../geo/polygon.js'

/** Houses farther from the player than this are left out. In metres. */
const REACH = 120
/** Houses this far beside the straight way can make the way around longer. */
const BESIDE = 25
/** From this detour on a sound does not become quieter, because the houses across the street throw it back. */
const FAR = 15
/** A detour of this many metres has about half of the full effect. */
const HALF = 1.5
/** A gap between two houses that is narrower than this is closed. */
const GAP = 0.3
/** Seconds that a result is used for sounds in the same square of this size, in metres. */
const [HOLDS, CELL] = [0.3, 2]
/** What a house at its full effect leaves: the share of the loudness (-16 dB) and of the highest tone. */
const [LEFT, DULL] = [0.16, 0.05]

/** The world through the walls of a vehicle and of a house, and through open doors. */
const [VEHICLE, HOUSE, OPEN] = [{ gain: 0.3, cutoff: 700 }, { gain: 0.12, cutoff: 450 }, { gain: 0.75, cutoff: 5000 }]

/**
 * What reaches the player from outside, { gain, cutoff }, and the loudness of the sounds of the room, 0 or 1. `vehicle` and `room` are
 * what the player is in, or nothing. Their `doors` go from 0 (closed) to 1 (open).
 */
export function throughWalls({ vehicle, room }) {
  const around = vehicle ?? room
  if (!around) return { world: { gain: 1, cutoff: 16000 }, room: 0 }
  const shut = vehicle ? VEHICLE : HOUSE
  const mix = (k) => shut[k] + (OPEN[k] - shut[k]) * (around.doors ?? 0)
  return { world: { gain: mix('gain'), cutoff: mix('cutoff') }, room: vehicle ? 0 : 1 }
}

/** A sound { gain, cutoff } behind houses. `behind` goes from 0, free sight, to 1. */
export const muffled = ({ gain, cutoff, ...way }, behind) => ({ ...way, gain: gain * LEFT ** behind, cutoff: cutoff * DULL ** behind })

/** The corners of a tight string around some points, in their order. */
function stringAround(points) {
  const sorted = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list) => {
    const out = []
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2)
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-9) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}

const legsOf = (string) => string.map((p, i) => [p, string[(i + 1) % string.length]])

/** How much longer a way over all points is than the straight one from the first point to the second. All others are on one side of it. */
const detour = (string, [a, b]) => legsOf(string).reduce((sum, [p, q]) => sum + Math.hypot(q[0] - p[0], q[1] - p[1]), 0) - 2 * Math.hypot(b[0] - a[0], b[1] - a[1])

/**
 * True when a leg of the string goes through a ring. The string runs against the clock, so its outer side is on the right.
 * It is tested a little outside and beyond its ends, because the houses of a row share their corners.
 */
function goesThrough([p, q], ring) {
  const length = Math.hypot(q[0] - p[0], q[1] - p[1])
  if (length < GAP) return false
  const dir = [(q[0] - p[0]) / length, (q[1] - p[1]) / length]
  const from = [p[0] + dir[1] * GAP, p[1] - dir[0] * GAP]
  const turned = ring.map(([x, z]) => [(x - from[0]) * dir[0] + (z - from[1]) * dir[1], (z - from[1]) * dir[0] - (x - from[0]) * dir[1]])
  return cuts(turned).some(({ s }) => s > -GAP && s < length + GAP)
}

/** Where the line z = 0 meets a ring: { i, s }, the edge and the place on the line. */
const cuts = (ring) => ring.flatMap(([x, z], i) => {
  const [p, q] = ring[(i + 1) % ring.length]
  return z > 0 === q > 0 ? [] : [{ i, s: x + ((p - x) * z) / (z - q) }]
})

/** The corners of a ring between two cuts. Only pieces that begin or end between the player and the sound stand in the way. */
function piecesInWay(ring, found, length) {
  const isInWay = ({ s }) => s > 0 && s < length
  return found.flatMap((cut, k) => {
    const next = found[(k + 1) % found.length]
    if (!isInWay(cut) && !isInWay(next)) return []
    const count = (next.i - cut.i + ring.length) % ring.length
    return Array.from({ length: count }, (_, n) => ring[(cut.i + 1 + n) % ring.length])
  })
}

/** The detour around the houses on one side, +1 or -1. The string takes in every house that it would go through, for example the next ones of a row. */
function wayAround(corners, others, length, side) {
  const ends = [[0, 0], [length, 0]]
  const on = (points) => points.filter(([, z]) => z * side > 0).map(([x, z]) => [x, z * side])
  const points = [...ends, ...on(corners)]
  let left = others.map((ring) => ring.map(([x, z]) => [x, z * side]))
  for (;;) {
    const string = stringAround(points)
    const more = detour(string, ends)
    if (more >= FAR) return FAR
    const legs = legsOf(string).filter(([p, q]) => p[1] > 0 || q[1] > 0)
    const met = left.filter((ring) => legs.some((leg) => goesThrough(leg, ring)))
    if (!met.length) return more
    left = left.filter((ring) => !met.includes(ring))
    points.push(...met.flat().filter(([, z]) => z > 0))
  }
}

/** The part of `at` that is within reach of the ear. */
function nearPart(ear, at) {
  const share = Math.min(1, REACH / Math.hypot(at.x - ear.x, at.z - ear.z))
  return { x: ear.x + (at.x - ear.x) * share, y: ear.y + (at.y - ear.y) * share, z: ear.z + (at.z - ear.z) * share }
}

/**
 * How much the houses cover a sound, from 0 to 1. Sound bends around corners and over roofs, so the shortest detour counts.
 * It grows from 0 at the corner, and no step is heard there. `houses` are { rings, top }, and `ear` and `at` are { x, y, z }.
 */
export function coverOf(houses, ear, at) {
  const end = nearPart(ear, at)
  const length = Math.hypot(end.x - ear.x, end.z - ear.z)
  if (length < 1) return 0
  const dir = [(end.x - ear.x) / length, (end.z - ear.z) / length]
  const turn = ([x, z]) => [(x - ear.x) * dir[0] + (z - ear.z) * dir[1], (z - ear.z) * dir[0] - (x - ear.x) * dir[1]]
  const height = (s) => ear.y + ((end.y - ear.y) * s) / length
  const [corners, others, roofs] = [[], [], []]
  for (const { rings, top } of houses) {
    // The room around the player or around the sound is not a wall between them.
    if (rings.some((ring) => inside(ring, ear.x, ear.z) || inside(ring, at.x, at.z))) continue
    for (const ring of rings) {
      const turned = ring.map(turn)
      const found = cuts(turned)
      const above = found.filter(({ s }) => s > 0 && s < length && top > height(s))
      if (above.length) {
        corners.push(...piecesInWay(turned, found, length))
        roofs.push(...above.map(({ s }) => [s, top]))
      } else if (top > Math.max(ear.y, end.y)) others.push(turned)
    }
  }
  if (!roofs.length) return 0
  const line = [[0, ear.y], [length, end.y]]
  const least = Math.min(detour(stringAround([...line, ...roofs]), line), wayAround(corners, others, length, 1), wayAround(corners, others, length, -1), FAR)
  return (least / (least + HALF)) * ((FAR + HALF) / FAR)
}

/** The houses of the city as walls for the sounds near the player. */
export class Walls {
  #houses = new WeakMap()
  /** The last results by the square of the sound: { cover, until }. */
  #known = new Map()

  constructor(city) {
    this.city = city
  }

  /** The ear with `cover(at)`, how much the houses cover a sound at { x, y, z }. */
  around(ear, t) {
    for (const [key, { until }] of this.#known) if (until <= t) this.#known.delete(key)
    return { ...ear, cover: (at) => {
      const key = [at.x, at.y, at.z].map((v) => Math.round(v / CELL)).join()
      if (!this.#known.has(key)) this.#known.set(key, { cover: coverOf(this.#between(ear, at), ear, at), until: t + HOLDS })
      return this.#known.get(key).cover
    } }
  }

  #between(ear, at) {
    const end = nearPart(ear, at)
    return this.city.buildingLookup.near(boxOf([[ear.x, ear.z], [end.x, end.z]], BESIDE)).filter(isHouse).map((b) => this.#wallsOf(b))
  }

  #wallsOf(building) {
    if (!this.#houses.has(building)) this.#houses.set(building, { rings: building.solid ?? [building.ring], top: this.city.roofTop(building) })
    return this.#houses.get(building)
  }
}

/** A landmark can also have plots without a house: squares, canopies and beds. */
const isHouse = ({ landmark, kind, base }) => !landmark || kind !== undefined || base !== undefined
