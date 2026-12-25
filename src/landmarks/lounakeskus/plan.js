import { edge } from '../../geo/polygon.js'
import { wallFrame } from '../../geo/MeshBuilder.js'

// All sides of Lõunakeskus stand at right angles. `s` runs along the front from west to east, and `d` goes from the front
// to the ring road, in metres. Heights are heights of the scene, because the roofs are level and the ground is not.
// Outlines come from the map, and heights from the surface model of Maa- ja Ruumiamet.
const ORIGIN = [-2763.55, 2305.9]
const RIGHT = [0.8685, 0.4957]
const OUT = [0.4957, -0.8685]
const turned = ([x, z]) => [-x, -z]

/** Place on the map [x, z]. */
export const at = (s, d) => [ORIGIN[0] + RIGHT[0] * s + OUT[0] * d, ORIGIN[1] + RIGHT[1] * s + OUT[1] * d]
/** Place in the frame of the building [s, d]. */
export const inPlan = (x, z) => [RIGHT, OUT].map(([a, b]) => (x - ORIGIN[0]) * a + (z - ORIGIN[1]) * b)

/** Frame with `s` along, height, and `d` outwards from the front. */
export const FRAME = wallFrame(ORIGIN, RIGHT, OUT)
/** Walls by the side that they look to. The place along a wall is `s` or `d` of the plan. */
export const north = (d) => wallFrame(at(0, d), RIGHT, OUT)
export const south = (d) => wallFrame(at(0, d), RIGHT, turned(OUT))
export const west = (s) => wallFrame(at(s, 0), OUT, turned(RIGHT))
export const east = (s) => wallFrame(at(s, 0), OUT, RIGHT)

/** Outline of a rectangle, in the direction of the outlines of the map. */
export function rectangle({ s0, s1, d0, d1 }) {
  const ring = [[s0, d0], [s0, d1], [s1, d1], [s1, d0]].map((p) => at(...p))
  const { normal } = edge(ring, 0)
  return normal[0] * RIGHT[0] + normal[1] * RIGHT[1] < 0 ? ring : ring.reverse()
}

const block = (name, s0, s1, d0, d1, top) => ({ name, s0, s1, d0, d1, top })

/** Part of the building in the west: the orange wing, the hall with the round roof, Rimi and Euronics. */
export const WEST = [
  block('wing', 0, 18, -96, 0, 42.7),
  block('shops', 18, 111, -19, -3.9, 42.7),
  block('gallery', 18, 33, -96, -19, 42.7),
  block('hall', 33, 111, -79, -19, 44.9),
  block('middle', 33, 111, -96, -79, 45.8),
  block('rimi', -26, 111, -121, -96, 45.9),
  block('euronics', -92, 12, -152, -118, 41.6),
  block('stores', -74.6, 12, -208, -152, 41.4),
  block('depot', 12, 126.8, -203.5, -121, 42.6),
  block('dock', 51.9, 91.5, -213.4, -203.5, 38),
]
/** Part in the east: two entrances, the low halls, the cinema and the hotel. */
export const EAST = [
  block('entrance', 111, 132.2, -19, -5.4, 42.9),
  block('front', 132.2, 246, -19, -9, 41.9),
  block('entrance2', 246, 264, -19, -7.5, 41.9),
  block('strip', 111, 294.3, -31, -19, 45.3),
  block('low', 111, 222, -91, -31, 42.8),
  block('raised', 222, 244, -91, -31, 47.6),
  block('end', 244, 294.3, -131, -31, 42.8),
  block('back', 111, 244, -105, -91, 47.6),
  block('link', 111, 126.8, -121, -105, 47.6),
  block('screens', 126.8, 210, -122, -105, 52.4),
  block('screensHigh', 126.8, 150, -148, -122, 55.6),
  block('screensLow', 150, 210, -148, -122, 52.4),
  block('offices', 210, 244, -148, -105, 48.4),
  block('officesEast', 244, 258.4, -148, -131, 48.4),
  block('hotel', 258.4, 298.5, -148, -131, 64.3),
]
/** Round roof of the hall, along the front. */
export const ARCH = { s0: 33, s1: 111, middle: -49, half: 19, eave: 44.9, rise: 5.6 }

/** The front shops stand 3 m back below the edge of their roof. */
export const OVERHANG = { s0: 132.2, s1: 245.6, wall: -9, edge: -6, under: 39.5, top: 41.9 }
/** Both main entrances have the same white frame. */
export const PORTALS = [{ s0: 113.2, s1: 132.1, edge: -3.9, wall: -5.4, pillars: [119.6, 125.6] }, { s0: 245.6, s1: 264.4, edge: -6, wall: -7.5, pillars: [252, 258] }]
/** The big screen beside the main entrance. */
export const SCREEN = { s0: 94.4, s1: 104.5, d0: -3.9, d1: -2.3, y0: 39.1, y1: 45.4 }

/** Car park on a roof along the orange wing. Cars also stand below it. */
export const WEST_DECK = { s0: -17.8, s1: 0, d0: -94, d1: -0.3, top: 36.7, thick: 0.45 }
/** Car park on a roof behind the cinema. Its lanes go down at the east end. */
export const SOUTH_DECK = { s0: 148, s1: 268, d0: -186, d1: -148, top: 41.05, thick: 0.6, slope: 240, foot: 38 }
export const deckAt = (s) => SOUTH_DECK.top - Math.max(0, (s - SOUTH_DECK.slope) / (SOUTH_DECK.s1 - SOUTH_DECK.slope)) * (SOUTH_DECK.top - SOUTH_DECK.foot)

/** Corners of the sign post at the ring road, and of the wider board on its top. */
export const POST = { corners: [[210.6, 41.4], [215.4, 45.4], [215.4, 39.4]], top: 54.6, cap: [[209.2, 41.2], [216.4, 47.2], [216.4, 38]], capTop: 56.6 }
