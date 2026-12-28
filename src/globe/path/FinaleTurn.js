/** The player has to be quiet for this many seconds before the turn starts. It waits for that at most so long, and then there is no turn. */
const [QUIET, WAITS] = [1.5, 4]
/** The mean speed of the view in radians per second, the shortest and the longest part of the turn, and the stop between two parts, in seconds. */
const [PACE, SHORT, LONG, STOP] = [0.5, 2.4, 6, 1.2]
/** Metres per second and metres: a player who is faster walks, and one who is suddenly somewhere else has used the menu. */
const [WALKS, JUMPS] = [0.3, 0.5]
const smooth = (t) => t * t * (3 - 2 * t)
const around = (a) => Math.atan2(Math.sin(a), Math.cos(a))

/** Turns the view slowly to what the finale shows, once. Every touch of the player ends it, and the view stays where it is then. */
export class FinaleTurn {
  #start = null
  #clock = 0
  /** The parts of the turn: { yaw, pitch, long }, with the angles still to go from the part before. */
  #parts = null
  #at = null

  /** `touches` is as in Touches.js, viewsFrom(player) gives a list of { yaw, pitch }, and isFree() tells whether the player stands or flies in the open. isCalm() is true for a player who asks for less motion, and then there is no turn. */
  constructor(walker, { touches, viewsFrom, isFree = () => true, isCalm = () => false }) {
    Object.assign(this, { walker, touches, viewsFrom, isFree, isCalm })
  }

  /** The turn starts in so many seconds. */
  begin(seconds) {
    this.stop()
    if (!this.isCalm()) this.#start = seconds
  }

  stop() {
    this.#start = this.#parts = null
    this.#clock = 0
  }

  get isTurning() {
    return this.#parts !== null
  }

  get #isStill() {
    const { held, push, speed, seat } = this.walker
    return !held.size && !push && !seat && Math.hypot(speed.x, speed.z) < WALKS && this.isFree()
  }

  update(dt) {
    if (this.#start === null) return
    this.#clock += dt
    if (!this.#parts) return this.#wait()
    const { walker, touches } = this
    const isMoved = Math.hypot(walker.x - this.#at[0], walker.z - this.#at[1]) > JUMPS
    if (touches.quiet < this.#clock || !this.#isStill || isMoved) return this.stop()
    this.#turn(this.#clock - dt, this.#clock)
  }

  #wait() {
    const late = this.#clock - this.#start
    if (late > WAITS) return this.stop()
    if (late < 0 || this.touches.quiet < QUIET || !this.#isStill) return
    const { walker } = this
    let last = walker
    let from = 0
    const parts = this.viewsFrom(walker).map(({ yaw, pitch }) => {
      const [left, up] = [around(yaw - last.yaw), pitch - last.pitch]
      const part = { yaw: left, pitch: up, from, long: Math.min(LONG, Math.max(SHORT, Math.hypot(left, up) / PACE)) }
      last = { yaw, pitch }
      from += part.long + STOP
      return part
    })
    if (!parts.length) return this.stop()
    this.#parts = parts
    this.#at = [walker.x, walker.z]
    this.#clock = 0
  }

  /** Adds only the way of this step, so a small movement of the mouse is not lost and nothing jumps. */
  #turn(before, now) {
    const { walker } = this
    const share = (t, { from, long }) => smooth(Math.min(1, Math.max(0, (t - from) / long)))
    for (const part of this.#parts) {
      const step = share(now, part) - share(before, part)
      walker.yaw += part.yaw * step
      walker.pitch += part.pitch * step
    }
    const { from, long } = this.#parts.at(-1)
    if (now >= from + long) this.stop()
  }
}
