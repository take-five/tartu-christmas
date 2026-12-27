/*
 * The page does not use this folder yet. It has the shake, the skating couple and the sleeping house of the first small globe,
 * with the places that they need. They will move to the real square.
 *
 * The places of all things in the globe, in metres. The town hall is at the north end, where z is negative. The visitor arrives in the south.
 * The real square is only a guide: the Leaning House is near the other end from the town hall, on its north side, and the tree is before it.
 * `turn` is the rotation about y. At 0 the front looks to the south, towards positive z.
 */

/** The player stays inside this circle. Behind it the snow rises to the glass. */
export const BORDER = 53
/** The glass is a ball with its middle above the island. */
export const GLASS = { y: 30, radius: 68 }
/** The snow ends where the glass cuts the ground. */
export const ISLAND = Math.sqrt(GLASS.radius ** 2 - GLASS.y ** 2) + 3

export const ARRIVAL = { from: [4, 1.68, 43], to: [-0.5, 7.4, -10] }

export const RINK = { x: 0, z: -12, radius: 10, wall: 0.5 }
export const FOUNTAIN = { x: RINK.x, z: RINK.z, radius: 3 }
export const TREE = { x: -13, z: 9, radius: 5, height: 20 }
export const TOWN_HALL = { x: 0, z: -37, width: 28, depth: 11, turn: 0 }
export const LEANING_HOUSE = { x: 21, z: 14, width: 9, depth: 12, turn: -0.72 }

const WEST = Math.PI / 2
/** `lit` is the share of the windows with light. */
export const HOUSES = [
  { x: -26, z: -23, width: 9, depth: 8, turn: WEST - 0.45, floors: 3, colour: '#8fb59a', roof: '#8a3f33', shape: 'hip', door: '#6d2f2a', seed: 3 },
  { x: -32, z: -9, width: 11, depth: 8, turn: WEST - 0.12, floors: 2, colour: '#e8b65c', roof: '#7a4a3a', shape: 'gable', door: '#2f5d57', seed: 5, passage: true },
  { x: -33, z: 5, width: 8, depth: 8, turn: WEST + 0.1, floors: 3, colour: '#d98873', roof: '#4e5d73', shape: 'gable', door: '#304a6b', seed: 8 },
  { x: -29.5, z: 19, width: 10, depth: 8, turn: WEST + 0.42, floors: 2, colour: '#7fa3c4', roof: '#9b4a37', shape: 'hip', door: '#a3392f', seed: 13 },
  { x: 26, z: -23, width: 9, depth: 8, turn: -WEST + 0.45, floors: 2, colour: '#f0dcb4', roof: '#9b4a37', shape: 'gable', door: '#7b3550', seed: 21 },
  { x: 32, z: -8, width: 11, depth: 8, turn: -WEST + 0.1, floors: 3, colour: '#79a7a3', roof: '#7c3a34', shape: 'hip', door: '#b5662f', seed: 34 },
  { x: 35, z: 25, width: 8, depth: 7, turn: -WEST - 0.6, floors: 2, colour: '#d9a0a0', roof: '#5a4a5e', shape: 'gable', door: '#2f5d57', seed: 55 },
  { x: -20, z: 33, width: 8, depth: 7, turn: WEST + 0.95, floors: 1, colour: '#c76f5a', roof: '#4e5d73', shape: 'gable', door: '#e8d9b0', seed: 89 },
]

/** The market. `goods` is what lies on the counter. */
export const STALLS = [
  { x: -12.5, z: 24, turn: 1.0, stripe: '#c8333c', goods: 'hearts', seed: 1 },
  { x: -20.5, z: -4, turn: WEST - 0.1, stripe: '#2f7f6d', goods: 'mugs', seed: 2 },
  { x: 20, z: -2.5, turn: -WEST + 0.15, stripe: '#d98a2b', goods: 'mittens', seed: 3 },
  { x: 10.5, z: 3.6, turn: -0.35, stripe: '#3f62a3', goods: 'baubles', seed: 4 },
]
export const STALL = { width: 4, depth: 2.4 }

export const LANTERNS = [[-4.2, 34], [9.5, 31], [-3.6, 17], [6.8, 14.5], [-12, -4], [12.2, -4.5], [-12.5, -20.5], [12.5, -20.5], [-22, 13], [25, 3.5], [-17.5, -13], [18.5, -13.5]]

/** Presents around the foot of the tree, and other low things that stop the player: [x, z, radius]. */
export const PRESENTS = [[-9, 13, 0.95], [-7.9, 10.7, 0.75], [-16.6, 13.2, 0.8], [-10.6, 14.2, 0.55]]

/** The path of round stones: points and the half width there. */
export const PATHS = [
  [[4, 48, 2.6], [3, 36, 2.8], [1.4, 24, 3], [0.6, 12, 3.2], [0, 1.5, 3.4]],
  [[1.4, 24, 1.8], [9, 20, 1.8], [15.4, 19.6, 1.7]],
]
export const RING_PATH = { from: RINK.radius + 0.8, to: RINK.radius + 3 }

/** The height of the snow. The square is flat and the edge is a drift against the glass. */
export function groundAt(x, z) {
  const r = Math.hypot(x, z)
  const a = Math.atan2(z, x)
  const t = Math.max(0, Math.min(1, (r - 44) / 16))
  const drift = t * t * (3 - 2 * t) * (3.1 + 0.7 * Math.sin(a * 5) + 0.4 * Math.sin(a * 11 + 1))
  // A low bank around the ice, so that the ice does not come through the snow.
  const bank = 0.12 * Math.max(0, 1 - Math.abs(Math.hypot(x - RINK.x, z - RINK.z) - RINK.radius) / 1.5)
  return bank + drift + 0.05 * Math.sin(x * 0.7) * Math.sin(z * 0.6 + 1)
}

/** The corners of a house on the ground. */
export function footprint({ x, z, width, depth, turn }, more = 0) {
  const [s, c] = [Math.sin(turn), Math.cos(turn)]
  const [w, d] = [width / 2 + more, depth / 2 + more]
  return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c])
}

/** What the player cannot walk through: { ring } or { x, z, r }, as in the city. */
export const COLLIDERS = [
  ...[TOWN_HALL, LEANING_HOUSE, ...HOUSES].map((house) => ({ ring: footprint(house) })),
  { ring: footprint({ ...TOWN_HALL, z: TOWN_HALL.z + TOWN_HALL.depth / 2 + 1, width: 6.4, depth: 2.4 }) },
  ...STALLS.map((stall) => ({ ring: footprint({ ...stall, ...STALL }) })),
  { x: RINK.x, z: RINK.z, r: RINK.radius + RINK.wall },
  { x: TREE.x, z: TREE.z, r: TREE.radius - 1.2 },
  ...LANTERNS.map(([x, z]) => ({ x, z, r: 0.25 })),
  ...PRESENTS.map(([x, z, r]) => ({ x, z, r })),
]
