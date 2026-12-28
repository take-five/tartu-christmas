/** A mouse that lies on a table can report small movements. It has to move this many points of the screen within this many seconds. */
const [MOVES, WITHIN] = [12, 0.5]

/** Remembers when the player last touched the keys, the mouse or the screen on purpose. A key that stays down repeats itself, and that is no new touch. */
export class Touches {
  #last = -Infinity
  #moved = 0
  #since = -Infinity

  /** `now()` gives seconds. */
  constructor(target = globalThis, now = () => performance.now() / 1000) {
    this.now = now
    const note = () => { this.#last = now() }
    target.addEventListener('keydown', (e) => { if (!e.repeat) note() })
    target.addEventListener('pointerdown', note)
    target.addEventListener('pointermove', ({ movementX = 0, movementY = 0 }) => {
      if (now() - this.#since > WITHIN) [this.#since, this.#moved] = [now(), 0]
      this.#moved += Math.hypot(movementX, movementY)
      if (this.#moved > MOVES) note()
    })
  }

  /** The seconds since the last touch. */
  get quiet() {
    return this.now() - this.#last
  }
}
