import { END, PARTS, ballsAt } from './plan.js'

/** The family looks at the finished snowman for this long, in seconds. They stay longer when the player can see them. */
const LOOKS = 90
/** Nobody walks or rolls a ball nearer to the player than this, in metres. They look this many seconds ahead. */
const [ROOM, AHEAD] = [0.75, 0.7]
/** Seconds until somebody who has to wait stands still. */
const HALT = 0.3
/** Seconds between two looks around, when the snowman is ready. */
const CHANGES = [4, 9]
const MOVING = 0.05

/**
 * A family that builds a snowman, as a group for Scenes. Where everybody is follows from one number, the seconds of work in `site.time`,
 * see plan.js. So the work goes on where it was when the player comes back, and it waits for a player who is in the way.
 */
export class Family {
  s = 0
  offers = []

  constructor({ members }, { spot }, { walk, random, world = {} }) {
    Object.assign(this, { members, spot, walk, random, snowmen: world.snowmen, site: world.snowmen?.find(spot) ?? { spot, time: 0 } })
    for (const p of members) Object.assign(p, { halt: 0, next: 0, group: this })
    // Others walk around the place of the snowman and around the family.
    this.bodies = [...members, { x: spot.x, z: spot.z, heading: 0, scale: 1, width: 1, group: this }]
    this.#pose(0, true)
  }

  /** What stays when the scene ends: the family finishes the snowman while nobody looks. */
  static end({ spot }, { snowmen }) {
    snowmen?.leave(spot)
  }

  get isDone() {
    return this.site.time > END + LOOKS
  }

  place([right, ahead]) {
    const { x, z, heading } = this.spot
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
    return { x: x + ahead * sin - right * cos, z: z + ahead * cos + right * sin }
  }

  update(dt, { player }) {
    // Before this the family was only a plan, and could still go to another place.
    if (!this.s) this.site = this.snowmen?.at(this.spot) ?? this.site
    this.s += dt
    this.isWaiting = this.site.time < END && this.#isInTheWay(player)
    if (!this.isWaiting) this.site.time += dt
    this.#pose(dt)
  }

  /** The player stands where somebody or a ball is about to be. */
  #isInTheWay(player) {
    const { time } = this.site
    const meets = (now, next) => {
      const [a, b] = [this.place(now), this.place(next)]
      if (Math.hypot(b.x - a.x, b.z - a.z) < MOVING) return false
      const away = Math.hypot(b.x - player.x, b.z - player.z)
      return away < ROOM && away < Math.hypot(a.x - player.x, a.z - player.z)
    }
    const [balls, later] = [ballsAt(time), ballsAt(time + AHEAD)]
    return this.members.some(({ part }) => meets(PARTS[part].when(time).at, PARTS[part].when(time + AHEAD).at)) || Object.keys(balls).some((ball) => meets(balls[ball].at, later[ball].at))
  }

  #pose(dt, isFirst = false) {
    const { site: { time }, spot } = this
    for (const p of this.members) {
      const { at, faces, clips, share, clocks, walks, rest } = PARTS[p.part].when(time)
      const before = { x: p.x, z: p.z }
      Object.assign(p, this.place(at))
      p.y = p.floor = this.walk(p.x, p.z, isFirst ? 1e3 : p.floor + 0.5)
      p.heading = spot.heading + faces
      p.speed = dt && !this.isWaiting ? Math.hypot(p.x - before.x, p.z - before.z) / dt : 0
      this.#show(p, { clips, share, clocks, walks }, rest, dt)
      if (time > END) this.#lookAround(p, dt)
    }
  }

  /** The clips of a person. A clip that walks goes with the way of the person, or the feet would slide. */
  #show(p, { clips, share, clocks, walks }, rest, dt) {
    const known = p.character.clips
    const at = (clip, seconds) => (((known[clip].speed ? (seconds * walks) / p.scale / known[clip].speed : seconds) % known[clip].duration) + known[clip].duration) % known[clip].duration
    const [from, clip] = clips
    Object.assign(p.motion, { from, clip, fromTime: at(from, clocks[0]), time: at(clip, clocks[1]), fade: share })
    p.halt = Math.max(0, Math.min(1, p.halt + ((this.isWaiting && rest ? 1 : -1) * dt) / HALT))
    if (!p.halt || !rest) return
    const main = share > 0.5 ? { from: clip, fromTime: p.motion.time } : { from, fromTime: p.motion.fromTime }
    Object.assign(p.motion, main, { clip: rest, time: at(rest, clocks[1]), fade: p.halt })
  }

  /** They have two ways to stand, and show one after the other. */
  #lookAround(p, dt) {
    if ((p.next -= dt) < 0) Object.assign(p, { next: this.random.range(...CHANGES), wants: this.random() < 0.5 ? 1 : 0 })
    p.shown = Math.max(0, Math.min(1, (p.shown ?? 0) + ((p.wants ? 1 : -1) * dt) / 0.6))
    const { duration } = p.character.clips.idle_b
    Object.assign(p.motion, { from: p.motion.clip, fromTime: p.motion.time, clip: 'idle_b', time: this.site.time % duration, fade: p.shown })
  }
}
