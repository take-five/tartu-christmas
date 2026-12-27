import { FOUNTAIN, HOUSES, LANTERNS, LEANING_HOUSE, RINK, STALLS, TOWN_HALL, TREE } from './layout.js'

/** A lamp has no effect beyond this many metres. */
export const REACH = 9
export const LANTERN_HEIGHT = 3.9

/** Raises all lamps together, against the evening light in world.js. */
export const BRIGHT = 1.5

const WARM = '#ff9d45'
const before = ({ x, z, depth = 0, turn }, out, y, more) => ({ at: [x + Math.sin(turn) * (depth / 2 + out), y, z + Math.cos(turn) * (depth / 2 + out)], colour: WARM, power: 0.7, ...more })

/** Every light in the globe. The light is part of the points of the toys, so a lamp costs nothing in a picture. */
export const LAMPS = [
  ...LANTERNS.map(([x, z]) => ({ at: [x, LANTERN_HEIGHT, z], colour: WARM, power: 1.25 })),
  ...HOUSES.map((house) => before(house, 1.6, 2.4)),
  before(LEANING_HOUSE, 2, 2.6, { power: 0.8, reach: 11, colour: '#ffb070' }),
  ...STALLS.map((stall) => before({ ...stall, depth: 1.2 }, 0.6, 2.3, { power: 1.3, reach: 6.5 })),
  ...[-10, 0, 10].map((x) => ({ at: [TOWN_HALL.x + x, 2.6, TOWN_HALL.z + TOWN_HALL.depth / 2 + 3], colour: '#ffb87a', power: 0.62, reach: 13 })),
  { at: [TOWN_HALL.x, 19, TOWN_HALL.z + 7], colour: '#ffb066', power: 0.8, reach: 12 },
  { at: [FOUNTAIN.x, 3.4, FOUNTAIN.z], colour: '#ffb066', power: 0.9, reach: 10 },
  // The bulbs above the rink.
  ...[0, 1, 2, 3, 4].map((k) => k * 1.257).map((a) => ({ at: [RINK.x + Math.sin(a) * 9, 3.3, RINK.z + Math.cos(a) * 9], colour: '#ffbe80', power: 0.62, reach: 9.5 })),
  ...[0, 2.1, 4.2].map((a) => ({ at: [TREE.x + Math.sin(a) * 6, 2.6, TREE.z + Math.cos(a) * 6], colour: '#ffb352', power: 0.7, reach: 9 })),
]

const colours = new Map(LAMPS.map((lamp) => [lamp, [1, 3, 5].map((k) => (parseInt(lamp.colour.slice(k, k + 2), 16) / 255) ** 2.2 * lamp.power * BRIGHT)]))

/** The light of all lamps at a point with this normal, as [red, green, blue]. */
export function warmAt([x, y, z], [nx, ny, nz]) {
  const sum = [0, 0, 0]
  for (const lamp of LAMPS) {
    const [dx, dy, dz] = [lamp.at[0] - x, lamp.at[1] - y, lamp.at[2] - z]
    const d = Math.hypot(dx, dy, dz)
    const k = 1 - d / (lamp.reach ?? REACH)
    if (k <= 0) continue
    const facing = 0.35 + 0.65 * Math.max(0, (nx * dx + ny * dy + nz * dz) / (d || 1))
    colours.get(lamp).forEach((c, i) => { sum[i] += c * k * k * facing })
  }
  return sum
}
