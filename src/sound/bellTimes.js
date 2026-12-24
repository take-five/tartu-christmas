// When the bell of Jaani kirik rings, in seconds since the start of the visit. The sound and the visitors of the church use the same times.

/** Seconds until the first strike, and from one ringing to the next. */
const [FIRST, EVERY] = [35, 240]
/** Strikes of one ringing, and the seconds between them. */
const [STRIKES, APART] = [7, 3.4]

/** The numbers of strikes that begin after `from` and not after `to`. */
export function strikesBetween(from, to) {
  const found = []
  for (let ringing = Math.max(0, Math.floor((from - FIRST) / EVERY)); FIRST + ringing * EVERY <= to; ringing++) {
    for (let k = 0; k < STRIKES; k++) {
      const at = FIRST + ringing * EVERY + k * APART
      if (at > from && at <= to) found.push(at)
    }
  }
  return found
}

/** The number of the ringing at a time, counted from 0, or null between two ringings. */
export function ringingAt(time) {
  const ringing = Math.floor((time - FIRST) / EVERY)
  return ringing >= 0 && time - FIRST - ringing * EVERY <= STRIKES * APART ? ringing : null
}

/** Seconds from a moment to the next ringing, or 0 while the bell rings. */
export function quietFor(time) {
  const since = (((time - FIRST) % EVERY) + EVERY) % EVERY
  if (time >= FIRST && since < STRIKES * APART) return 0
  return time < FIRST ? FIRST - time : EVERY - since
}
