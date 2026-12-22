import { insideOf, placeAt } from '../bus/place.js'
import { BUS, FRONT, REAR } from '../bus/size.js'
import { buildTrack } from '../bus/Track.js'

/** People keep this distance from the side of a bus that passes, in metres. */
const BESIDE = 0.3
const CELL = 16

/** Tells whether a bus of some line drives over a place. In a bend the body covers more than its lane. */
export function busLanes({ edges, patterns }) {
  const cells = new Map()
  const keyAt = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`
  for (const pattern of patterns) {
    const track = buildTrack(edges, pattern)
    for (let s = BUS.wheelbase; s < track.length; s++) {
      const place = placeAt(track, s)
      const key = keyAt(place.x, place.z)
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key).push(place)
    }
  }
  return (x, z) => [-1, 0, 1].some((i) => [-1, 0, 1].some((k) => cells.get(keyAt(x + i * CELL, z + k * CELL))?.some((place) => {
    const [right, back] = insideOf(place, x, z)
    return Math.abs(right) < BUS.width / 2 + BESIDE && back > FRONT && back < REAR
  })))
}
