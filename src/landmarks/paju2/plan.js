/**
 * Shape of the offices at Paju 2. Heights are above the survey base, which is 0.7 m below the ground at the doors.
 * The corners are from the 3D building model and an aerial photo. They go round clockwise, and the wall `i` starts at the corner `i`.
 */
export const TOWER = [[949.8, 134.7], [953.7, 117.8], [987.1, 144], [971.6, 152.2]]
export const [WEST, NORTH_EAST, SOUTH_EAST, SOUTH_WEST] = [0, 1, 2, 3]

/** The storeys have even heights, read from a photo at dusk that was taken from far away. */
const STOREY = 3.34
export const Y = { skirt: 4.2, roof: 55.3, top: 56.4, ledge: 55.45 }
/** Sill and top of the windows of a storey. The ground floor is 1. */
export const sill = (n) => 5.66 + (n - 2) * STOREY
export const head = (n) => sill(n) + 2.12

/** Corners of the parking deck, and the ends of the wall that parts its two halves. */
const [A, B, C] = [[965.2, 67.2], [1016.7, 128.3], [1008.5, 132.7]]
export const DECK = {
  north: A, east: B, gate: C,
  wall: [[960.1, 90.2], [989.5, 122.8]],
  /** Where the slopes begin and end. */
  slope: { outer: [[984.1, 89.6], [1001.5, 110.2]], inner: [971.2, 101.9] },
  /** The room between the deck and the tower. */
  room: [[955.5, 110.8], [979.2, 137.8]],
  high: 8.6, middle: 7.1, low: 5.5, roomRoof: 8, roomTop: 8.9,
}
/** Stairs beside the gate, with a flat roof. */
export const STAIRS = { ring: [[1011.7, 130.98], [1009.7, 128.7], [1013.85, 124.92], [1016.7, 128.3]], top: 9.8 }

export const OUTLINE = [TOWER[0], TOWER[1], A, B, C, TOWER[2], TOWER[3]]

/** Texts on the building that photos show. */
export const NAMES = ['pipedrive', 'AB TARMO PILV', 'JA PARTNERID', 'CLICK & GROW', 'RAND &', 'TUULBERG', 'EHITUSTRUST', 'Paju', '2']
