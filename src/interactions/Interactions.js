/** Offers count in front of the player within 60 degrees to each side. Closer than the second number, in metres, the direction does not count. */
const [AHEAD, TOUCH] = [Math.cos(Math.PI / 3), 0.6]

/**
 * Collects what the player can do here. An offer is { x, z, reach, text, act() }, with `reach` in metres, and `text` without the key,
 * for example 'have a photo with Santa'. The page shows one line, 'E: have a photo with Santa', and E or a click on it calls act().
 *
 *   const remove = interactions.add(offer)                         // its fields can change until remove() is called
 *   const remove = interactions.add(() => (isReady ? [offer] : []))  // the list is read in each frame
 *
 * A bus with open doors beside the player comes first, because it leaves soon. There are no offers beside it, in a flight or in a seat.
 * `walker` is the player, and `isTaken()` tells whether something else uses the key now.
 */
export class Interactions {
  #sources = new Set()
  /** The offer that the page shows, or null. */
  current = null

  constructor({ walker, isTaken = () => false }) {
    Object.assign(this, { walker, isTaken })
  }

  add(source) {
    // The same offer can be added twice, and each call removes only its own.
    const entry = { list: typeof source === 'function' ? source : () => [source] }
    this.#sources.add(entry)
    return () => this.#sources.delete(entry)
  }

  /** Call in each frame after the player has moved. */
  update() {
    this.current = this.#find()
  }

  /** Accepts the offer of this moment. Returns whether there was one. */
  act() {
    // Something can have changed since the last frame.
    this.update()
    const offer = this.current
    if (!offer) return false
    offer.act()
    this.update()
    return true
  }

  #find() {
    const { x, z, yaw, free, seat } = this.walker
    if (free || seat || this.isTaken()) return null
    let best = null
    let least = Infinity
    for (const { list } of this.#sources) {
      for (const offer of list()) {
        const [dx, dz] = [offer.x - x, offer.z - z]
        const away = Math.hypot(dx, dz)
        const ahead = -dx * Math.sin(yaw) - dz * Math.cos(yaw)
        if (away > offer.reach || away >= least || (away > TOUCH && ahead < away * AHEAD)) continue
        ;[best, least] = [offer, away]
      }
    }
    return best
  }
}
