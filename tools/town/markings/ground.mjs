import { ASPHALT, surfaceLayers, surfaceOf } from '../../../src/city/surfaces.js'
import { Lookup, boxOf } from '../../../src/geo/Lookup.js'
import { closestOnSegment, distanceToSegment, inside } from '../../../src/geo/polygon.js'

const STREETS = /^(trunk|primary|secondary|tertiary|unclassified|residential|living_street)/
/** Two streets are one when their middle lines are this near and have nearly the same direction. */
const [SAME, ALONG] = [0.8, 0.8]
/** The middle line of a street can move this far sideways where its width changes, in metres. */
const SIDEWAYS = 2
/** Streets with a smaller angle than about 18 degrees run side by side. */
const BESIDE = 0.95
/** Room between a marking and the asphalt of a crossing street. */
const EDGE = 0.3

/** Side of the squares for which the surfaces are kept, in metres. */
const SQUARE = 16

/** Places around a point, as far away as the snowy edge of a bridge is wide. */
const RIM = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * 0.6, Math.sin((i * Math.PI) / 4) * 0.6])

const covers = ({ ring, holes = [], line, width }, x, z) => (ring
  ? inside(ring, x, z) && !holes.some((h) => inside(h, x, z))
  : line.some((p, i) => i && distanceToSegment(x, z, line[i - 1], p) < width / 2))

const pairs = (list) => Array.from({ length: list.length / 2 }, (_, i) => [list[i * 2], list[i * 2 + 1]])

/** The streets of the map under the markings: which one is at a place, and where another one begins. */
export class Ground {
  constructor(edges, city, map) {
    this.city = city
    this.parts = new Lookup()
    this.byWay = new Map()
    this.squares = new Map()
    for (const edge of edges) {
      const line = pairs(edge.line)
      const tags = map.ways.get(edge.way)?.tags ?? {}
      const street = { ...edge, line, tags, isStreet: STREETS.test(edge.kind), isAsphalt: surfaceOf({ ...edge, line }) === ASPHALT, layer: edge.layer ?? 0 }
      if (!this.byWay.has(edge.way)) this.byWay.set(edge.way, [])
      this.byWay.get(edge.way).push(street)
      line.slice(1).forEach((b, i) => {
        const a = line[i]
        const size = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (size) this.parts.add({ street, a, b, dx: (b[0] - a[0]) / size, dz: (b[1] - a[1]) / size }, boxOf([a, b]))
      })
    }
  }

  near(x, z, reach) {
    return this.parts.at(x, z, reach).map((part) => {
      const [px, pz] = closestOnSegment(x, z, part.a, part.b)
      return { ...part, d: Math.hypot(px - x, pz - z) }
    }).filter((p) => p.d <= reach)
  }

  /** The street at a place in a direction: { x, z, dx, dz, streets, way }, the nearest street first. `way` is -1 against the line of the map. */
  spot(x, z, dx, dz) {
    const parts = this.near(x, z, SAME).filter((p) => p.street.isStreet && Math.abs(p.dx * dx + p.dz * dz) > ALONG).sort((p, q) => p.d - q.d)
    return { x, z, dx, dz, streets: parts.map((p) => p.street), way: parts[0] && Math.sign(parts[0].dx * dx + parts[0].dz * dz) }
  }

  /** True for the next edge of the same street, which has the same direction and nearly the same middle line. */
  #continues(part, { x, z, dx, dz }) {
    return Math.abs(part.dx * dx + part.dz * dz) > ALONG && Math.abs((x - part.a[0]) * part.dz - (z - part.a[1]) * part.dx) < SIDEWAYS
  }

  /** True where the ground of the page shows asphalt. */
  isAsphalt(x, z) {
    const [i, k] = [Math.floor(x / SQUARE), Math.floor(z / SQUARE)]
    const key = `${i},${k}`
    if (!this.squares.has(key)) this.squares.set(key, surfaceLayers(this.city, [i * SQUARE, (i + 1) * SQUARE, k * SQUARE, (k + 1) * SQUARE]))
    return this.squares.get(key).findLast((layer) => covers(layer, x, z))?.kind === ASPHALT
  }

  /** True when a place is no asphalt, or lies in a house or in the junction with another street than the one of `spot`. */
  isTaken(x, z, spot) {
    if (!this.isDeck(x, z, Boolean(spot.streets[0]?.bridge)) && !this.isAsphalt(x, z)) return true
    const layers = new Set(spot.streets.map((s) => s.layer))
    const own = Math.abs((x - spot.x) * spot.dz - (z - spot.z) * spot.dx)
    return this.near(x, z, 12).some((part) => {
      const { street, d } = part
      if (!street.isStreet || spot.streets.includes(street) || !layers.has(street.layer) || d >= street.width / 2 + EDGE || this.#continues(part, spot)) return false
      // Streets side by side share asphalt, and each has the half that is nearer to it.
      return d < own || Math.abs(part.dx * spot.dx + part.dz * spot.dz) < BESIDE
    }) || this.city.buildingLookup.at(x, z).some(({ ring }) => inside(ring, x, z))
  }

  /** True on a bridge of the page. `isBridge` is what the map says. */
  isDeck(x, z, isBridge) {
    const { ground, walk } = this.city.terrain
    const y = ground(x, z)
    return walk(x, z, isBridge ? 1e3 : y + 1) > y + 0.02
  }

  /** True where a bridge ends within the width of its snowy edge. */
  isAtRail(x, z) {
    const { walk } = this.city.terrain
    const y = walk(x, z, 1e3)
    return RIM.some(([dx, dz]) => walk(x + dx, z + dz, 1e3) < y - 0.3)
  }
}
