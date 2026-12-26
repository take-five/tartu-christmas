import { insideOf } from './place.js'
import { BUS, FRONT, REAR } from './size.js'

/** The detailed cabin is loaded when a bus comes this near, in metres. */
export const LOAD = 40
/** Beside a bus the player sees its detailed cabin through the glass up to the first distance. It stays a little longer, so that it does not flicker. */
const [REACH, KEEP] = [4, 5.5]

/** Metres from a point to the walls of a bus. Inside it is 0. */
export function distanceTo({ place }, x, z) {
  const [right, back] = insideOf(place, x, z)
  return Math.hypot(Math.max(0, Math.abs(right) - BUS.width / 2), Math.max(0, FRONT - back, back - REAR))
}

/** The one bus that has the detailed cabin: that of the player, or else the nearest one if the player stands beside it. `last` had it before. */
export function closeUp(buses, { x, z }, mine, last) {
  if (mine) return mine
  const near = buses.filter((bus) => bus.pose).map((bus) => [distanceTo(bus, x, z), bus]).filter(([d, bus]) => d < (bus === last ? KEEP : REACH))
  return near.sort((a, b) => a[0] - b[0])[0]?.[1] ?? null
}
