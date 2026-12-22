import { distanceToSegment } from '../geo/polygon.js'
import { rng } from '../random.js'
import { pointOn } from './network.js'
import { Strollers, neighbours } from './strollers.js'

/** People further away than this leave the pool. */
export const FADE_RANGE = 170
const SPAWN_RANGE = 160
const VISIBLE_RANGE = 120
const NEAREST_SPAWN = 20
const JUMP = 40
// Metres of path per person at a busyness of 1, so that a place with few paths does not get a crowd.
const ROOM = 20

/**
 * People who walk on the streets around the player.
 * `paths` is a list of walkable pieces with `crowd`, their busyness. `cast` chooses a character for a place.
 */
export class PathPool {
  people = []
  #reached = []
  #reachedFrom = null
  #last = null

  constructor({ paths, walk, cast, limit = 150, random = rng(1224) }) {
    Object.assign(this, { cast, limit, random, strollers: new Strollers({ paths, walk, random }) })
  }

  /** `sees(x, y, z)` tells whether the player could see a person there. `others` are people that this pool does not move. */
  update(dt, player, sees, others = []) {
    /** The player came here at once and has not seen the place yet. */
    const jumped = this.jumped = !this.#last || Math.hypot(player.x - this.#last.x, player.z - this.#last.z) > JUMP
    this.#last = { x: player.x, z: player.z }
    this.people = jumped ? [] : this.people.filter((p) => Math.hypot(p.x - player.x, p.z - player.z) < FADE_RANGE)
    this.#fill(player, jumped ? () => false : sees, others, jumped)
    const near = neighbours([...this.people, ...others])
    for (const p of this.people) this.strollers.step(p, dt, player, near(p))
  }

  #fill(player, sees, others, atOnce) {
    if (!this.#reachedFrom || Math.hypot(player.x - this.#reachedFrom.x, player.z - this.#reachedFrom.z) > 25) this.#reach(player)
    const total = this.#reached.at(-1)?.until ?? 0
    const wanted = Math.min(this.limit, Math.floor(total / ROOM))
    for (let tries = atOnce ? wanted * 6 : 8; tries > 0 && this.people.length < wanted; tries--) {
      const at = this.random() * total
      const { edge } = this.#reached.find((r) => r.until >= at)
      const s = this.random() * edge.length
      const spot = pointOn(edge, s)
      if (Math.hypot(spot.x - player.x, spot.z - player.z) > SPAWN_RANGE) continue
      const person = this.strollers.create(this.cast.choose(spot), edge, s)
      const distance = Math.hypot(person.x - player.x, person.z - player.z)
      if (distance > SPAWN_RANGE || distance < (atOnce ? 2 : NEAREST_SPAWN)) continue
      if (distance < VISIBLE_RANGE && sees(person.x, person.y, person.z)) continue
      if ([...this.people, ...others].some((q) => Math.hypot(q.x - person.x, q.z - person.z) < 1.2)) continue
      this.people.push(person)
    }
  }

  /** Lists the edges in range with a running total of length times busyness. */
  #reach({ x, z }) {
    this.#reachedFrom = { x, z }
    this.#reached = []
    let until = 0
    for (const edge of this.strollers.network.edges) {
      if (!edge.line.some((p, i) => i && distanceToSegment(x, z, edge.line[i - 1], p) < SPAWN_RANGE)) continue
      until += edge.length * edge.crowd
      this.#reached.push({ edge, until })
    }
  }
}
