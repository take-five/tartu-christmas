import { linger } from '../people/linger.js'
import { advance, play } from '../people/playback.js'
import { turn } from '../people/turn.js'

/** Seconds that people keep one pose when they have several. */
const KEEPS = [5, 11]
/** Seconds that a standing scene lasts. It ends later when the player can see it. */
const LASTS = [150, 300]

/** A place for a standing scene as a route for Scenes: its metres are seconds, and all of them are at one point. `spot` is { at: [x, z], heading }. */
export function stay({ at: [x, z], heading }, random, lasts = random.range(...LASTS)) {
  const line = { length: lasts, at: () => ({ x, z }), crossings: [] }
  return { points: [{ x, z }], length: line.length, spot: { x, z, heading }, forGroup: () => line }
}

/**
 * People who stay at one place. A member stands at `at`, metres to the right and forward as the scene looks, and looks along `faces`, radians
 * to the left of that. `poses` are clips that the person changes. `room` lists more places that others walk around, for example between a camera
 * and the people in front of it. `story` makes an object with update(dt, player) and `offers`, for a scene in which the player takes part.
 * `piece` is the music of a story, see music/Performance.js. With `isBusy` it keeps the scene for some time, and `things` are more obstacles for the player.
 */
export class StandingGroup {
  s = 0

  constructor({ members, room = [], story, piece }, { spot, length }, { walk, random, s = 0, world }) {
    Object.assign(this, { members, spot, length, walk, random, s, piece })
    for (const p of members) {
      Object.assign(p, this.place(p.at), { facing: spot.heading + (p.faces ?? 0), changes: random() * KEEPS[1], group: this })
      p.heading = p.facing
      p.y = p.floor = walk(p.x, p.z, 1e3)
    }
    const [scale, width] = [1, 1]
    this.bodies = [...members, ...room.map((at) => ({ ...this.place(at), heading: spot.heading, scale, width, group: this }))]
    this.story = story?.(this, world)
  }

  /** A place in the world from metres to the right and forward. */
  place([right, ahead]) {
    const { x, z, heading } = this.spot
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
    return { x: x + ahead * sin - right * cos, z: z + ahead * cos + right * sin }
  }

  get isDone() {
    return this.s >= this.length && !this.story?.isBusy
  }

  get offers() {
    return this.story?.offers ?? []
  }

  update(dt, { player }) {
    this.s += dt
    this.story?.update(dt, player)
    for (const p of this.members) {
      if (p.poses && (p.changes -= dt) < 0) Object.assign(p, { changes: this.random.range(...KEEPS), pose: this.random.pick(p.poses) })
      turn(p, p.facing, dt)
      if (p.pose) play(p.motion, p.pose, { isCalm: Boolean(p.poses) })
      else linger(p, 'idle', dt)
      advance(p.motion, p.character.clips, dt, 0)
    }
  }
}
