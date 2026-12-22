import { closestOnSegment, inside } from '../geo/polygon.js'
import { roadWidth } from './roads.js'

const VERGE = 0.5
const FENCE = 0.6

/**
 * The laser scan gives the top of each crown, which can be some metres away from the
 * trunk. Trunks on a street, on a path or in a fence move to the nearest free place beside it.
 */
export function placeTrunks({ trees, barriers, buildingLookup, roadLookup, terrain }) {
  const fences = barriers.map((b) => ({ line: b.line, clear: FENCE }))
  const linesAt = (x, z) => [
    ...roadLookup.at(x, z, 8).filter((r) => !r.area && !r.bridge && !r.tunnel).map((r) => ({ line: r.line, clear: roadWidth(r) / 2 + VERGE })),
    ...fences,
  ]
  const crossed = (x, z) => {
    for (const { line, clear } of linesAt(x, z)) for (let i = 1; i < line.length; i++) {
      const [cx, cz] = closestOnSegment(x, z, line[i - 1], line[i])
      const d = Math.hypot(x - cx, z - cz)
      if (d < clear - 1e-6) return { cx, cz, d, clear, a: line[i - 1], b: line[i] }
    }
  }
  const grows = (x, z) => terrain.bed(x, z) > terrain.level + 0.2 && !buildingLookup.at(x, z, 1).some((b) => inside(b.ring, x, z))
  return trees.flatMap(([x, z, ...rest]) => {
    // A crown over the river belongs to a tree on the bank. On a quay the tree stands behind the promenade.
    const edge = terrain.banks.at(x, z)
    if (edge?.built && edge.d < edge.width) ({ x, z } = edge.line.at(edge.s, edge.width + VERGE))
    // A step away from one path can end on another one.
    for (let step = 0; step < 5; step++) {
      const hit = crossed(x, z)
      if (!hit) return grows(x, z) ? [[x, z, ...rest]] : []
      const { cx, cz, d, clear, a, b } = hit
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const away = d > 1e-3 ? [(x - cx) / d, (z - cz) / d] : [(b[1] - a[1]) / length, (a[0] - b[0]) / length]
      ;[x, z] = [cx + away[0] * clear, cz + away[1] * clear]
    }
    return []
  })
}
