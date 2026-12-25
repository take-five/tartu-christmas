/** Scene heights. The roofs are from the laser scan. The other ones were measured in the architect's photos against them. */
export const Y = { floor: -5.1, dark: -0.8, link: -0.6, white: 1.9, low: 9.2, high: 12.6 }
/** Storeys of the two houses on the street. Their windows end at `head(n)`, and the ground floor is number 1. */
export const head = (n) => 1.5 + (n - 2) * 3.24

const unit = (x, z) => [x / Math.hypot(x, z), z / Math.hypot(x, z)]
const START = [714.9, -227.1]
const [sx, sz] = unit(20.9, 23.7)
/** Place `t` metres along the wall on Pikk street from the north corner, and `v` metres behind it. */
export const onPikk = (t, v = 0) => [START[0] + sx * t - sz * v, START[1] + sz * t + sx * v]
/** The house at number 47 stands at an angle to the street. It goes this way to the river. */
const [wx, wz] = unit(-18.2, 27.3)
const from = ([x, z], metres) => [x + wx * metres, z + wz * metres]

const [NORTH, EAST] = [onPikk(36.1), onPikk(50.3)]
/** Lengths of number 47 at its north side and its south side. The lower part begins at the step. */
const [LONG, SHORT] = [34.1, 30.6]

export const HOUSE_45 = [onPikk(0, 17.7), onPikk(0), onPikk(27), onPikk(27, 17.7)]
export const LINK = [onPikk(27, 17.5), onPikk(27), NORTH, from(NORTH, 14)]
export const HOUSE_47 = [from(NORTH, LONG), NORTH, EAST, from(EAST, SHORT)]
export const HIGH_47 = [from(NORTH, 25), NORTH, EAST, from(EAST, 21.5)]
/** The white storeys of number 47 hang over the street, most of all at the east corner. */
export const OVER_47 = [NORTH, from(EAST, -3), EAST]
export const HOUSE_43 = [[686.8, -178.6], [675.1, -191.9], [697, -211.3], [708.7, -198]]

/** White boxes with glazed balconies on number 45: corners [near end, far end, corner in front], and heights. */
export const BOXES = [
  { ring: [onPikk(18), onPikk(27, -2.9), onPikk(27)], y0: 5.4, y1: Y.high + 0.3, floors: 2 },
  { ring: [onPikk(0), onPikk(0, -2.9), onPikk(7)], y0: Y.dark, y1: 5.9, floors: 2 },
]
