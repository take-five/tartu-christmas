import { beside } from '../../src/bus/place.js'
import { BUS, FRONT, REAR } from '../../src/bus/size.js'
import { distanceBetween, outline } from '../../src/vehicles/outline.js'

/** The outlines are a little smaller than the vehicles, because the calculation has steps. */
const SCRATCH = 0.12
const half = BUS.width / 2 - SCRATCH
export const busRing = (place) => [[-half, FRONT], [half, FRONT], [half, REAR], [-half, REAR]].map(([r, b]) => beside(place, r, b))
export const carRing = (car) => outline(car.place, car.type, -SCRATCH)
export const away = (a, b) => Math.hypot(a.place.x - b.place.x, a.place.z - b.place.z)
export const isOnOneLevel = (car, bus) => car.onDeck === bus.track.deck[Math.round(bus.s)] > 0

const note = (list, key, { place }) => list.has(key) || list.set(key, `${key} at ${Math.round(place.x)}, ${Math.round(place.z)}`)

/** What cars must not do: touch another vehicle, or pass a red light. */
export class Faults {
  /** Pairs of vehicles that touched, and cars that passed a red light, with their places. */
  touches = new Map()
  reds = new Map()
  #ahead = new Map()

  /** Call this one at least twice a second. */
  lookForTouches({ cars, buses }) {
    const rings = cars.map(carRing)
    cars.forEach((car, i) => {
      for (let k = 0; k < i; k++) if (away(car, cars[k]) < 9 && car.onDeck === cars[k].onDeck && distanceBetween(rings[i], rings[k]) <= 0) note(this.touches, `${cars[k].id} and ${car.id}`, car)
      for (const bus of buses) if (away(car, bus) < 11 && !car.squeezes && isOnOneLevel(car, bus) && distanceBetween(rings[i], busRing(bus.place)) <= 0) note(this.touches, `line ${bus.trip.line} and ${car.id}`, car)
    })
  }

  /** Call this one after every step, because a car drives some metres while the light changes. */
  lookForReds({ cars }, signals) {
    for (const car of cars) {
      for (const gate of car.piece.gates) {
        // One lane can have two stop lines of the same lights.
        const [key, gap] = [`${car.id} ${gate.plan} ${gate.stage} ${gate.s}`, gate.s - car.s - car.size.front]
        if (this.#ahead.get(key) > 0.5 && gap < -0.5 && signals.light(gate) === 'red') note(this.reds, String(car.id), car)
        this.#ahead.set(key, gap)
      }
    }
  }
}
