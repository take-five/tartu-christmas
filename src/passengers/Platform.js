import { closestOnSegment } from '../geo/polygon.js'
import { advance, createMotion, play } from '../people/playback.js'
import { turn } from '../people/turn.js'
import { stepTo } from './moves.js'

/** Seconds until somebody else comes to a stop that has fewer people than it could have. */
const NEXT = [4, 16]
/** People who pass this near to the way into a stop can go there to wait, in metres. */
const PASSING = 2.6
/** People make room for the player. */
const PLAYER = 0.7
/** Paths near the point where people leave a stop. */
const JOIN = 14
const CLIMB = 10
/** People on the way keep this distance from the others, in metres. */
const SPACE = 0.55

/**
 * The people who wait at one bus stop. `platform` is { id, crowd, slots, out } from the path files, with `ahead`,
 * the heading of the street.
 * A person who waits has `stand` { slot, goal, then }: `goal` is a point on the way, and `then` runs when they are there.
 */
export class Platform {
  people = new Set()

  constructor(platform, { walk, random }) {
    Object.assign(this, platform, { walk, random })
    this.want = Math.min(this.slots.length, Math.round(platform.crowd * random.range(1.4, 3.2) + random.range(-0.3, 1)))
    this.next = random.range(...NEXT)
  }

  get x() {
    return this.slots[0][0]
  }

  get z() {
    return this.slots[0][1]
  }

  get free() {
    const taken = new Set([...this.people].map((p) => p.stand.slot))
    return this.slots.filter((s) => !taken.has(s))
  }

  /** The free place that is farthest from the others, because people in Estonia keep their distance. */
  get quietest() {
    const { free } = this
    const taken = [...this.people].flatMap((p) => (p.stand.slot ? [p.stand.slot] : []))
    if (!taken.length) return this.random.pick(free)
    const room = ([x, z]) => Math.min(...taken.map((q) => Math.hypot(q[0] - x, q[1] - z)))
    return free.reduce((best, slot) => (room(slot) > room(best) ? slot : best))
  }

  get waiting() {
    return [...this.people].filter((p) => !p.stand.goal)
  }

  /** Puts a new person on a place at once. */
  put(who, slot, facing) {
    const [x, z] = slot
    const floor = this.walk(x, z, this.walk(x, z, -1e3) + 0.4)
    const person = { ...who, motion: createMotion(who.acts.idle, this.random() * 5), x, z, y: floor, floor, heading: facing, stand: { slot, facing, goal: null } }
    this.people.add(person)
    return person
  }

  /** Somebody who is here already walks to a place. */
  take(person, slot, facing) {
    person.stand = { slot, facing, goal: { x: slot[0], z: slot[1] } }
    person.waits = false
    this.people.add(person)
  }

  /** Sends a person somewhere. `then` runs in every frame from the arrival until the person has a new goal. */
  send(person, goal, then) {
    Object.assign(person.stand, { goal, then })
  }

  update(dt, t, player) {
    for (const p of [...this.people]) {
      const { stand } = p
      const from = { x: p.x, z: p.z }
      const pace = (p.character.clips[p.acts.walk].speed || 1.2) * p.scale
      if (stand.goal) {
        if (stepTo(p, stand.goal, pace, dt)) {
          if (stand.then) stand.then(p)
          else stand.goal = null
        }
      } else if (Math.hypot(p.x - stand.slot[0], p.z - stand.slot[1]) > 0.25 && Math.hypot(player.x - stand.slot[0], player.z - stand.slot[1]) > PLAYER + 0.4) {
        stand.goal = { x: stand.slot[0], z: stand.slot[1] }
        stand.then = null
      } else turn(p, stand.facing + 0.5 * Math.sin(t * 0.13 + stand.slot[0]) * Math.sin(t * 0.05 + stand.slot[1]), dt * 0.4)
      if (stand.goal) this.#giveRoom(p, dt)
      const gap = Math.hypot(p.x - player.x, p.z - player.z)
      if (gap < PLAYER) {
        const step = Math.min(PLAYER - gap, 3 * dt)
        p.x += ((p.x - player.x) / (gap || 1)) * step
        p.z += ((p.z - player.z) / (gap || 1)) * step
      }
      if (!p.stand) continue
      p.floor = this.walk(p.x, p.z, p.floor)
      p.y += (p.floor - p.y) * Math.min(1, CLIMB * dt)
      const moved = Math.hypot(p.x - from.x, p.z - from.z)
      play(p.motion, p.acts[moved > 0.15 * dt ? 'walk' : 'idle'])
      advance(p.motion, p.character.clips, dt, moved / p.scale)
    }
  }

  #giveRoom(p, dt) {
    for (const q of this.people) {
      const gap = Math.hypot(p.x - q.x, p.z - q.z)
      if (q === p || gap > SPACE || gap < 0.01) continue
      const step = Math.min(SPACE - gap, dt) / gap
      p.x += (p.x - q.x) * step
      p.z += (p.z - q.z) * step
    }
  }

  /** Whether another person should come now. */
  isShort(dt) {
    if (this.people.size >= this.want || !this.free.length) return false
    this.next -= dt
    return this.next < 0
  }

  came() {
    this.next = this.random.range(...NEXT)
  }

  /** Somebody of `people` who passes the way into the stop. */
  passing(people) {
    const [x, z] = this.out
    return people.find((p) => !p.partner && !p.street && Math.hypot(p.x - x, p.z - z) < PASSING)
  }

  /** Where people from the stop join the paths: { edge, s, dir }, or null. */
  join(network) {
    if (this.version === network.version) return this.joined
    this.version = network.version
    const [x, z] = this.out
    let best = { away: JOIN }
    for (const edge of network.edges) {
      const { box, line, along } = edge
      if (x < box[0] - JOIN || x > box[1] + JOIN || z < box[2] - JOIN || z > box[3] + JOIN) continue
      for (let i = 1; i < line.length; i++) {
        const [px, pz] = closestOnSegment(x, z, line[i - 1], line[i])
        const away = Math.hypot(px - x, pz - z)
        if (away >= best.away) continue
        const side = (z - pz) * (line[i][0] - line[i - 1][0]) - (x - px) * (line[i][1] - line[i - 1][1])
        best = { away, edge, s: along[i - 1] + Math.hypot(px - line[i - 1][0], pz - line[i - 1][1]), side: away > 0.5 ? Math.sign(side) : 0 }
      }
    }
    this.joined = best.edge ? best : null
    return this.joined
  }
}
