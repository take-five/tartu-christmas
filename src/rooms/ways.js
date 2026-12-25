import { away, round } from './near.js'

/** Places on the floor are this far from each other, and a person keeps this distance from furniture and walls, in metres. */
const [CELL, BODY] = [0.15, 0.26]
const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

/**
 * Ways between the furniture of a room with four straight walls. `colliders` are its obstacles. The result is find(from, to, others), a list
 * of places [u, v] after `from`. A seat is not a free place, so the way to it ends beside it. `others` are obstacles of this moment. Without a way the result is null.
 */
export function waysIn({ plan, frame }, colliders) {
  const [us, vs] = [0, 1].map((k) => plan.map((p) => p[k]))
  const [u0, v0] = [Math.min(...us) + BODY, Math.min(...vs) + BODY]
  const [columns, rows] = [Math.floor((Math.max(...us) - BODY - u0) / CELL) + 1, Math.floor((Math.max(...vs) - BODY - v0) / CELL) + 1]
  const shapes = colliders.map(round)
  const isFree = (u, v, among) => {
    const [x, z] = frame.at(u, v)
    return among.every((shape) => away(shape, x, z) >= BODY)
  }
  const placeOf = (cell) => [u0 + (cell % columns) * CELL, v0 + Math.floor(cell / columns) * CELL]
  const always = Array.from({ length: columns * rows }, (_, cell) => isFree(...placeOf(cell), shapes))
  const nearest = (free, [u, v]) => {
    let best = { gap: 1 }
    free.forEach((isOpen, cell) => {
      const [a, b] = placeOf(cell)
      const gap = Math.hypot(a - u, b - v)
      if (isOpen && gap < best.gap) best = { gap, cell }
    })
    return best.cell
  }
  const isStraight = (a, b, among) => {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL / 2))
    return Array.from({ length: steps }, (_, i) => i / steps).every((t) => isFree(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, among))
  }
  return (from, to, others = []) => {
    const more = others.map(round)
    const among = [...shapes, ...more]
    const free = more.length ? always.map((isOpen, cell) => isOpen && isFree(...placeOf(cell), more)) : always
    const [start, end] = [nearest(free, from), nearest(free, to)]
    if (start === undefined || end === undefined) return null
    // The search runs from the end, so that each place knows the next one.
    const next = new Map([[end, null]])
    const queue = [end]
    for (const cell of queue) {
      if (cell === start) break
      const [i, k] = [cell % columns, Math.floor(cell / columns)]
      for (const [di, dk] of BESIDE) {
        const [a, b] = [i + di, k + dk]
        const other = b * columns + a
        if (a < 0 || a >= columns || b < 0 || b >= rows || !free[other] || next.has(other)) continue
        next.set(other, cell)
        queue.push(other)
      }
    }
    if (!next.has(start)) return null
    const cells = []
    for (let cell = start; cell !== null; cell = next.get(cell)) cells.push(placeOf(cell))
    // Without the corners that nobody needs.
    const way = [cells[0]]
    for (let i = 1; i < cells.length; i++) if (i === cells.length - 1 || !isStraight(way.at(-1), cells[i + 1], among)) way.push(cells[i])
    return way
  }
}
