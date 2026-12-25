/** The door opens for a player at this distance, in metres, and needs this many seconds. */
const REACH = 3
const VISITOR = 1.7
const SECONDS = 0.6
/** An open leaf stands at this angle, in radians. */
const WIDE = 1.5

/**
 * A door that opens by itself. It has no obstacle in the doorway, so nobody is locked in or out. The leaf that stands open is one,
 * because the player would see through it.
 */
export class Door {
  /** From 0, closed, to 1. */
  open = 0

  constructor(opening) {
    this.opening = opening
  }

  /** Moves the door. `player` is { x, z }, or null when nobody is near on foot. `visitors` open it from a shorter distance. */
  update(dt, player, visitors = []) {
    const { middle: [x, z] } = this.opening
    const isNear = (p, reach) => Math.hypot(p.x - x, p.z - z) < reach
    const isWanted = (Boolean(player) && isNear(player, REACH)) || visitors.some((p) => isNear(p, VISITOR))
    this.open = Math.max(0, Math.min(1, this.open + (isWanted ? dt : -dt) / SECONDS))
  }

  get #share() {
    return this.open * this.open * (3 - 2 * this.open)
  }

  /** The angle of a leaf with a hinge. It opens into the room. */
  get angle() {
    return this.opening.slides ? 0 : WIDE * this.#share
  }

  /** How far each leaf of a sliding door has gone to its side, in metres. */
  get shift() {
    return this.opening.slides ? (this.opening.w / 2 - 0.04) * this.#share : 0
  }

  /** The leaves that stand open, as obstacles of Walker.js. `depth` is the place of the closed door behind the wall. */
  colliders(depth) {
    const { opening: { slides, double, frame, u, w } } = this
    if (slides || this.open < 0.5) return []
    const [s, c] = [Math.sin(this.angle), Math.cos(this.angle)]
    const long = double ? w / 2 : w
    return (double ? [1, -1] : [1]).map((side) => {
      const hinge = u - (side * w) / 2
      return { from: frame.at(hinge, depth), to: frame.at(hinge + side * long * c, depth + long * s), r: 0.03 }
    })
  }
}
