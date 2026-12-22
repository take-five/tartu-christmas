const above = (o) => o.y + o.h + (o.arch ? o.w / 2 : 0)
const SIDES = [
  { low: 'y0', high: 'y1', from: (o) => o.y, to: above },
  { low: 's0', high: 's1', from: (o) => o.s - o.w / 2, to: (o) => o.s + o.w / 2 },
]

/** Openings that no straight line in this direction can part, as groups with a gap between them. */
function groups(openings, { from, to }) {
  const out = []
  for (const o of openings.toSorted((a, b) => from(a) - from(b))) {
    const last = out.at(-1)
    if (last && from(o) < last.end - 1e-6) {
      last.openings.push(o)
      last.end = Math.max(last.end, to(o))
    } else out.push({ openings: [o], start: from(o), end: to(o) })
  }
  return out
}

/**
 * Cuts a wall into rectangles with one opening each: { s0, s1, y0, y1, o }. Rows come first, because the windows
 * of a storey then share their cuts, which needs the fewest triangles. Returns null when straight cuts cannot part the openings.
 */
export function cells(box, openings) {
  if (openings.length < 2) return [{ ...box, o: openings[0] }]
  for (const side of SIDES) {
    const parts = groups(openings, side)
    if (parts.length < 2) continue
    const cuts = parts.slice(1).map((p, i) => (parts[i].end + p.start) / 2)
    const cut = parts.map((p, i) => cells({ ...box, [side.low]: cuts[i - 1] ?? box[side.low], [side.high]: cuts[i] ?? box[side.high] }, p.openings))
    return cut.includes(null) ? null : cut.flat()
  }
  return null
}
