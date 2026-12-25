import { Lookup, boxOf } from '../../../src/geo/Lookup.js'
import { closestOnSegment } from '../../../src/geo/polygon.js'
import { evenly } from '../../../src/traffic/Line.js'
import { laneOffset } from '../../../src/traffic/Streets.js'

/** Metres between the middles of the two inner lanes. Two lorries that meet need 2.8 m. */
const ROOM = 3
/** Half of a wide car, in metres. */
const HALF = 1
/** The cosine of the angle between two halves of one street. */
const AGAINST = -0.8
/** A lane moves to the side by one metre in this many metres, so that nobody has to brake for it. */
const TAPER = 12
/** Halves that only meet at a junction are apart after this many metres. */
const END = 15

const unit = ([ax, az], [bx, bz]) => {
  const size = Math.hypot(bx - ax, bz - az) || 1
  return [(bx - ax) / size, (bz - az) / size]
}
/** From the line of a street to its left lane. */
const reachOf = (e) => -laneOffset(e, 1, e.there - 1)
/** The most that the lanes of a street can move before cars drive beside its asphalt. */
const spareOf = (e) => Math.max(0, e.width / 2 - reachOf(e) - HALF)

/**
 * The lines of the two halves of a street, moved apart where the map has them so close that their inner lanes overlap.
 * Cars of both directions met there and nobody could drive on. Returns a line for each street.
 */
export function partHalves(edges) {
  const halves = new Lookup()
  for (const e of edges) if (!e.back && !e.round) e.line.slice(1).forEach((b, i) => halves.add({ e, a: e.line[i], b, dir: unit(e.line[i], b) }, boxOf([e.line[i], b])))
  return edges.map((e) => {
    if (e.back || e.round) return e.line
    const points = evenly(e.line)
    const dirs = points.map((_, i) => unit(points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]))
    const shift = points.map(([x, z], i) => {
      const [dx, dz] = dirs[i]
      return Math.max(0, ...halves.at(x, z, 12).map((o) => {
        if (o.e === e || o.dir[0] * dx + o.dir[1] * dz > AGAINST) return 0
        const [px, pz] = closestOnSegment(x, z, o.a, o.b)
        const [along, right] = [(px - x) * dx + (pz - z) * dz, (pz - z) * dx - (px - x) * dz]
        // Where the other line is on the right side, the two are no halves of one street.
        if (Math.abs(along) > 2 || right > 1) return 0
        const missing = reachOf(e) + reachOf(o.e) + ROOM + right
        return Math.min(spareOf(e), Math.max(missing / 2, missing - spareOf(o.e)))
      }))
    })
    const end = Math.min(END, Math.floor(points.length / 3))
    if (!shift[end]) shift.fill(0, 0, end)
    if (!shift.at(-1 - end)) shift.fill(0, -end)
    if (!shift.some((s) => s > 0)) return e.line
    for (let i = 1; i < shift.length; i++) shift[i] = Math.max(shift[i], shift[i - 1] - 1 / TAPER)
    for (let i = shift.length - 2; i >= 0; i--) shift[i] = Math.max(shift[i], shift[i + 1] - 1 / TAPER)
    return points.map(([x, z], i) => [x - dirs[i][1] * shift[i], z + dirs[i][0] * shift[i]])
  })
}
