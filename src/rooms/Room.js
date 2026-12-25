import { boxOf } from '../geo/Lookup.js'
import { wallFrame } from '../geo/MeshBuilder.js'
import { area, edge, inside } from '../geo/polygon.js'
import { heightsAt, riseAt, storeyAt, withFeet } from './mall/storeys.js'

/** A door channel reaches this far into the room, so that the floor has no gap at the inner wall. */
const OVERLAP = 0.05
/** A person can be this far above or below the floor and still be in the room. */
const STOREY = 1.5

/**
 * The frame of a wall. `wall` has its left and its right end, as a person on the street sees it. `at(u, v)` is the place on
 * the map that is `u` metres to the right of the left end and `v` metres behind the wall, and `local` is the way back.
 * `into` is the direction into the house.
 */
export function frameOf([[x0, z0], [x1, z1]]) {
  const length = Math.hypot(x1 - x0, z1 - z0)
  const right = [(x1 - x0) / length, (z1 - z0) / length]
  const into = [right[1], -right[0]]
  return {
    origin: [x0, z0], right, into,
    at: (u, v) => [x0 + right[0] * u + into[0] * v, z0 + right[1] * u + into[1] * v],
    local: (x, z) => [(x - x0) * right[0] + (z - z0) * right[1], (x - x0) * into[0] + (z - z0) * into[1]],
  }
}

/** Where a straight line from `from` along `dir` first meets a ring: { i, t, at }, with `t` from 0 to 1 along the edge `i`. */
export function firstHit(ring, from, dir) {
  let best = null
  ring.forEach((a, i) => {
    const { b, length, dir: way } = edge(ring, i)
    const turn = dir[0] * way[1] - dir[1] * way[0]
    if (Math.abs(turn) < 1e-6) return
    const [dx, dz] = [a[0] - from[0], a[1] - from[1]]
    const far = (dx * way[1] - dz * way[0]) / turn
    const t = (dx * dir[1] - dz * dir[0]) / turn / length
    if (far < 0 || t < 0 || t > 1 || far >= (best?.far ?? Infinity)) return
    best = { i, t, far, at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] }
  })
  return best
}

/** A frame for MeshBuilder.box at a place in the frame of a wall. Its front looks back to that wall, and `turn` is in degrees, clockwise from above. */
export function standIn({ right, into, at }, [u, v], turn, y) {
  const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)]
  const mix = (a, b) => [right[0] * a + into[0] * b, right[1] * a + into[1] * b]
  return wallFrame(at(u, v), mix(c, -s), mix(-s, -c), y)
}

/** A room in a house that the player can enter. README.md in this folder tells how to describe one. */
export class Room {
  constructor(plan) {
    Object.assign(this, { furniture: [], lamps: [], guests: [], staff: [], walkers: [], ...plan })
    this.frame = frameOf(plan.wall)
    const ring = plan.plan.map(([u, v]) => this.frame.at(u, v))
    this.ring = area(ring) > 0 ? ring : ring.reverse()
    this.openings = [...plan.doors.map((o) => ({ y: 0, ...o, door: true })), ...(plan.windows ?? [])].map((o) => {
      const frame = o.wall ? frameOf(o.wall) : this.frame
      const sides = [o.u - o.w / 2, o.u + o.w / 2].map((u) => ({ out: frame.at(u, 0), in: firstHit(this.ring, frame.at(u, 0), frame.into) }))
      if (sides.some((s) => !s.in)) throw new Error(`An opening of the room ${this.name} does not lead into it`)
      return { ...o, frame, sides, middle: frame.at(o.u, 0) }
    })
    this.doors = this.openings.filter((o) => o.door)
    this.ways = this.doors.map(({ sides: [a, b], frame: { into } }) => [a.out, b.out, ...[b, a].map((s) => s.in.at.map((v, k) => v + into[k] * OVERLAP))])
    const [us, vs] = [0, 1].map((k) => plan.plan.map((p) => p[k]))
    /** The part of the frame without snow, as weather/snowfall.js needs it. Its second axis goes to the street. */
    this.shelter = [Math.min(...us), -Math.max(...vs) - (plan.porch ?? 0), Math.max(...us), 0]
    this.box = boxOf([this.ring, ...this.ways].flat())
    if (this.hall) this.hall = withFeet(this.hall, this.height)
  }

  /** True in the room and in its doorways. */
  covers(x, z) {
    const [x0, x1, z0, z1] = this.box
    return x >= x0 && x <= x1 && z >= z0 && z <= z1 && [this.ring, ...this.ways].some((ring) => inside(ring, x, z))
  }

  /** Metres to the nearest door, and 0 in the room. */
  distanceTo(x, z) {
    return this.covers(x, z) ? 0 : Math.min(...this.doors.map(({ middle }) => Math.hypot(middle[0] - x, middle[1] - z)))
  }

  /** The height of the floor: `rise` metres above the street in front of the first door. */
  floorAt(ground) {
    const [{ u, frame }] = this.doors
    return ground(...frame.at(u, -0.5)) + this.rise
  }

  /** True for a person whose feet are at the height `y`. */
  holds(x, y, z, ground) {
    const up = y - this.floorAt(ground)
    return this.covers(x, z) && up > this.lowest - STOREY && up < (this.hall?.top ?? STOREY)
  }

  /** The height of the lowest place above the floor at the first door. It is below 0 in a hall with a floor or a passage under that one. */
  get lowest() {
    if (!this.hall) return 0
    const [{ y, slopes = [] }] = this.hall.storeys
    return y + Math.min(0, ...slopes.map(({ rise }) => rise))
  }

  /** The heights above the floor on which a person can stand at a place in the room. */
  heightsAt(x, z) {
    return this.hall ? heightsAt(this, this.frame.local(x, z)) : [0]
  }

  /** The height above the floor of a thing or a person with a `storey`, `at` its place [u, v]. */
  levelOf({ storey = 0, at }) {
    return this.hall ? this.hall.storeys[storey].y + riseAt(this.hall, storey, at) : 0
  }

  /** The height above the first floor of the storey that an opening belongs to. */
  baseOf({ y }) {
    return this.hall ? this.hall.storeys[storeyAt(this.hall, y)].y : 0
  }

  /** The heights between which a thing on its storey is an obstacle. */
  limitsOf(thing, floor) {
    const y0 = floor + this.levelOf(thing) - 1
    return { y0, y1: y0 + this.height }
  }

  /** A frame at a place in the room, see standIn(). */
  stand(at, turn, y) {
    return standIn(this.frame, at, turn, y)
  }
}
