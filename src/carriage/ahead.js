import { distanceToSegment } from '../geo/polygon.js'
import { bodyOf } from '../bus/Queue.js'
import { SIZE } from './size.js'

/** How far the driver looks along the way, and between two tested places, in metres. */
export const LOOK = 11
const PROBE = 0.4
/** Room beside the horse and beside the carriage. */
const SIDE = 0.1
/** The way of a car is tested for this time ahead, in seconds. Slower cars than the second number stand, in m/s. */
const [SOON, STANDS] = [4.5, 0.4]
/** The nose of the horse is this far before the point whose place is tested, and the front of the carriage before its axle. */
const HORSE = { half: SIZE.horse / 2, nose: SIZE.nose }
const COACH = { half: SIZE.width / 2, nose: SIZE.front }

/** What the horse and the carriage need in the next metres. It answers how far they can go until they meet something. */
export class Ahead {
  constructor(track, s) {
    const count = Math.ceil((LOOK + HORSE.nose) / PROBE) + 1
    this.points = Array.from({ length: count }, (_, i) => ({ d: i * PROBE, feet: track.pointAt(s + i * PROBE), axle: track.axleAt(s + i * PROBE) }))
    ;[this.x, this.z] = this.points[0].feet
  }

  /** Metres until a thing is nearer than its own size. `distance(x, z)` is the distance from a place to the thing. */
  gap(distance, r = 0) {
    for (const { d, feet, axle } of this.points) {
      if (distance(...feet) < HORSE.half + SIDE + r) return d - HORSE.nose
      if (distance(...axle) < COACH.half + SIDE + r) return d - COACH.nose
    }
    return Infinity
  }

  toPoint = (x, z, r) => (Math.hypot(x - this.x, z - this.z) > LOOK + SIZE.shafts + 2 ? Infinity : this.gap((px, pz) => Math.hypot(px - x, pz - z), r))
  toLine = (a, b, r) => this.gap((x, z) => distanceToSegment(x, z, a, b), r)

  /** Metres until a vehicle { place, size, v, pointAt }. `at` is the place of the horse. */
  toVehicle(car, at) {
    const { place, size, v } = car
    if (Math.hypot(place.x - this.x, place.z - this.z) > 45) return { gap: Infinity }
    const same = place.dx * at.dx + place.dz * at.dz > 0.5
    const front = (place.x - at.x) * at.dx + (place.z - at.z) * at.dz
    // Who comes from behind sees the carriage.
    if (same && front < 0) return { gap: Infinity }
    const [a, b] = bodyOf(car)
    const half = size.width / 2
    const now = this.toLine(a, b, half)
    if (now < Infinity || v < STANDS || !car.pointAt) return { gap: now, v: same ? v : 0 }
    const [x, z] = [place.x, place.z]
    const end = car.pointAt(v * SOON)
    if (Math.min(distanceToSegment(this.x, this.z, [x, z], end), Math.hypot(end[0] - this.x, end[1] - this.z)) > LOOK + 6) return { gap: Infinity }
    for (let d = 2; d < v * SOON; d += 1.5) {
      const [px, pz] = car.pointAt(d)
      const gap = this.toPoint(px, pz, half)
      if (gap < Infinity) return { gap, v: same ? v : 0 }
    }
    return { gap: Infinity }
  }
}

