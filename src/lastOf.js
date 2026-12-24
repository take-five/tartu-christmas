/** Runs a generator to its end at once, and gives what it returns. */
export function lastOf(steps) {
  for (;;) {
    const { done, value } = steps.next()
    if (done) return value
  }
}
