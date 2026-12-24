const at = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? null

/** The middle value, and the one that 1 of 20 values exceeds. Both are null without values. */
export function spread(values) {
  const sorted = [...values].sort((a, b) => a - b)
  return { middle: at(sorted, 0.5), slow: at(sorted, 0.95) }
}

/** The late pictures of the last minute, because a walk to the next part of the city is over before somebody can read a number. */
export class LastMinute {
  #gaps = []

  /** `rate` is how many pictures per second the page wants. One missed refresh at 60 Hz makes a picture late. A gap of more than one second is a pause. */
  add(now, gap, rate) {
    if (gap < 1000) this.#gaps.push({ now, gap, isLate: gap > 1250 / rate })
    while (this.#gaps[0]?.now < now - 60_000) this.#gaps.shift()
  }

  get late() {
    return this.#gaps.filter(({ isLate }) => isLate).length
  }

  get longest() {
    return this.#gaps.reduce((most, { gap }) => Math.max(most, gap), 0)
  }
}

/** `gaps` are the times between pictures in milliseconds. */
export const perSecond = (gaps) => (gaps.length ? (1000 * gaps.length) / gaps.reduce((a, b) => a + b, 0) : null)

export const shown = (value, digits = 1) => (value === null || value === undefined ? '-' : value.toFixed(digits))
export const thousands = (value) => `${Math.round(value / 1000)}k`
