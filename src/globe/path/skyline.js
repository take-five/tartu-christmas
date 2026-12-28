import { inside } from '../../geo/polygon.js'

/** Metres between two looks along a line: it starts with 1 m and grows by this part of the way, up to FAR metres. */
const [GROWS, FAR] = [0.045, 260]
/** The view is this wide to both sides, in radians, and has this many lines on each side. */
const [SIDE, LINES] = [0.5, 4]

/** How high the houses and the hills stand above the eyes of a player in one direction, as an angle in radians. `yaw` is as in player/Walker.js. */
export function heightOver(city, { x, y, z }, yaw) {
  const { terrain, buildingLookup, roofTop } = city
  const [dx, dz] = [-Math.sin(yaw), -Math.cos(yaw)]
  let highest = -Infinity
  for (let far = 1; far < FAR; far += 1 + far * GROWS) {
    const [px, pz] = [x + dx * far, z + dz * far]
    const roofs = buildingLookup.at(px, pz).filter(({ ring, holes = [] }) => inside(ring, px, pz) && !holes.some((hole) => inside(hole, px, pz))).map(roofTop)
    highest = Math.max(highest, (Math.max(terrain.ground(px, pz), ...roofs) - y) / far)
  }
  return Math.atan(highest)
}

/** The mean height of all that stands in a view to one direction, in radians. */
export function skylineOf(city, player, yaw) {
  let sum = 0
  for (let k = -LINES; k <= LINES; k++) sum += Math.max(0, heightOver(city, player, yaw + (k / LINES) * SIDE))
  return sum / (2 * LINES + 1)
}
