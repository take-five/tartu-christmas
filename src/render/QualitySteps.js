/** Pictures are counted in windows of this length, in milliseconds. */
const WINDOW = 3000
/** After a change the first pictures do not count, because new pictures of another size take time themselves. */
const SETTLE = 2000
/** A picture is late when it comes this many milliseconds after its time. One missed refresh at 120 Hz takes 8.3 ms. */
const LATE = 8
/** This share of the pictures may be late. New parts of the city delay single pictures. */
const SHARE = 0.2
const SLOW_RATE = 30
/** Below this many pictures per second the page is hard to use. This is clear after a short window, and the cheapest step follows at once. */
const HOPELESS_RATE = 15
const HOPELESS_WINDOW = 1000
/** Loading takes 1 or 2 seconds. After this many milliseconds without a break it is a part of the normal work. */
const LOADING = 8000
/** After a longer gap the page was hidden. */
const PAUSE = 1000
/** The first try of a higher step comes after this time. A try that fails doubles the time until the next one. */
const PATIENCE = 30_000
/** A step up has failed when pictures are late again this soon after it. */
const TRIAL = 20_000

/** Chooses one of `steps`, from the best to the cheapest, by the times of the pictures. */
export class QualitySteps {
  #at = 0
  #last = null
  #from = null
  #count = 0
  #late = 0
  #slow = 0
  #hopeless = 0
  #goodSince = null
  #loadingSince = null
  #patience = PATIENCE
  #raisedAt = -Infinity

  constructor(steps) {
    this.steps = steps
  }

  get current() {
    return this.steps[this.#at]
  }

  /**
   * Call before each picture. `rate` is how many pictures per second the page wants now. While a new part of the city `isLoading`, late
   * pictures do not count, because a change of the sharpness would be one more thing to see. Returns true when the step has changed.
   */
  update(now, rate, isLoading = false) {
    const gap = now - this.#last
    const isFirst = this.#last === null || gap > PAUSE || rate !== this.rate
    this.#last = now
    this.rate = rate
    if (isFirst) this.#restart(now)
    if (isFirst || now < this.#from) return false
    if (!isLoading) this.#loadingSince = null
    else {
      this.#loadingSince ??= now
      if (now - this.#loadingSince < LOADING) {
        // The window is longer by the time of this picture.
        this.#from += gap
        return false
      }
    }
    this.#count++
    if (gap > 1000 / rate + LATE) this.#late++
    if (gap > 1000 / SLOW_RATE + LATE) this.#slow++
    if (gap > 1000 / HOPELESS_RATE + LATE) this.#hopeless++
    const isHopeless = this.#hopeless > this.#count / 2
    if (now - this.#from < (isHopeless ? HOPELESS_WINDOW : WINDOW)) return false
    const next = this.#judge(now, rate, isHopeless)
    this.#clear(now)
    if (next === this.#at) return false
    this.#at = next
    this.#restart(now)
    return true
  }

  #clear(from) {
    this.#from = from
    this.#count = this.#late = this.#slow = this.#hopeless = 0
  }

  #restart(now) {
    this.#clear(now + SETTLE)
    this.#goodSince = null
  }

  #judge(now, rate, isHopeless) {
    const { steps } = this
    if (this.#late > this.#count * SHARE) {
      this.#goodSince = null
      if (now - this.#raisedAt < TRIAL) this.#patience *= 2
      this.#raisedAt = -Infinity
      if (isHopeless) return steps.length - 1
      // A device far below 60 pictures does not try every step on the way.
      const calm = steps.findIndex((step) => step.rate <= SLOW_RATE)
      return this.#slow > this.#count / 2 && calm > this.#at ? calm : Math.min(this.#at + 1, steps.length - 1)
    }
    // Pictures in time at a low rate, for example while nobody uses the page, tell nothing about a higher one.
    if (rate < this.current.rate) return this.#at
    this.#goodSince ??= now
    if (this.#at === 0 || now - this.#goodSince < this.#patience) return this.#at
    this.#raisedAt = now
    return this.#at - 1
  }
}
