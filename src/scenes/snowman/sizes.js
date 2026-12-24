/** Radii in metres: a handful of snow, the ball that can roll, and the finished ball. */
export const BASE = { first: 0.09, rolls: 0.2, full: 0.34 }
export const MIDDLE = { first: 0.08, rolls: 0.15, full: 0.25 }
export const HEAD = { first: 0.07, full: 0.17 }
/** A ball sinks into the snow, and into the ball below it, by this much. */
const SINKS = 0.03
const JOINS = 0.05

/** Height of the middle of each ball in the finished snowman, above the ground. */
const base = BASE.full - SINKS
const middle = base + BASE.full + MIDDLE.full - JOINS
export const HEIGHTS = { base, middle, head: middle + MIDDLE.full + HEAD.full - JOINS }
/** Height of the middle of a ball on the ground. */
export const onGround = (radius) => radius - SINKS * Math.min(1, radius / BASE.full)

/** The sizes of the four people as shares of their models. The motions below reach the balls only with these sizes. */
export const SCALE = { father: 1, mother: 0.97, girl: 0.89, boy: 0.74 }

/** Metres from a person to the middle of the ball in front of them, while they press it on the ground, and while they hold it. */
export const PRESSED = { father: 0.46, mother: 0.44, girl: 0.36, boy: 0.32 }
export const HELD = 0.5
/** Height of the middle of a ball that somebody carries. */
export const CARRIED = 0.96
/** People who pat the snowman stand this far from its middle. */
export const PATS = { father: 0.56, girl: 0.52, boy: 0.5, mother: 0.54 }

/** The hands on a rolling ball: metres to each side of its middle, and their height as a share of its top. */
export const PUSH = { aside: 0.09, up: 0.8 }
/** Metres from a person to the hands on the rolling ball. */
export const AHEAD = { father: 0.46, girl: 0.36 }
/** The middle of a rolling ball is this far in front of the hands. */
export function beforeHands(radius) {
  const up = onGround(radius) + radius
  const high = up * PUSH.up - onGround(radius)
  return Math.sqrt(radius ** 2 - high ** 2 - PUSH.aside ** 2)
}
