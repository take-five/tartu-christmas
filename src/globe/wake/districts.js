import { distanceToSegment } from '../../geo/polygon.js'
import { TREE, locate, place } from '../../square/layout.js'

/** The things that the player uses or wakes, [x, z]. The bell rope is in square/plan.js. */
export const LANTERN = [231.6, -87.6]
export const DOOR = [110, -56.1]
export const SWITCH = [-28.6, -101.4]
export const OWL = [-121.2, -91.6]
export const BAND = [-155.5, 17.5]
export const ANGEL = [-281.6, 55.6]
export const DEVIL = [-384.4, 127.7]
/** In the middle between the two rows of pillars, because the figures dance around it. */
export const GREAT_BELL = [-447.5, -17.9]

/**
 * A district is a part of the town that wakes up as one. Its `areas` are rectangles with round corners, `middle` and `half` in metres of the
 * square, see square/layout.js, and streets: all within `wide` metres of the line `street` of points [x, z]. `from` is where the wave
 * starts, [x, z], and `last` is what lights up at the end, from the ground to its top. `leaves` is an area inside it that belongs to another
 * district and sleeps until that one wakes. The other one has to be fully awake there, or a dark line stays between the two. Each district goes on almost to the next place.
 */
const street = (wide, ...points) => ({ street: points, wide })
export const BRIDGE = { id: 'bridge', from: LANTERN, areas: [street(36, [244, -97], [150, -56]), street(30, [205, -58], [195, -80]), street(18, [160, -66], [152, -100]), street(18, [150, -62], [134, -120]), street(20, [196, -56], [187, -40])] }
export const HOUSE = { id: 'house', from: DOOR, areas: [street(30, [152, -56], [132, -42]), street(26, [132, -46], [108, -62])] }
export const SQUARE = {
  id: 'square',
  from: place(-33, 0),
  // Ülikooli street behind the town hall leads south to the foot of Vallikraavi street.
  areas: [{ middle: [45, -3], half: [108, 48], corner: 12 }, street(20, [-12, -40], [-22, -68]), street(18, [-62, 18], [-42, 45], [-10, 100], [17, 150], [31, 188], [24, 204], [4, 234])],
  // The Leaning House stands on the square and has a door of its own.
  leaves: street(17, [116, -57], [109, -61]),
  last: { at: place(TREE.u, TREE.v), reach: TREE.radius + 1.2, height: TREE.height },
}
export const RUUTLI = { id: 'ruutli', from: SWITCH, areas: [street(24, [-20, -62], [-34, -104], [-58, -180]), street(20, [-36, -102], [-100, -83]), street(26, [-34, -104], [30, -124]), street(20, [-58, -178], [-8, -186]), street(20, [-54, -190], [-48, -237], [-14, -247]), street(18, [-48, -237], [-49, -280])] }
export const UNIVERSITY = { id: 'university', from: OWL, areas: [street(30, [-131, -150], [-122, -84], [-94, -28], [-88, -12]), street(20, [-96, -20], [-124, -7]), street(32, [-138, -130], [-134, -90]), street(18, [-88, -12], [-60, -14]), street(20, [-134, -160], [-143, -204], [-158, -256], [-154, -268]), street(20, [-166, -252], [-181, -280], [-200, -309], [-222, -340]), street(20, [-222, -346], [-186, -374])] }
export const HILLFOOT = { id: 'music', from: BAND, areas: [street(32, [-94, -14], [-150, 6], [-205, 28], [-232, 38]), street(38, [-150, 20], [-136, 86])] }
export const ANGELS = { id: 'angel', from: ANGEL, areas: [street(34, [-228, 36], [-284, 57], [-346, 84])] }
export const DEVILS = { id: 'devil', from: DEVIL, areas: [street(32, [-340, 82], [-384, 126]), street(34, [-366, 98], [-384, 60], [-420, 24])] }
/** The church and the last part of the way up to it. */
export const RUINS = { id: 'ruins', from: GREAT_BELL, areas: [street(30, [-478, -20], [-398, -14]), street(26, [-424, 18], [-436, 0])] }
/** All of the town. It has no edge. */
export const TOWN = { id: 'town', from: GREAT_BELL }

/** Metres in which the light of a district ends. */
export const EDGE = 9

/** Metres from a place to the edge of an area, below 0 inside. */
function outside(area, x, z) {
  if (area.street) return Math.min(...area.street.slice(1).map((b, i) => distanceToSegment(x, z, area.street[i], b))) - area.wide
  const { middle, half, corner } = area
  const [u, v] = locate(x, z)
  const across = [Math.abs(u - middle[0]) - half[0] + corner, Math.abs(v - middle[1]) - half[1] + corner]
  return Math.hypot(Math.max(across[0], 0), Math.max(across[1], 0)) + Math.min(Math.max(...across), 0) - corner
}

/** The box [x0, x1, z0, z1] around a district, or null for one without an edge. Nothing outside it belongs to the district. */
export function boxAround({ areas }) {
  if (!areas) return null
  const boxes = areas.map(({ street: line, wide, middle, half }) => {
    const corners = line ?? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => place(middle[0] + a * half[0], middle[1] + b * half[1]))
    const [xs, zs] = [0, 1].map((k) => corners.map((p) => p[k]))
    return [Math.min(...xs) - (wide ?? 0), Math.max(...xs) + (wide ?? 0), Math.min(...zs) - (wide ?? 0), Math.max(...zs) + (wide ?? 0)]
  })
  return [0, 1, 2, 3].map((k) => Math[k % 2 ? 'max' : 'min'](...boxes.map((box) => box[k])))
}

/** How much a place belongs to a district, from 0 to 1. WakeMap.js draws it. */
export function shareOf({ areas, leaves }, x, z) {
  if (!areas) return 1
  const own = soft(Math.min(...areas.map((area) => outside(area, x, z))))
  return leaves ? own * (1 - soft(outside(leaves, x, z))) : own
}

function soft(out) {
  const t = Math.min(1, Math.max(0, -out / EDGE))
  return t * t * (3 - 2 * t)
}
