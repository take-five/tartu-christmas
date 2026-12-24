import { lantern } from '../lampPosts.js'
import { candelabra } from './candelabra.js'
import { flagpole } from './flags.js'
import { FORECOURT } from './plan.js'

const spotOn = (wall, { side, out, r }) => {
  const [x, , z] = wall.at(wall.length / 2 - side, 0, out)
  return { x, z, r }
}

/** The places that nobody can enter: { x, z, r }. */
export const forecourtObstacles = (wall) => Object.values(FORECOURT).flat().map((p) => spotOn(wall, p))

/** Six flagpoles in a row, a lantern on each side of the steps, and a large lamp at each corner. Each stands on its own ground. */
export function addForecourt(ctx, wall, ground, detail) {
  const spot = (p) => {
    const { x, z } = spotOn(wall, p)
    return { ...p, x, y: ground(x, z), z }
  }
  FORECOURT.poles.forEach((p, k) => flagpole(ctx, { ...spot(p), side: wall.r.map((v) => -v), across: wall.n }, k, detail))
  for (const p of FORECOURT.lanterns) lantern(ctx, spot(p), { power: 22, near: detail })
  for (const p of FORECOURT.candelabra) candelabra(ctx, { ...spot(p), turn: Math.atan2(wall.r[1], wall.r[0]) + 0.14 }, detail)
}
