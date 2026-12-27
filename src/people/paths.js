import { distanceToSegment } from '../geo/polygon.js'
import { rng } from '../random.js'
import { due, restOf } from '../render/rare.js'
import { pointOn } from './network.js'
import { Strollers, neighbours } from './strollers.js'

/** People further away than this leave the pool. */
export const FADE_RANGE = 170
const SPAWN_RANGE = 160
/** Nobody appears in sight nearer than this. Farther away people are almost transparent, see FADE in levels.js. */
const VISIBLE_RANGE = 152
const NEAREST_SPAWN = 20
const JUMP = 40
/** After a jump, people come in this many frames, because all of them at once would make one frame late. */
const FILLING = 8
/** Nobody appears on a street or this near to its kerb, in metres. */
const ON_STREET = 1
// Metres of path per person at a busyness of 1, so that a place with few paths does not get a crowd.
const ROOM = 20

/**
 * People who walk on the streets around the player.
 * `paths` is a list of walkable pieces with `crowd`, their busyness, or `network` is a graph of them that can change.
 * `cast` chooses a character for a place. `isReady(x, z)` tells whether the paths around a place are there.
 * People whom the player does not see move once in `rare` seconds, see render/rare.js. Nobody moves where `isStill(x, z)` is true, or goes there.
 */
export class PathPool {
  people = []
  #reached = []
  #reachedFrom = null
  #version = -1
  #last = null
  #arriving = false
  /** Frames in which people can still appear in sight after a jump. */
  filling = 0

  constructor({ paths, network, walk, cast, limit = 150, isReady = () => true, random = rng(1224), rare = 0, isStill = () => false }) {
    Object.assign(this, { cast, limit, isReady, random, rare, isStill, strollers: new Strollers({ paths, network, walk, random }) })
  }

  /** True after a jump, until the paths of the new place are there. */
  get arriving() {
    return this.#arriving
  }

  /** `sees(x, y, z)` tells whether the player could see a person there. `others` are people that this pool does not move. */
  update(dt, player, sees, others = []) {
    const far = !this.#last || Math.hypot(player.x - this.#last.x, player.z - this.#last.z) > JUMP
    if (far) Object.assign(this, { people: [] }).#arriving = true
    this.#last = { x: player.x, z: player.z }
    this.people = this.people.filter((p) => Math.hypot(p.x - player.x, p.z - player.z) < FADE_RANGE)
    /** The player came here at once and has not seen the place yet, so people can appear in sight. */
    this.jumped = this.#arriving && this.isReady(player.x, player.z)
    if (this.jumped) Object.assign(this, { filling: FILLING + 1 }).#arriving = false
    this.filling = this.#arriving ? 0 : Math.max(0, this.filling - 1)
    if (!this.#arriving) this.#fill(player, this.filling ? () => false : sees, others, this.filling > 0)
    const moving = this.people.filter((p) => !this.isStill(p.x, p.z))
    if (!moving.length) return
    const near = neighbours([...this.people, ...others])
    for (const p of moving) {
      const time = due(p, dt, restOf(p, this.rare))
      if (time === null) continue
      const { x, z } = p
      this.strollers.step(p, time, player, near(p))
      if (this.isStill(p.x, p.z)) this.strollers.turnRound(p, x, z)
    }
  }

  #fill(player, sees, others, atOnce) {
    const { version } = this.strollers.network
    if (!this.#reachedFrom || version !== this.#version || Math.hypot(player.x - this.#reachedFrom.x, player.z - this.#reachedFrom.z) > 25) this.#reach(player)
    const total = this.#reached.at(-1)?.until ?? 0
    const wanted = Math.min(this.limit, Math.floor(total / ROOM))
    // The last of these frames brings everybody who is still missing.
    const now = atOnce ? Math.min(wanted, this.people.length + Math.ceil((wanted - this.people.length) / this.filling)) : wanted
    for (let tries = atOnce ? wanted * 6 : 8; tries > 0 && this.people.length < now; tries--) {
      const at = this.random() * total
      const { edge } = this.#reached.find((r) => r.until >= at)
      const s = this.random() * edge.length
      const spot = pointOn(edge, s)
      if (this.strollers.road?.along(edge).some(({ from, to }) => s > from - ON_STREET && s < to + ON_STREET)) continue
      if (Math.hypot(spot.x - player.x, spot.z - player.z) > SPAWN_RANGE) continue
      const isHidden = ({ x, y, z }) => {
        const distance = Math.hypot(x - player.x, z - player.z)
        return distance <= SPAWN_RANGE && distance >= (atOnce ? 2 : NEAREST_SPAWN) && (distance >= VISIBLE_RANGE || !sees(x, y, z))
      }
      // The choice of a person takes much longer than this first test.
      if (!isHidden(this.strollers.placeOn(edge, s))) continue
      const person = this.strollers.create(this.cast.choose(spot), edge, s)
      if (!isHidden(person)) continue
      if ([...this.people, ...others].some((q) => Math.hypot(q.x - person.x, q.z - person.z) < 1.2)) continue
      this.people.push(person)
    }
  }

  /** Lists the edges in range with a running total of length times busyness. */
  #reach({ x, z }) {
    this.#reachedFrom = { x, z }
    this.#version = this.strollers.network.version
    this.#reached = []
    let until = 0
    for (const edge of this.strollers.network.edges) {
      const { box } = edge
      if (x < box[0] - SPAWN_RANGE || x > box[1] + SPAWN_RANGE || z < box[2] - SPAWN_RANGE || z > box[3] + SPAWN_RANGE) continue
      if (!edge.line.some((p, i) => i && distanceToSegment(x, z, edge.line[i - 1], p) < SPAWN_RANGE)) continue
      until += edge.length * edge.crowd
      this.#reached.push({ edge, until })
    }
  }
}
