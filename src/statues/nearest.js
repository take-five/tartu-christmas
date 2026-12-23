/** A statue gets its details at this distance, and keeps them a little longer so that they do not flicker. */
const REACH = 32
const KEEP = 36
/** The detailed figures in one picture. A couple of figures is the most that stand together. */
const TRIANGLES = 45_000
const COUNT = 3

/**
 * The figures that need details, nearest first. `sizeOf(name)` is the number of triangles, or undefined while it is unknown.
 * `shown` has those of the last picture.
 */
export function nearestFigures(figures, { x, z }, sizeOf, shown = new Set()) {
  const far = (f) => Math.hypot(f.matrix[12] - x, f.matrix[14] - z)
  const list = figures.map((figure) => ({ figure, d: far(figure) }))
    .filter(({ figure, d }) => d < (shown.has(figure) ? KEEP : REACH)).sort((a, b) => a.d - b.d)
  let left = TRIANGLES
  return list.slice(0, COUNT).map(({ figure }) => figure).filter(({ name }) => {
    const size = sizeOf(name) ?? 0
    if (size > left) return false
    left -= size
    return true
  })
}
