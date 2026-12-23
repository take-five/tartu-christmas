import test from 'node:test'
import assert from 'node:assert/strict'
import { Carriage } from '../../src/carriage/Carriage.js'
import { Ride } from '../../src/carriage/Ride.js'
import { SIZE } from '../../src/carriage/size.js'
import { insideOf } from '../../src/bus/place.js'
import { Interactions } from '../../src/interactions/Interactions.js'
import { distanceTo } from '../../src/vehicles/outline.js'
import { walkerIn } from '../support/walk.js'
import { loadTown } from '../town/town.js'

const city = loadTown([0, 0], [-1, 0], [0, -1], [-1, -1])
const newWalker = walkerIn(city)
const DT = 1 / 30

/** A player beside the waiting carriage, who looks at it. */
function atStand(around) {
  const carriage = new Carriage(city.terrain)
  const { x, z, dx, dz } = carriage.place
  const walker = newWalker(x + dz * 2.3, z - dx * 2.3)
  walker.yaw = Math.atan2(walker.x - x, walker.z - z)
  const interactions = new Interactions({ walker })
  const ride = new Ride(carriage, walker, around)
  interactions.add(() => ride.offers)
  const run = (seconds, each = () => {}) => {
    for (let i = 0; i < seconds / DT; i++) {
      carriage.update(DT, { mayLeave: ride.isOn })
      ride.update(DT)
      walker.update(DT)
      each()
    }
  }
  return { carriage, walker, interactions, ride, run }
}
const stands = ({ carriage, walker, ride }) => {
  assert.ok(!ride.isOn && !walker.seat && !walker.free)
  assert.deepEqual(walker.pushed(walker.x, walker.z), [walker.x, walker.z])
  assert.ok(walker.isGround(walker.x, walker.z))
  assert.ok(carriage.outlines.every((ring) => distanceTo(ring, walker.x, walker.z) > 0.35))
}

test('the player pays beside the carriage, and sits behind the driver', () => {
  const world = atStand()
  const { carriage, walker, interactions, ride, run } = world
  interactions.update()
  assert.match(interactions.current.text, /10 €/)
  assert.ok(interactions.act())
  assert.match(ride.text, /^You pay 10 €/)
  run(8)
  assert.equal(ride.text, 'E: get off')
  assert.ok(carriage.v > 1)
  const [right, back] = insideOf(carriage.place, walker.x, walker.z)
  assert.ok(Math.abs(right) < SIZE.width / 2 && back > 0 && back < 1)
  assert.ok(walker.y - carriage.pose.y > 1.6 && walker.y - carriage.pose.y < 2.1)
  assert.deepEqual(ride.offers, [])
})

test('the player can get off on the way, and the carriage goes on without them', () => {
  for (const after of [25, 70, 130, 190, 250]) {
    const world = atStand()
    const { carriage, ride, run, walker } = world
    ride.getOn()
    run(after)
    ride.getOff()
    assert.equal(carriage.mode, 'holds')
    run(6)
    if (ride.isOn) {
      // A narrow place: the driver goes on, and the player tries again.
      run(10)
      ride.getOff()
      run(6)
    }
    stands(world)
    const { x, z } = walker
    run(8)
    assert.ok(carriage.v > 1)
    assert.deepEqual([walker.x, walker.z], [x, z])
  }
})

test('nobody gets off in front of a car', () => {
  const car = { v: 0, size: { width: 60 }, place: null }
  const { carriage, ride, run } = atStand(() => ({ vehicles: [car] }))
  ride.getOn()
  run(20)
  car.place = carriage.place
  ride.getOff()
  run(5)
  assert.ok(ride.isOn)
  assert.ok(carriage.v > 0, 'the driver goes on')
})

test('at the end of the round the player stands on the square again', () => {
  const world = atStand()
  world.ride.getOn()
  world.run(330)
  assert.equal(world.carriage.mode, 'waits')
  stands(world)
})

test('a jump to another place and a flight end the ride', () => {
  const jump = atStand()
  jump.ride.getOn()
  jump.run(20)
  jump.walker.show({ from: [60, 3, -40], to: [70, 3, -40] })
  jump.run(1)
  assert.ok(!jump.ride.isOn && jump.carriage.v > 1)
  assert.ok(Math.hypot(jump.walker.x - 60, jump.walker.z + 40) < 1)

  const flight = atStand()
  flight.ride.getOn()
  flight.run(20)
  flight.walker.held.add('Space')
  flight.ride.flyOff()
  flight.run(1)
  assert.ok(!flight.ride.isOn && flight.walker.free && flight.walker.y - flight.walker.floor > 4)
})

test('there is no offer while the carriage is on its way', () => {
  const { carriage, ride, run } = atStand()
  assert.ok(ride.offers.length > 0)
  carriage.start(0)
  for (let i = 0; i < 300; i++) carriage.update(DT)
  assert.deepEqual(ride.offers, [])
  assert.ok(!ride.getOn())
  run(0)
})
