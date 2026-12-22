import { PAVING_NAMES } from './kinds.js'

const middle = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]

/**
 * Straight pieces of a strip beside a line, from `from` to `to` metres to its right. Each piece is { a, b, w0, w1 }
 * with half its width at both ends. Pieces overlap at a bend, because there would be a gap on its outer side.
 */
export function stripPieces(line, from, to) {
  const edges = line.slice(1).map((b, i) => {
    const a = line[i]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    return { a, b, d: [(b[0] - a[0]) / length, (b[1] - a[1]) / length] }
  })
  const far = Math.max(Math.abs(from), Math.abs(to))
  const extra = (p, q) => (p && q ? far * Math.tan(Math.acos(Math.min(1, p.d[0] * q.d[0] + p.d[1] * q.d[1])) / 2) : 0)
  const off = (from + to) / 2
  return edges.map((e, i) => {
    const [dx, dz] = e.d
    const at = ([x, z], along) => [x - dz * off + dx * along, z + dx * off + dz * along]
    const w = (to - from) / 2
    return { a: at(e.a, -extra(edges[i - 1], e)), b: at(e.b, extra(e, edges[i + 1])), w0: w, w1: w }
  })
}

/** A piece from four corners. The stones lie across the way from the side a-d to the side b-c. */
export function cornerPiece([a, b, c, d]) {
  const [start, end] = [middle(a, d), middle(b, c)]
  const length = Math.hypot(end[0] - start[0], end[1] - start[1])
  const n = [-(end[1] - start[1]) / length, (end[0] - start[0]) / length]
  const half = (p, q) => Math.abs((p[0] - q[0]) * n[0] + (p[1] - q[1]) * n[1]) / 2
  return { a: start, b: end, w0: half(a, d), w1: half(b, c) }
}

/** All paving of the described streets. A later piece lies over an earlier one. */
export const pavingOf = (streets) => streets.flatMap(({ lines, paving = [] }) => paving.flatMap(({ line, from, to, corners, kind }) => (
  (corners ? [cornerPiece(corners)] : stripPieces(lines[line], from, to)).map((piece) => ({ ...piece, kind: PAVING_NAMES.indexOf(kind) }))
)))

/** The parts of the described streets that are free of snow: { a, b, w0, bare }. */
export const sweptOf = (streets) => streets.flatMap(({ lines, swept = [] }) => swept.flatMap(({ line, from, to, bare }) => stripPieces(lines[line], from, to).map((piece) => ({ ...piece, bare }))))
