/** The part of the roof edges between s0 and s1. Pieces that only touch this stretch don't count. */
const cutTops = (tops, s0, s1) => tops.filter((t) => Math.min(t.s1, s1) - Math.max(t.s0, s0) > 0.15).map(({ s0: a, s1: b, y0, y1 }) => {
  const at = (s) => y0 + ((y1 - y0) * (s - a)) / (b - a)
  const [from, to] = [Math.max(a, s0), Math.min(b, s1)]
  return { s0: from, s1: to, y0: at(from), y1: at(to) }
})

/**
 * The parts of a described wall from left to right: { front, from, to, s0, s1, out, eave, tops }. A wall without parts is
 * one part. `s` grows from the right end of the wall, and `from` and `to` are metres from its left end. `usual` is the
 * eave of a wall without measured roof edges.
 */
export function wallParts(front, { length, tops = [], usual }) {
  const parts = front.parts ?? [{ ...front, from: 0, to: length }]
  return parts.map((part, i) => {
    // The length in a file is rounded.
    const [from, to] = [part.from, i === parts.length - 1 ? length : part.to]
    const [s0, s1] = [length - to, length - from]
    const own = cutTops(tops, s0, s1)
    const low = Math.min(...own.flatMap((t) => [t.y0, t.y1]))
    return { front: part, from, to, s0, s1, out: part.out ?? 0, eave: part.eave ?? (low < Infinity ? low : usual), tops: own }
  })
}
