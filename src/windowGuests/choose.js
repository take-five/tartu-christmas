/** A place opens at the first distance and closes at the second one, in metres. Between them nothing changes twice. */
export const [SHOW, KEEP] = [24, 30]
/** An open place counts as this much nearer than a closed one, so that two places do not take turns. */
const STAY = 3

/** The guests on another storey of a hall are not visible. In metres. */
const STOREY = 2.5

/** The distance of somebody on the street from the glass of a place. Behind the glass it is Infinity. */
export function distanceTo({ origin, right, into, length, floor: base = 0 }, { x, z, floor = base }) {
  const [dx, dz] = [x - origin[0], z - origin[1]]
  const [u, v] = [dx * right[0] + dz * right[1], dx * into[0] + dz * into[1]]
  return v > 0 || Math.abs(floor - base) > STOREY ? Infinity : Math.hypot(Math.max(0, -u, u - length), v)
}

/** The nearest places, at most `most`. `isOpen(place)` tells which ones have real guests now. */
export function nearestPlaces(places, player, most, isOpen) {
  return places
    .map((place) => ({ place, far: distanceTo(place, player), stays: isOpen(place) }))
    .filter(({ far, stays }) => far < (stays ? KEEP : SHOW))
    .sort((a, b) => a.far - (a.stays ? STAY : 0) - b.far + (b.stays ? STAY : 0))
    .slice(0, most)
    .map(({ place }) => place)
}
