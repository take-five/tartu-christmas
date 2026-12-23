/** The finger is this far from the start of its touch, in points of the screen, for the full walking speed. */
export const REACH = 56
const [DEAD, RUN] = [0.12, 1.4]
/** The part of the screen, from the left, where a finger walks. */
const LEFT = 0.4

/** Follows each finger on the picture. The first one on the left side walks, and all others look around. */
export class Fingers {
  /** The finger that walks: { id, from, at }, or null. */
  stick = null
  #looks = new Map()

  down(id, x, y, width, canWalk = true) {
    if (canWalk && !this.stick && x < width * LEFT) this.stick = { id, from: [x, y], at: [x, y] }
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
