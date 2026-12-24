const ease = (t) => t * t * (3 - 2 * t)
const EYE = 1.68

/** Leads the player to a place, and turns the view to a point. Both take some moments, so that the player sees where they are. */
export class Step {
  #t = 0

  constructor(walker, { x, z }, { x: tx, y: ty, z: tz }, seconds = 0.9) {
    Object.assign(this, { walker, to: { x, z }, seconds, from: { x: walker.x, z: walker.z, yaw: walker.yaw, pitch: walker.pitch } })
    const floor = walker.world.city.terrain.walk(x, z, walker.floor)
    const yaw = Math.atan2(x - tx, z - tz)
    // The shorter way round.
    this.to.yaw = this.from.yaw + Math.atan2(Math.sin(yaw - walker.yaw), Math.cos(yaw - walker.yaw))
    this.to.pitch = Math.atan2(ty - floor - EYE + (walker.crouch ?? 0), Math.hypot(tx - x, tz - z))
  }

  get isDone() {
    return this.#t === 1
  }

  /** Returns true at the end. */
  update(dt) {
    const { walker, from, to } = this
    this.#t = Math.min(1, this.#t + dt / this.seconds)
    for (const key of ['x', 'z', 'yaw', 'pitch']) walker[key] = from[key] + (to[key] - from[key]) * ease(this.#t)
    walker.speed = { x: 0, z: 0 }
    walker.floor = walker.world.city.terrain.walk(walker.x, walker.z, walker.floor)
    return this.isDone
  }
}
