import { pointAt } from '../bus/Track.js'
import { insideOf } from '../bus/place.js'
import { Crossings, gapTo } from './crossings.js'
import { pointOn } from './network.js'

/** Vehicles farther away than this from a person are not looked at, in metres. */
const SIGHT = 90
/** Metres between two tested points on the way of a vehicle. */
const PROBE = 1.5
/** Slower vehicles count as standing, in m/s. */
const STANDS = 0.5
/** Free room between a person and the side of a vehicle. */
const SIDE = 0.45
/** Seconds between a person and a vehicle at the same place, when the person is first and when the vehicle is. */
const [BEFORE, AFTER] = [1.6, 0.8]
/** Drivers brake for people when they need no more than this, in m/s², after this time in seconds. */
const [SOFT, REACTION] = [2.4, 0.5]
/** Drivers keep this part of the crossing in front of a person free, in metres. */
const CLAIM = 5
/** The slowest people get the green time for a start as well. */
const LAST_START = 8

/** The front axle of a vehicle after `d` more metres. */
const axleOf = (v, d) => (v.pointAt ? v.pointAt(d) : pointAt(v.track, v.s + d, v.detour))
const canStop = (v, way) => way > (v.v * v.v) / (2 * SOFT) + v.v * REACTION

/** Whether the body of a vehicle is at a place, or nearly. */
export function covers({ place, size }, x, z) {
  const [right, back] = insideOf(place, x, z)
  return Math.abs(right) < size.width / 2 + 0.2 && back > -size.wheelbase / 2 - size.front - 0.4 && back < size.wheelbase / 2 + size.rear + 0.4
}

/** What people know about the streets that they cross: the lights, and the vehicles that come. */
export class Road {
  /** Moving vehicles: cars, and buses with their track. */
  vehicles = []

  constructor({ traffic, signals, plans }) {
    this.signals = signals
    this.crossings = new Crossings(traffic.streets.list, plans)
  }

  along(edge) {
    return this.crossings.along(edge)
  }

  /**
   * True when a person may step on the street now. `way` is { to: [x, z], length } from the person to the other side.
   * `asked` tells that the person has waited long enough for the cars to let them cross.
   */
  isOpen(p, { gate, length }, way, asked) {
    if (gate) {
      const need = Math.min(length / p.pace, this.signals.window(gate) - LAST_START)
      if (this.signals.walk(gate) !== 'walk' || this.signals.timeLeft(gate) < need) return false
    }
    return this.isFree(p, way, Boolean(gate) || asked)
  }

  /** True when no vehicle meets a person on a straight way. With `trust` only those count that can not stop any more. */
  isFree({ x, z, pace }, { to, length }, trust) {
    const size = Math.hypot(to[0] - x, to[1] - z) || 1
    const [ux, uz] = [(to[0] - x) / size, (to[1] - z) / size]
    const seconds = length / pace + BEFORE
    return !this.vehicles.some((v) => {
      if (v.v < STANDS || Math.abs(v.place.x - x) > SIGHT || Math.abs(v.place.z - z) > SIGHT) return false
      const { front, rear, wheelbase, width } = v.size
      for (let d = 0; d < v.v * seconds + front; d += PROBE) {
        const [ax, az] = axleOf(v, d)
        const along = (ax - x) * ux + (az - z) * uz
        if (along < -width / 2 - SIDE || along > length + width / 2 || Math.abs((az - z) * ux - (ax - x) * uz) > width / 2 + SIDE) continue
        if (trust && canStop(v, d - front)) return false
        const mine = Math.max(0, along) / pace
        if ((d - front) / v.v < mine + BEFORE && (d + wheelbase + rear) / v.v > mine - AFTER) return true
      }
      return false
    })
  }

  /** The parts of the crossings that drivers keep free: in front of people on the street, and where somebody has waited for long. */
  claimsOf(people) {
    return people.flatMap((p) => {
      const way = p.street ? p.crossingWay : p.asks ? p.asks : null
      if (!way) return []
      const size = Math.hypot(way.to[0] - p.x, way.to[1] - p.z)
      const share = p.asks ? 1 : Math.min(1, CLAIM / (size || 1))
      return size < 0.3 ? [] : [{ a: [p.x, p.z], b: [p.x + (way.to[0] - p.x) * share, p.z + (way.to[1] - p.z) * share], asks: !p.street }]
    })
  }
}

/** The way from a person to the end of a crossing on their piece of the path. */
export function wayOver(p, crossing) {
  const { from, to, length } = crossing
  const end = pointOn(p.edge, p.dir > 0 ? to : from)
  const away = Math.hypot(end.x - p.x, end.z - p.z)
  // The piece can end in the middle of the street, which goes on behind it.
  const isOpen = gapTo(crossing, end.x, end.z) < -1
  const [dx, dz] = away > 0.5 ? [(end.x - p.x) / away, (end.z - p.z) / away] : [end.dx * p.dir, end.dz * p.dir]
  const whole = isOpen ? length : away
  return { to: [p.x + dx * whole, p.z + dz * whole], length: whole }
}
