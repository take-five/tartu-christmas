/**
 * The characters without a coat and a hat, for people in a room. Each one has its own file and is in memory only while somebody is dressed like
 * that. `twins` maps the id of a character to the same person indoors, `load(twin)` gets its file, and `remove(twin)` frees its memory.
 */
export class Wardrobe {
  #wearers = new Map()
  #loading = new Map()

  constructor({ twins, load, remove }) {
    Object.assign(this, { twins, load, remove })
  }

  /** The same person indoors, or null. It can be drawn when `isReady` is true. */
  take({ id }) {
    const twin = this.twins.get(id)
    if (!twin) return null
    this.#wearers.set(twin, (this.#wearers.get(twin) ?? 0) + 1)
    if (!this.#loading.has(twin)) this.#loading.set(twin, this.#bring(twin))
    return twin
  }

  /** Somebody with this character has left the room or has put the coat on. */
  giveBack(twin) {
    this.#wearers.set(twin, this.#wearers.get(twin) - 1)
    this.#tidy(twin)
  }

  async #bring(twin) {
    try {
      await this.load(twin)
      twin.isReady = true
      this.#tidy(twin)
    } catch (error) {
      console.warn('Somebody indoors is missing:', error)
    }
  }

  #tidy(twin) {
    if (this.#wearers.get(twin) || !twin.isReady) return
    twin.isReady = false
    this.#loading.delete(twin)
    this.remove(twin)
  }
}
