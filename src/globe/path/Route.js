import { Line } from './Line.js'

/** A player this far behind a sleeping place, in metres of the way, has passed it, and one this close to a place wants it. Between the two nothing changes. */
const [PASSED, WANTS] = [25, 12]
/** Within this many metres of the way the player follows it. */
const FOLLOWS = 40
/** A player who starts so many metres before the end of the part before still comes from there. */
const EARLY = 15

/** All parts of the way as one line, and the metres { from, to } of each part along it, by its id. */
export function joinWays(ways) {
  const points = []
  const parts = {}
  let from = 0
  for (const [id, part] of Object.entries(ways)) {
    const to = from + new Line(part).length
    parts[id] = { from, to }
    points.push(...part.slice(points.length ? 1 : 0))
    from = to
  }
  return { line: new Line(points), parts }
}

/**
 * Chooses the sleeping place to which the bird, the beam and the lanterns lead: the next one along the way, or the nearest one behind when
 * nothing sleeps ahead. It stays the same until it wakes, until the player has passed it, or until the player is at another one.
 */
export class Route {
  target = null
  /** The way to the target: the numbers [first, last] of its parts and the direction, 1 or -1. It is a new object for each new target. */
  leg = null
  /** Whether the player comes to the target from the place before it, so that the directions of its line are correct. */
  isNext = false

  /** `places` has the foot { x, z } of each stage by its id. */
  constructor(ways, places) {
    this.places = places
    Object.assign(this, joinWays(ways))
    this.ids = Object.keys(ways)
  }

  /** `asleep` are the stages that sleep, in the order of the way. `woken` is the one that the player woke last, or null. */
  update({ x, z }, asleep, woken) {
    const { target } = this
    const { along, away } = this.line.nearest(x, z, target ? this.#endOf(target) : 0)
    const near = asleep.find(({ id }) => Math.hypot(x - this.places[id].x, z - this.places[id].z) < WANTS)
    const next = (from) => asleep.find((stage) => this.#endOf(stage) > from) ?? asleep.at(-1) ?? null
    if (near) this.#lead(near, along)
    else if (!asleep.includes(target)) this.#lead(...(woken ? [next(this.#endOf(woken)), this.#endOf(woken)] : [next(along), along]))
    else if (away < FOLLOWS && along > this.#endOf(target) + PASSED) this.#lead(next(along), along)
    this.isNext = this.target !== null && this.#isNext(asleep, along, away)
  }

  #endOf({ id }) {
    return this.parts[id].to
  }

  #isNext(asleep, along, away) {
    const { id } = this.target
    const before = this.ids[this.ids.indexOf(id) - 1]
    const { from, to } = this.parts[id]
    return along < to && along > from - EARLY && away < FOLLOWS && !asleep.some((stage) => stage.id === before)
  }

  #lead(target, along) {
    if (target === this.target) return
    this.target = target
    if (!target) return void (this.leg = null)
    const goal = this.ids.indexOf(target.id)
    // At the end of a part the way ahead begins with the next one.
    const isAhead = this.#endOf(target) > along
    const own = this.ids.findIndex((id) => (isAhead ? this.parts[id].to > along + 0.1 : this.parts[id].to >= along - 0.1))
    this.leg = isAhead ? { parts: [Math.min(own, goal), goal], way: 1 } : { parts: [Math.min(goal + 1, this.ids.length - 1), own < 0 ? this.ids.length - 1 : own], way: -1 }
  }
}
