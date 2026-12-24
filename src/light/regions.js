/**
 * Joins squares of a grid to a few rectangles [i0, k0, i1, k1], with the ends left out. Each slot is i + across * k.
 * Some graphics drivers take long for many small uploads.
 */
export function regionsOf(slots, across) {
  const columns = Map.groupBy([...new Set(slots)].sort((a, b) => a - b), (slot) => slot % across)
  const regions = []
  for (const [i, column] of [...columns].sort(([a], [b]) => a - b)) {
    const runs = []
    for (const slot of column) {
      const k = Math.floor(slot / across)
      if (runs.at(-1)?.[1] === k) runs.at(-1)[1]++
      else runs.push([k, k + 1])
    }
    for (const [k0, k1] of runs) {
      const beside = regions.find((r) => r[2] === i && r[1] === k0 && r[3] === k1)
      if (beside) beside[2]++
      else regions.push([i, k0, i + 1, k1])
    }
  }
  return regions
}
