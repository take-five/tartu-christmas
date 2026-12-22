import { playOne } from './Channel.js'

/** Above this speed, in m/s, the player runs. */
const RUNS = 3.4
/** Without this much way since the last step the player stands at a wall. */
const MOVED = 0.2
const LOUDNESS = { snow: 0.34, paving: 0.3, wood: 0.34 }
/** The eyes are lowest at this phase of the walk, and then a foot meets the ground. */
const LOWEST = (3 * Math.PI) / 2

/** Tells when a foot meets the ground. */
export class Gait {
  count = null
  x = 0
  z = 0

  /** Returns 0 for no step, or the speed of the step in m/s. Call it once per frame. */
  step({ stride, speed, x, z, free, seat }) {
    const count = Math.floor((stride * 2 - LOWEST) / (Math.PI * 2))
    const isNew = this.count !== null && count !== this.count
    this.count = count
    if (!isNew || free || seat) return 0
    const v = Math.hypot(speed.x, speed.z)
    // The camera swings too fast for the feet of a runner, so a run has one step for two swings.
    if (v > RUNS && count % 2) return 0
    const way = Math.hypot(x - this.x, z - this.z)
    Object.assign(this, { x, z })
    return way > MOVED ? v : 0
  }
}

/** The footsteps of the player. */
export class Steps {
  gait = new Gait()
  foot = 1
  last = -1

  constructor({ context, sounds, near }) {
    Object.assign(this, { context, sounds, output: near })
  }

  /** `under(x, z, floor)` names the ground. */
  update(walker, under, random = Math.random) {
    const speed = this.gait.step(walker)
    if (!speed) return
    const kind = under(walker.x, walker.z, walker.floor)
    const sound = this.sounds.get(kind)
    // The same recording twice in a row sounds like a machine.
    this.last = (this.last + 1 + Math.floor(random() * (sound.row.count - 1))) % sound.row.count
    this.foot = -this.foot
    const force = speed > RUNS ? 1.35 : 0.6 + 0.4 * Math.min(1, speed / 1.9)
    playOne(this.context, sound, this.last, this.output, { gain: LOUDNESS[kind] * force * (0.85 + 0.3 * random()), rate: 0.94 + 0.12 * random(), pan: 0.1 * this.foot })
  }
}
