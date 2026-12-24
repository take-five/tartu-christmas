import { foesOf } from '../../src/traffic/rules.js'

/** Slower than this a vehicle waits, in m/s. */
const STANDS = 0.5
/** A crossing counts for vehicles that are at most this far before it, in metres. */
const [REACH, INSIDE] = [250, 45]
/** A vehicle that stood this long without a pause is in a deadlock, in seconds. */
const DEADLOCK = 200

/** The seconds that cars and buses stand before each crossing. A crossing is the number of a plan of lights, or `j` and the number of a junction without lights. */
export class Waits {
  /** Finished waits: { at, kind, wait }. Vehicles that did not wait count too. */
  list = []
  queues = new Map()
  deadlocks = new Map()
  #open = new Map()
  #counts = 0

  constructor({ data, streets }) {
    Object.assign(this, { data, streets })
    this.lit = new Map()
    for (const street of streets.list) for (const { way, s, plan } of street.gates) {
      const [junction, left] = way > 0 ? [street.b, street.length - s] : [street.a, s]
      if (junction >= 0 && left < INSIDE + 15) this.lit.set(junction, this.#leader(plan))
    }
  }

  /** Crossings beside a large junction belong to it. */
  #leader(plan) {
    return this.data.plans[plan].follows ?? plan
  }

  #crossingOfCar({ path, k, s, size }) {
    for (let i = k, d = -s; i < path.length && d < REACH; d += path[i++].line.length) {
      const piece = path[i]
      const gate = piece.gates.find((g) => d + g.s > size.front - 1)
      if (gate) return this.#leader(gate.plan)
      if (piece.junction === undefined) continue
      if (this.lit.has(piece.junction)) return this.lit.get(piece.junction)
      if (foesOf(piece, this.streets.junction(piece.junction)).some((f) => !f.sibling)) return `j${piece.junction}`
    }
    return null
  }

  #crossingOfBus({ track, s, size }) {
    const gate = track.gates.find((g) => g.s > s + size.front - 1 - INSIDE && g.s < s + REACH)
    return gate ? this.#leader(gate.plan) : null
  }

  #close(vehicle) {
    const { at, kind, wait } = this.#open.get(vehicle)
    this.#open.delete(vehicle)
    if (at !== null) this.list.push({ at, kind, wait })
  }

  #note(vehicle, kind, at, waits, dt) {
    if (this.#open.get(vehicle)?.at !== at) {
      if (this.#open.has(vehicle)) this.#close(vehicle)
      this.#open.set(vehicle, { at, kind, wait: 0 })
    }
    if (!waits) return
    this.#open.get(vehicle).wait += dt
    this.standing.set(at, (this.standing.get(at) ?? 0) + 1)
    if (vehicle.blocked > DEADLOCK) this.deadlocks.set(vehicle, { at, kind, x: vehicle.place.x, z: vehicle.place.z, blocked: vehicle.blocked })
  }

  /** Call at equal times. */
  look({ cars, buses }, dt) {
    this.standing = new Map()
    for (const car of cars) this.#note(car, 'car', this.#crossingOfCar(car), car.v < STANDS, dt)
    for (const bus of buses) this.#note(bus, 'bus', this.#crossingOfBus(bus), bus.v < STANDS && !bus.standing && !bus.by?.standing, dt)
    const here = new Set([...cars, ...buses])
    for (const vehicle of [...this.#open.keys()]) if (!here.has(vehicle)) this.#close(vehicle)
    this.#counts++
    for (const [at, count] of this.standing) {
      const queue = this.queues.get(at) ?? { sum: 0, most: 0 }
      this.queues.set(at, { sum: queue.sum + count, most: Math.max(queue.most, count) })
    }
  }

  /** Ends the waits that go on. */
  finish() {
    for (const vehicle of [...this.#open.keys()]) this.#close(vehicle)
    for (const queue of this.queues.values()) queue.mean = queue.sum / this.#counts
    return this
  }
}

/** Number, mean, 95 % and longest of a list of waits. */
export function summary(list) {
  const waits = list.map((w) => w.wait).sort((a, b) => a - b)
  return { count: waits.length, mean: waits.reduce((sum, w) => sum + w, 0) / (waits.length || 1), most95: waits[Math.floor(waits.length * 0.95)] ?? 0, most: waits.at(-1) ?? 0 }
}
