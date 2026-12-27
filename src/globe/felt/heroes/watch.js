/** How far the head turns to each side, in radians, and how far the snowman sees, in metres. */
export const NECK = 1.75
const SIGHT = 16
/** Metres between two looks at the way to the player. Nothing on the square is thinner than this and hides somebody. */
const STEP = 0.35
/** He greets somebody who comes this near, and again when they were this far away in the meantime. */
const [GREETS, FORGETS] = [3.4, 7]
/** Seconds of a greeting. */
export const GREETING = 3
const smooth = (a, b, t) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return k * k * (3 - 2 * k)
}

/** Whether nothing stands between two places [x, y, z]. `isOpen(x, z, y)` tells whether a place is free. */
export function isClear(from, to, isOpen) {
  const far = Math.hypot(to[0] - from[0], to[2] - from[2])
  const count = Math.floor(far / STEP)
  for (let i = 1; i < count; i++) {
    const [x, y, z] = from.map((v, k) => v + ((to[k] - v) * i) / count)
    if (!isOpen(x, z, y)) return false
  }
  return true
}

/** The turn of the head to a player at [x, y, z], or null when he does not see them. */
export function lookAt({ at, heading }, player, isOpen) {
  const [dx, dz] = [player[0] - at[0], player[2] - at[2]]
  const far = Math.hypot(dx, dz)
  if (far > SIGHT || far < 0.3) return null
  const angle = Math.atan2(dx, dz) - heading
  const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
  return Math.abs(turn) <= NECK && isClear(at, player, isOpen) ? turn : null
}

/** Decides when he tips his hat. `age` is the seconds since the last greeting began. */
export class Manners {
  age = Infinity
  isNew = true

  update(dt, far, sees) {
    this.age += dt
    if (far > FORGETS) this.isNew = true
    if (!this.isNew || !sees || far > GREETS) return
    this.isNew = false
    this.age = 0
  }

  /** How far the hand is on the way to the hat, how high the hat is, and how far he bows, from 0 to 1. */
  get pose() {
    const t = this.age
    if (t > GREETING) return { hand: 0, lift: 0, bow: 0 }
    return {
      hand: smooth(0, 0.6, t) * (1 - smooth(2.4, GREETING, t)),
      lift: smooth(0.65, 1.05, t) * (1 - smooth(1.8, 2.25, t)),
      bow: smooth(0.7, 1.15, t) * (1 - smooth(1.6, 2.1, t)),
    }
  }
}
