// Long work as generators, which stop often enough that the page can draw a picture in between.

/** Items in one piece of work. The first run of a function is several times slower than the later ones. */
const COUNT = 15

/** Runs a generator to its end at once, and gives what it returns. */
export function lastOf(steps) {
  for (;;) {
    const { done, value } = steps.next()
    if (done) return value
  }
}

/** Calls `visit` for each item. */
export function* each(items, visit) {
  let i = 0
  for (const item of items) {
    visit(item)
    if (++i % COUNT === 0) yield
  }
}

/** Returns a list of what `make` gives for each item. */
export function* mapped(items, make) {
  const out = []
  yield* each(items, (item) => out.push(make(item)))
  return out
}
