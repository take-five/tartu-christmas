// Places where a way of the map does not go on for a player, although nothing is wrong. check.mjs counts them, and does not list them.
import { distanceToSegment } from '../../src/geo/polygon.js'

/** Houses with ways of the map inside them: halls of shops, garages and corridors. A way in them opens when the page has the room. */
const ROOMS = {
  317128512: 'Kvartal',
  712317: 'Lõunakeskus',
  734876: 'Lõunakeskus',
  5692771: 'Veeriku shops',
  715983: 'the garage below Zeppelin',
  716835: 'Aparaaditehas',
  721583: 'the hospital at Maarjamõisa',
  734875: 'the car park at Tähe 96',
  7793930: 'the car park at Lembitu',
  736787: 'the car park at Ropka 24',
  8558836: 'the garage below Tähe 102',
  5691429: 'the garage below Mõisavahe 55',
  8428759: 'the car wash at Lõunakeskus',
  1227421248: 'the car wash at Narva mnt 134',
}

/** Single places [x, z, reason], checked with the map, the aerial photo or street photos. */
const PLACES = [
  [483, 188.6, 'the ramp for cars to the upper floor of Tasku'],
  [201.3, -400.6, 'a path that ends at stone steps in the river'],
  [-210.8, 97.8, 'the door of the gunpowder cellar'],
  [619.3, 274.6, 'the steps of Hotel Tartu, which the map does not have. The car park goes round them'],
  [-503.8, -1206.8, 'a slipway for boats'],
  [-250.4, -255.9, 'the private gateway of Lutsu 8'],
  [-1177, 324.5, 'the private gateway of Vaksali 31'],
  [2803, -4481.8, 'a shed with its eave below head height'],
  [2805.9, -4490.7, 'a shed with its eave below head height'],
  [219.3, -4159.2, 'a path for the staff of a factory'],
  [663.8, -386.1, 'a gateway that the page has 2 m beside the way of the map'],
  [-481, -2061.9, 'a gateway that the page has beside the way of the map'],
  [210.2, 273.2, 'the steps of Uueturu, which the page has 3 m beside the way of the map'],
  [204.7, 262.4, 'the wall beside the steps of Uueturu. The player goes round its end'],
  [-85.1, -400.8, 'the garden gate of Magasini 12'],
  [-875.4, -583.8, 'the gate with a barrier of the A. Le Coq brewery'],
  [4269.9, 2302.2, 'the private car port of Akvarelli 11'],
]
const NEAR = 2

/** A way that goes this far or less into a house and joins no other way there ends at a door. A longer one can be a yard. */
const DOOR = 10
const JOINED = 0.2

/** True when the end of a way inside a house joins another one of the `ways`. */
const goesOn = ({ line }, ways) => {
  const [x, z] = line.at(-1)
  const isSame = (other) => other.length === line.length && [other[0], other.at(-1)].some((p) => p[0] === x && p[1] === z) && [other[0], other.at(-1)].some((p) => p[0] === line[0][0] && p[1] === line[0][1])
  return ways.some((other) => !isSame(other.line) && other.line.slice(1).some((b, i) => distanceToSegment(x, z, other.line[i], b) < JOINED))
}

/** Why a block { x, z, long, toEnd, reason, detail } on a way is closed in reality too, or null. `near` are the ways around its end. */
export function closedBecause(block, way, near) {
  const place = PLACES.find(([x, z]) => Math.hypot(x - block.x, z - block.z) < NEAR)
  if (place) return place[2]
  if (ROOMS[block.detail]) return `inside ${ROOMS[block.detail]}`
  // `toEnd` is true when the player does not fit on the way again behind the block.
  if ((block.reason === 'way ends in a house' || (block.reason === 'house' && block.toEnd)) && block.long <= DOOR && !goesOn(way, near)) return 'at a door'
  return null
}
