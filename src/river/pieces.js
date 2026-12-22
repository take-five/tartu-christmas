const LONGEST = 16
/** Half the width of an opening in a railing. */
const GATE = 1.35

/** Railing that belongs to each part of a quay: [{ from, to, kind }] in metres along the edge. */
function railsOf({ quay, line }) {
  let from = 0
  return quay.rails.map(({ until, kind }) => {
    const part = { from, to: until ? line.project(...until).s : line.length, kind }
    from = part.to
    return part
  })
}

/**
 * All quays in short straight pieces, so that each one belongs to one tile:
 * { x, z, line, quay, s0, s1, kind }. `kind` is the railing, or null in an opening and beyond the ends.
 */
export function quayPieces(banks) {
  return banks.lines.flatMap((entry) => {
    const { quay, line } = entry
    const rails = railsOf(entry)
    const gates = (quay.gates ?? []).map((g) => line.project(...g).s).map((s) => [s - GATE, s + GATE])
    const cuts = [line.segments.flatMap((g) => [g.start, g.start + g.length]), rails.map((r) => r.to), gates.flat()].flat().toSorted((a, b) => a - b)
    return cuts.slice(1).flatMap((end, i) => {
      const start = cuts[i]
      if (end - start < 0.01) return []
      const count = Math.ceil((end - start) / LONGEST)
      return Array.from({ length: count }, (_, k) => {
        const [s0, s1] = [k, k + 1].map((v) => start + ((end - start) * v) / count)
        const s = (s0 + s1) / 2
        const open = s < 0 || s > line.length || gates.some(([a, b]) => s > a && s < b)
        const { x, z } = line.at(s)
        return { x, z, line, quay, s0, s1, kind: open ? null : rails.find((r) => s < r.to).kind }
      })
    })
  })
}

/** The lamps that stand behind the promenades. */
export function quayLamps(banks) {
  return banks.lines.flatMap(({ quay, line }) => (quay.lamps ?? []).flatMap(({ from, to, every, inland }) => {
    const [a, b] = [from, to].map((p) => line.project(...p).s)
    const count = Math.round((b - a) / every)
    return Array.from({ length: count + 1 }, (_, i) => line.at(a + ((b - a) * i) / count, inland))
  }))
}
