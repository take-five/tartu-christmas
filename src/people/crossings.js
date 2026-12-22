import { distanceToSegment } from '../geo/polygon.js'
import { KERB, pointOn } from './network.js'

const STEP = 0.5
/** A path that goes along a street does not cross it. This is the cosine of the angle between them. */
const ALONG = 0.8
/** People cross both halves of a street at once when the island between them is narrower than this, or when one light is for both, in metres. */
const [ISLAND, LIT_ISLAND] = [1.6, 12]
/** Some paths for people come to their crossing along the street. They are on the street when they are this far from its kerb, in metres. */
const INSIDE = 1
/** A longer way inside a street is a pavement that the map has a little beside its place, in metres. */
const LONGEST = 40
/** A path that only touches the edge of a street does not cross it, in metres. */
const SHORTEST = 1.5
/** The map has the lights of a crossing at most this far from the path. */
const NEAR = 7

const direction = (a, b) => {
  const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[0] - a[0]) / size, (b[1] - a[1]) / size]
}

/** Finds where the paths of people lead over the streets of the cars. */
export class Crossings {
  #known = new WeakMap()

  /** `streets` is the list of the street network, and `plans` has the crossings with lights. */
  constructor(streets, plans) {
    this.streets = streets
    this.lit = plans.flatMap(({ walks }, plan) => walks.map(([x, z, angle, , stage]) => ({ x: x / 10, z: z / 10, dx: Math.cos(angle / 100), dz: Math.sin(angle / 100), gate: { plan, stage } })))
  }

  /**
   * The crossings on a walkable piece, in the order of its line: { from, to, length, parts, gate, isMarked }. `from` and `to` are distances
   * along the piece, `parts` the lines of the streets there, and `gate` is { plan, stage } for a crossing with lights.
   */
  along(edge) {
    if (!this.#known.has(edge)) this.#known.set(edge, this.#find(edge))
    return this.#known.get(edge)
  }

  #find(edge) {
    const parts = this.#partsNear(edge)
    if (!parts.length) return []
    const found = []
    const isMarked = !KERB.has(edge.kind)
    const count = Math.max(1, Math.ceil(edge.length / STEP))
    for (let i = 0; i <= count; i++) {
      const s = (edge.length * i) / count
      const p = pointOn(edge, s)
      const on = parts.filter(({ a, b, half, dir }) => {
        const isAcross = Math.abs(dir[0] * p.dx + dir[1] * p.dz) < ALONG
        return (isAcross || isMarked) && distanceToSegment(p.x, p.z, a, b) < half - (isAcross ? 0 : INSIDE)
      })
      if (!on.length) continue
      const gate = this.#lightAt(p, on)
      const last = found.at(-1)
      const isSame = last && last.gate?.plan === gate?.plan && last.gate?.stage === gate?.stage
      if (last && s - last.to < (isSame && gate ? LIT_ISLAND : isSame ? ISLAND : STEP * 1.5)) {
        last.to = s
        last.gate ??= gate
        for (const part of on) last.parts.add(part)
      } else found.push({ from: s, to: s, gate, parts: new Set(on) })
    }
    return found.map(({ from, to, gate, parts: set }) => {
      const list = [...set]
      // A path can end in the middle of a street, where it meets other paths.
      const isOpen = from === 0 || to === edge.length
      return { from, to, gate, parts: list, length: Math.max(to - from, isOpen ? Math.max(...list.map((p) => p.half)) * 2 : 0), isMarked }
    }).filter(({ from, to }) => to - from < LONGEST && (to - from > SHORTEST || from === 0 || to === edge.length))
  }

  #partsNear({ box }) {
    const [x0, x1, z0, z1] = box
    const isNear = (b, reach) => b[0] - reach < x1 && b[1] + reach > x0 && b[2] - reach < z1 && b[3] + reach > z0
    return this.streets.filter((s) => isNear(s.box, s.width / 2)).flatMap(({ points, width }) => points.slice(1).map((b, i) => ({ a: points[i], b, half: width / 2, dir: direction(points[i], b) }))
      .filter(({ a, b, half }) => isNear([Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])], half)))
  }

  #lightAt({ x, z }, parts) {
    let best = { away: NEAR, gate: null }
    for (const { a, b, dir } of parts) for (const w of this.lit) {
      if (Math.abs(w.dx * dir[0] + w.dz * dir[1]) < ALONG || distanceToSegment(w.x, w.z, a, b) > 1) continue
      // Along the street, and not across it.
      const away = Math.abs((x - w.x) * dir[0] + (z - w.z) * dir[1])
      if (away < best.away && Math.hypot(x - w.x, z - w.z) < NEAR * 2) best = { away, gate: w.gate }
    }
    return best.gate
  }
}

/** Metres from a place to the kerb of a crossing. The number is negative on the street. */
export const gapTo = ({ parts }, x, z) => Math.min(...parts.map(({ a, b, half }) => distanceToSegment(x, z, a, b) - half))
