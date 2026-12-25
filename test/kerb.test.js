import test from 'node:test'
import assert from 'node:assert/strict'
import { Road, covers } from '../src/people/Road.js'
import { connect } from '../src/people/network.js'
import { Strollers } from '../src/people/strollers.js'
import { rng } from '../src/random.js'
import { Signals } from '../src/traffic/Signals.js'
import { Streets } from '../src/traffic/Streets.js'
import { Traffic } from '../src/traffic/Traffic.js'
import { distanceTo, outline } from '../src/vehicles/outline.js'
import { steadyClock } from './clock.js'

const clips = { walk: { row: 0, frames: 30, duration: 1, speed: 1.2 }, idle: { row: 31, frames: 60, duration: 2, speed: 0 } }
const who = { character: { clips }, acts: { walk: 'walk', idle: 'idle', talk: 'idle' }, scale: 1 }
const NOBODY = { x: 1e4, z: 1e4 }

/** A street of 600 m to the east, with a path from north to south over it at x = 300. */
function crossing({ lit = false, cars = [] } = {}) {
  const plans = lit ? [{ gates: [[1, 2900, 0], [-1, 3100, 0]], walks: [[3000, 0, 0, 37, 0]] }] : []
  const streets = new Streets({ streets: [[[0, 0, 6000, 0], 74, 1, 1, 50, 5, 0, -1, -1]], turns: [], plans })
  const signals = new Signals(plans)
  const traffic = new Traffic(streets, signals, { now: steadyClock() })
  const strollers = new Strollers({ network: connect([{ kind: 'footway', y: 0, line: [[300, -30], [300, 30]], left: '55', right: '55' }]), walk: () => 0, random: rng(5) })
  const road = strollers.road = new Road({ traffic, signals, plans })
  strollers.covered = (x, z) => road.vehicles.find((v) => covers(v, x, z))
  const person = strollers.create(who, strollers.network.edges[0], 18)
  Object.assign(person, { dir: 1, heading: 0, x: 300, z: -12, nextLook: 1e6 })
  let clock = 0
  const step = () => {
    signals.clock = clock += 0.1
    road.vehicles = cars
    cars.forEach((car) => car.step?.(0.1))
    strollers.step(person, 0.1, NOBODY, [person])
    return clock
  }
  return { signals, person, step, road, traffic }
}

/** A vehicle that drives to the east on the near lane. */
const car = (x, v) => ({
  v, place: { x, z: -1.85, dx: 1, dz: 0 }, size: { width: 1.8, wheelbase: 2.6, front: 0.9, rear: 1 },
  pointAt(d) { return [this.place.x + 1.3 + d, this.place.z] },
  step(dt) { this.place = { ...this.place, x: this.place.x + this.v * dt } },
})

test('a person waits at the kerb on red, and crosses on green', () => {
  const { signals, person, step } = crossing({ lit: true })
  const gate = { plan: 0, stage: 0 }
  let [waited, crossed] = [0, null]
  for (let i = 0; i < 1500 && person.z < 6; i++) {
    const t = step()
    if (person.waits) {
      waited += 0.1
      assert.ok(person.z < -3.7, `${person.z}`)
    }
    if (person.z > -3.6 && crossed === null) {
      crossed = t
      assert.equal(signals.walk(gate, t), 'walk')
    }
    if (person.z > -3.6 && person.z < 3.6) assert.ok(signals.stops(gate, t), `cars have green at ${t}`)
  }
  assert.ok(waited > 10 && crossed !== null && person.z >= 6, `${waited}, ${crossed}, ${person.z}`)
})

test('a person who is on the street when the light changes goes on to the other side', () => {
  const { signals, person, step } = crossing({ lit: true })
  Object.assign(person, { s: 31, z: 0 })
  assert.equal(signals.walk({ plan: 0, stage: 0 }, 0), 'stop')
  for (let i = 0; i < 60; i++) step()
  assert.ok(person.z > 4.5, `${person.z}`)
})

test('away from the lights a person lets a car pass before they step on the street', () => {
  const cars = [car(240, 11)]
  const { person, step } = crossing({ cars })
  let waited = 0
  for (let i = 0; i < 300 && person.z < 6; i++) {
    step()
    if (person.waits) waited += 0.1
    const [{ place }] = cars
    assert.ok(Math.hypot(place.x - person.x, place.z - person.z) > 1.4, `${place.x}, ${person.z}`)
    if (Math.abs(place.x - person.x) < 6) assert.ok(person.z < -3 || person.z > 0, `${person.z}`)
  }
  assert.ok(person.z >= 6 && waited < 12, `${person.z} after ${waited} s`)
})

test('cars let a person cross who waits at a crossing without lights', () => {
  const { person, step, road, traffic } = crossing()
  traffic.streets.list[0].busy = 45
  traffic.fill(300, 60)
  traffic.update(0.1, 300, 60)
  let [waited, closest] = [0, Infinity]
  for (let i = 0; i < 900 && person.z < 6; i++) {
    traffic.obstacles = [{ x: person.x, z: person.z, r: 0.2, yields: !person.street }]
    traffic.claims = road.claimsOf([person])
    traffic.update(0.1, 300, 60)
    step()
    road.vehicles = traffic.cars
    if (person.waits) waited += 0.1
    for (const c of traffic.cars) if (c.v > 0.5) closest = Math.min(closest, distanceTo(outline(c.place, c.type), person.x, person.z))
  }
  assert.ok(person.z >= 6 && waited < 25, `${person.z} after ${waited} s`)
  assert.ok(closest > 0.2, `${closest}`)
})
