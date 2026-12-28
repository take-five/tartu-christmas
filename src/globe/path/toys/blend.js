/** Seconds of a change from one movement to another. */
const FADE = 0.22

const { max, min } = Math
/** From 0 to 1 with a soft start and a soft end. */
export const soft = (t) => { const k = max(0, min(1, t)); return k * k * (3 - 2 * k) }

/** Numbers and lists of numbers between two poses with the same names. */
function between(a, b, k) {
  if (typeof a === 'number') return a + (b - a) * k
  if (Array.isArray(a)) return a.map((v, i) => between(v, b[i], k))
  return Object.fromEntries(Object.keys(a).map((name) => [name, between(a[name], b[name], k)]))
}

/** Plays one movement after another. `moves` maps a name to a function that returns the pose at some seconds after its start. */
export class Blend {
  clock = 0
  #before = null
  #last = null

  constructor(moves, first) {
    Object.assign(this, { moves, name: first })
  }

  /** The pose after `dt` more seconds. `now` goes to the movement. A new name starts a movement from its first moment. */
  play(name, dt, now) {
    if (name !== this.name) {
      this.#before = this.#last
      Object.assign(this, { name, clock: 0 })
    } else this.clock += dt
    const pose = this.moves[name](this.clock, now)
    this.#last = this.#before && this.clock < FADE ? between(this.#before, pose, soft(this.clock / FADE)) : pose
    return this.#last
  }
}
