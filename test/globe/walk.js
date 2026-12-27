import { inside } from '../../src/geo/polygon.js'

const STEP = 2
const key = (x, z) => `${Math.round(x / STEP)},${Math.round(z / STEP)}`

/** Every place that a person reaches from `start` by the rules of the walker for slopes and drops, without posts and fences. */
export function reachable({ terrain, area, buildingLookup }, [x0, z0]) {
  const seen = new Map([[key(x0, z0), terrain.walk(x0, z0, 50)]])
  const queue = [[Math.round(x0 / STEP) * STEP, Math.round(z0 / STEP) * STEP, terrain.walk(x0, z0, 50)]]
  const isFree = (x, z) => inside(area, x, z) && !buildingLookup.at(x, z, 0.35).some((b) => !b.landmark && inside(b.ring, x, z))
  while (queue.length) {
    const [x, z, y] = queue.pop()
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [nx, nz] = [x + dx * STEP, z + dz * STEP]
      const id = key(nx, nz)
      if (seen.has(id) || !isFree(nx, nz)) continue
      let floor = y
      let isWay = true
      for (let s = 0.5; s <= STEP && isWay; s += 0.5) {
        const next = terrain.walk(x + dx * s, z + dz * s, floor)
        isWay = next - floor <= 0.5 && next >= floor - 1.2
        floor = next
      }
      if (!isWay) continue
      seen.set(id, floor)
      queue.push([nx, nz, floor])
    }
  }
  return seen
}

export const isInWalk = (seen, [x, z]) => [-1, 0, 1].some((i) => [-1, 0, 1].some((k) => seen.has(key(x + i * STEP, z + k * STEP))))
