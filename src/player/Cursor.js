/** Seconds without movement after which a click asks for the cursor again, and after which a pause is written down. */
const [LOST, PAUSE] = [3, 2]
const MOST_EVENTS = 200

/**
 * The cursor that is locked to the picture, and a record of the last events for a report about lost control.
 * A lock can stay while no movement arrives. A new request alone does not help then, because a browser ignores it
 * while the same element has the lock. A click therefore ends such a lock first.
 */
export class Cursor {
  /** The time in milliseconds when the browser freed the cursor, or null. */
  lostAt = null
  /** True after the window or the frame lost the keyboard. */
  isBlurred = false
  #events = []
  #movedAt = 0
  /** Movement events with the size 0 since the last real movement. */
  #empty = 0
  #renews = false
  #hadLock = false

  constructor(element, held, page = globalThis, now = () => performance.now()) {
    Object.assign(this, { element, held, page, now })
    // Chrome sends these three events to the document only.
    page.document.addEventListener('pointerlockchange', () => this.#changed())
    page.document.addEventListener('pointerlockerror', () => {
      this.#note('refused')
      if (this.#hadLock) this.lostAt = this.now()
    })
    page.document.addEventListener('visibilitychange', () => this.#note(page.document.visibilityState))
    for (const type of ['blur', 'focus']) {
      page.addEventListener(type, () => {
        this.isBlurred = type === 'blur'
        this.#note(type)
      })
    }
  }

  get isLocked() {
    return this.page.document.pointerLockElement === this.element
  }

  /** Call for each click on the picture. */
  press() {
    if (!this.isLocked) return this.#request()
    if (this.#still() < LOST) return
    this.#note('renew')
    this.#renews = true
    this.page.document.exitPointerLock()
  }

  /** Call for each movement while the cursor is locked. */
  moved(dx, dy) {
    if (!dx && !dy) return void this.#empty++
    if (this.#still() >= PAUSE) this.#note('moves again')
    this.#rest()
  }

  /** What the player can send: `copy(tartu.controls())` in the console. */
  report() {
    return { agent: globalThis.navigator?.userAgent, framed: this.page.top !== this.page.self, now: this.#state('now'), events: [...this.#events] }
  }

  #request() {
    // Pointer lock can be refused inside an embedded page. Dragging works without it.
    Promise.resolve(this.element.requestPointerLock?.()).catch(() => {})
  }

  #changed() {
    const { isLocked } = this
    this.#note(isLocked ? 'lock' : 'unlock')
    this.lostAt = isLocked || this.#renews ? null : this.now()
    if (isLocked) {
      this.#hadLock = true
      this.#rest()
    } else if (this.#renews) this.#request()
    this.#renews = false
  }

  #rest() {
    this.#movedAt = this.now()
    this.#empty = 0
  }

  #still() {
    return (this.now() - this.#movedAt) / 1000
  }

  #state(type) {
    const round = (seconds) => Math.round(seconds * 10) / 10
    return { at: round(this.now() / 1000), type, still: round(this.#still()), empty: this.#empty, locked: this.isLocked, focus: this.page.document.hasFocus(), held: [...this.held] }
  }

  #note(type) {
    this.#events.push(this.#state(type))
    if (this.#events.length > MOST_EVENTS) this.#events.shift()
  }
}
