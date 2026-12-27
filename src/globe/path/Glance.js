/** How fast the view turns, and the angle at which it has arrived, in radians. */
const [PACE, NEAR] = [2.6, 0.01]
const MOST = 2.2

/** Turns the view softly to what happens after a press, and then to the way. The first move of the player ends it. */
export class Glance {
  #goal = null
  #last = null

  constructor(walker) {
    this.walker = walker
  }

  /** `at` is the point [x, y, z] to look at. */
  to(at) {
    this.#goal = at
    this.#last = [this.walker.yaw, this.walker.pitch]
  }

  stop() {
    this.#goal = null
  }

  get isTurning() {
    return this.#goal !== null
  }

  update(dt) {
    const { walker } = this
    if (!this.#goal) return
    const [yaw, pitch] = this.#last
    if (walker.yaw !== yaw || walker.pitch !== pitch || walker.held.size || walker.push || walker.free || walker.seat) return this.stop()
    const [dx, dy, dz] = [this.#goal[0] - walker.x, this.#goal[1] - walker.y, this.#goal[2] - walker.z]
    const turn = Math.atan2(-dx, -dz) - yaw
    const [left, up] = [Math.atan2(Math.sin(turn), Math.cos(turn)), Math.atan2(dy, Math.hypot(dx, dz)) - pitch]
    if (Math.abs(left) < NEAR && Math.abs(up) < NEAR) return this.stop()
    const k = 1 - Math.exp(-dt * PACE)
    const step = (v) => Math.max(-MOST * dt, Math.min(MOST * dt, v * k))
    walker.yaw += step(left)
    walker.pitch += step(up)
    this.#last = [walker.yaw, walker.pitch]
  }
}
