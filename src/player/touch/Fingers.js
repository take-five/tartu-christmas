/** The finger is this far from the start of its touch, in points of the screen, for the full walking speed. */
export const REACH = 56
const [DEAD, RUN] = [0.12, 1.4]
/** A thumb can miss the ring of the wheel by this part of its size and still walk. */
const MISS = 1.5

/** Follows each finger on the picture. The first one on the wheel walks, and all others look around. */
export class Fingers {
  /** The finger that walks: { id, from, at }, or null. */
  stick = null
  #looks = new Map()

  /** `wheel` is the middle of the wheel on the screen, or null while the player cannot walk. */
  down(id, x, y, wheel) {
    if (wheel && !this.stick && Math.hypot(x - wheel[0], y - wheel[1]) < REACH * MISS) this.stick = { id, from: [x, y], at: [x, y] }
    else this.#looks.set(id, [x, y])
  }

  /** Returns how far a finger that looks has moved, or null. */
  move(id, x, y) {
    if (this.stick?.id === id) this.stick.at = [x, y]
    const last = this.#looks.get(id)
    if (!last) return null
    this.#looks.set(id, [x, y])
    return [x - last[0], y - last[1]]
  }

  up(id) {
    if (this.stick?.id === id) this.stick = null
    this.#looks.delete(id)
  }

  clear() {
    this.stick = null
    this.#looks.clear()
  }

  /** Steps to the right and ahead, together at most 1, or null without a finger on the stick. */
  get push() {
    if (!this.stick) return null
    const [x, y, size] = this.#pull()
    if (size < DEAD) return [0, 0]
    return [x / Math.max(1, size), y / Math.max(1, size)]
  }

  get runs() {
    return Boolean(this.stick) && this.#pull()[2] >= RUN
  }

  #pull() {
    const { from, at } = this.stick
    const [x, y] = [(at[0] - from[0]) / REACH, (from[1] - at[1]) / REACH]
    return [x, y, Math.hypot(x, y)]
  }
}
