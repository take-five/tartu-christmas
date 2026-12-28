import { ROOM, connect, pointOn } from '../people/network.js'
import { LANTERNS } from './path/way.js'
import { BOX, FIRES, LOG, TREES } from './festive/hill.js'
import { ROOMS } from './festive/streets.js'
import { SNOW_LANTERNS, STREET_LANTERNS } from './festive/snowLanterns.js'
import { TAKEN } from './square/plan.js'
import { OWL, SWITCH } from './wake/districts.js'

/** Half of the width of a figure, in metres. The free room in the path files is for people, who are 0.2 m narrower on each side. */
export const HALF = 0.6
/** The same as CUT in people/network.js. */
const CORNER = 1.05
/** Circles { at, r } around things of the globe beside the paths, which the middle of a figure stays out of. */
export const THINGS = [
  ...TAKEN, ...ROOMS,
  ...[...SNOW_LANTERNS, ...STREET_LANTERNS].map((at) => ({ at, r: 0.42 + HALF })), ...Object.values(LANTERNS).flat().map((at) => ({ at, r: 0.12 + HALF })), { at: OWL, r: 1.1 + HALF }, { at: SWITCH, r: 0.42 + HALF },
  ...FIRES.map((at) => ({ at, r: LOG + HALF })), ...TREES.map(({ at }) => ({ at, r: BOX * 1.45 + HALF })),
]

/** The same path with less free room: figures of felt are wider than people, and the globe has things that the city does not have. */
export function narrower(path) {
  const [edge] = connect([path]).edges
  const [x0, x1, z0, z1] = edge.box
  const near = THINGS.filter(({ at: [x, z], r }) => x > x0 - r - 4 && x < x1 + r + 4 && z > z0 - r - 4 && z < z1 + r + 4)
  const part = edge.length / path.left.length
  const digits = (side, name) => [...path[name]].map((digit, i) => {
    let room = parseInt(digit, 36) * ROOM - ROOM
    for (let s = i * part - CORNER; near.length && s <= (i + 1) * part + CORNER; s += ROOM) {
      const { x, z, dx, dz } = pointOn(edge, s)
      for (const { at, r } of near) {
        const [ahead, aside] = [(at[0] - x) * dx + (at[1] - z) * dz, ((at[1] - z) * dx - (at[0] - x) * dz) * side]
        if (Math.abs(ahead) < r && aside > 0) room = Math.min(room, aside - Math.sqrt(r * r - ahead * ahead))
      }
    }
    return Math.max(0, Math.floor(room / ROOM + 1e-6)).toString(36)
  }).join('')
  return { ...path, left: digits(-1, 'left'), right: digits(1, 'right') }
}
