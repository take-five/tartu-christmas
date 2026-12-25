import test from 'node:test'
import assert from 'node:assert/strict'
import { Signals } from '../../src/traffic/Signals.js'
import { Streets } from '../../src/traffic/Streets.js'
import { RING, Traffic } from '../../src/traffic/Traffic.js'
import { distanceBetween, distanceTo, outline } from '../../src/vehicles/outline.js'
import { steadyClock } from '../clock.js'
import { read } from '../town/town.js'
import { away, busRing, carRing, isOnOneLevel } from './Faults.js'
import { driveAround } from './drive.js'

const data = read('traffic')
/** Cars and buses around a place. `each(world)` runs twice a second. */
const run = (place, seconds, each) => driveAround(place, seconds, (world) => Math.round(world.seconds * 10) % 5 || each(world))

// Riia and Turu, Riia and Vaksali, the ring road at Lõunakeskus, and Kalda tee.
for (const place of [[381, 239], [-542, 1105], [-2300, 2300], [1800, 960]]) test(`at ${place} cars and buses do not touch, nobody jumps, and the traffic flows`, () => {
  const last = new Map()
  let [moved, seen] = [0, 0]
  run(place, 420, ({ traffic, fleet, seconds }) => {
    const { cars, buses } = traffic
    const rings = cars.map(carRing)
    cars.forEach((car, i) => {
      const before = last.get(car.id)
      if (before) assert.ok(Math.hypot(car.place.x - before[0], car.place.z - before[1]) < 12, `car ${car.id} jumps`)
      last.set(car.id, [car.place.x, car.place.z])
      seen++
      if (car.v > 1) moved++
      for (let k = 0; k < i; k++) if (away(car, cars[k]) < 9 && car.onDeck === cars[k].onDeck) assert.ok(distanceBetween(rings[i], rings[k]) > 0, `${car.type} and ${cars[k].type} at ${car.place.x}, ${car.place.z} after ${seconds} s`)
      for (const bus of buses) if (away(car, bus) < 11 && !car.squeezes && isOnOneLevel(car, bus)) {
        assert.ok(distanceBetween(rings[i], busRing(bus.place)) > 0, `line ${bus.trip.line} and ${car.type} at ${car.place.x}, ${car.place.z} after ${seconds} s`)
      }
      // Some buses wait more than four minutes at a stop where nobody can pass them.
      assert.ok(car.blocked < 320, `a car stands at ${car.place.x}, ${car.place.z}`)
    })
    fleet.buses.forEach((a, i) => fleet.buses.slice(0, i).forEach((b) => away(a, b) < 12.5 && assert.ok(distanceBetween(busRing(a.place), busRing(b.place)) > 0, `lines ${a.trip.line} and ${b.trip.line}`)))
  })
  assert.ok(last.size > 60, `${last.size} cars`)
  assert.ok(moved / seen > 0.3, `${moved / seen}`)
})

test('cars come into being and leave where the fog hides them, and stop at red lights', () => {
  const [x, z] = [381, 239]
  let known = null
  let [stops, reds] = [0, 0]
  const ahead = new Map()
  run([x, z], 150, ({ traffic, signals }) => {
    const now = new Map(traffic.cars.map((c) => [c.id, c]))
    const far = (car) => Math.hypot(car.place.x - x, car.place.z - z) > 480 - RING - 15
    if (known) {
      for (const [id, car] of now) if (!known.has(id)) assert.ok(far(car), `a car appears at ${car.place.x}, ${car.place.z}`)
      for (const [id, car] of known) if (!now.has(id)) assert.ok(far(car) || car.piece.to < 0, `a car vanishes at ${car.place.x}, ${car.place.z}`)
    }
    known = now
    for (const car of now.values()) for (const gate of car.piece.gates) {
      const [key, gap] = [`${car.id} ${gate.plan} ${gate.stage}`, gate.s - car.s - car.size.front]
      if (ahead.get(key) > 0.5 && gap < -0.5) {
        reds++
        assert.notEqual(signals.light(gate), 'red', `car ${car.id} passes a red light`)
      }
      if (gap > 0 && gap < 4 && car.v < 0.1) stops++
      ahead.set(key, gap)
    }
  })
  assert.ok(stops > 20 && reds > 20, `${stops}, ${reds}`)
})

test('after a jump nobody sees the cars before all of them are on their way', () => {
  const streets = new Streets(data)
  const traffic = new Traffic(streets, new Signals(data.plans), { now: steadyClock() })
  const places = [[381, 239], [-100, 0], [381, 239]]
  for (const [x, z] of places) {
    let frames = 0
    traffic.update(0, x, z)
    // Another jump can come before the cars are there.
    if (x < 0) continue
    while (traffic.arriving) {
      assert.deepEqual(traffic.cars, [])
      traffic.update(0, x, z)
      frames++
    }
    assert.ok(frames > 1 && traffic.cars.length > 10, `${frames} frames, ${traffic.cars.length} cars`)
    assert.ok(traffic.cars.some((c) => Math.hypot(c.place.x - x, c.place.z - z) < traffic.sight - RING))
  }
  // Cars of the places before do not block a lane.
  const known = new Set(traffic.cars)
  for (const street of streets.list) for (const lane of [...street.lanes.values()].flat()) assert.ok(lane.cars.every((c) => known.has(c)))
})

test('a slow computer needs more frames for the cars of a new place, and only the clock decides how many', () => {
  const framesWith = (now) => {
    const traffic = new Traffic(new Streets(data), new Signals(data.plans), { now })
    let frames = 1
    for (traffic.update(0, 381, 239); traffic.arriving; frames++) traffic.update(0, 381, 239)
    return [frames, traffic.cars.length]
  }
  const [[fast, all], [slow, same]] = [framesWith(steadyClock(0)), framesWith(steadyClock(2))]
  assert.deepEqual([fast, all > 10, same], [2, true, all])
  assert.ok(slow > 60, `${slow} frames`)
  assert.deepEqual(framesWith(steadyClock(2)), [slow, all])
})

/** One street of 600 m to the east, seen from far away. */
function shortStreet() {
  const streets = new Streets({ streets: [[[0, 0, 6000, 0], 74, 1, 1, 50, 5, 40, -1, -1]], turns: [] })
  const traffic = new Traffic(streets, new Signals(), { now: steadyClock() })
  traffic.fill(300, 60)
  traffic.update(0.1, 300, 60)
  return traffic
}

test('cars stop for the player on the road, and drive on when the road is free', () => {
  const traffic = shortStreet()
  const [player, side] = [{ x: 420, z: 1.95, r: 0.4 }, []]
  traffic.obstacles = [player]
  for (let t = 0; t < 40; t += 0.1) {
    traffic.update(0.1, 300, 60)
    for (const car of traffic.cars) assert.ok(distanceTo(outline(car.place, car.type), player.x, player.z) > player.r, `${car.place.x}`)
    side.push(...traffic.cars.filter((c) => c.place.dx > 0 && c.v === 0 && c.place.x < 420 && c.place.x > 405))
  }
  assert.ok(side.length > 0)
  traffic.obstacles = []
  for (let t = 0; t < 8; t += 0.1) traffic.update(0.1, 300, 60)
  assert.ok(traffic.cars.some((c) => c.place.x > 425 && c.place.x < 480 && c.place.dx > 0 && c.v > 3))
})

test('cars keep away from a vehicle that somebody else drives', () => {
  const traffic = shortStreet()
  const guest = { place: { x: 300, z: 1.95, dx: 1, dz: 0 }, size: { width: 1.8, wheelbase: 2.6, front: 0.9, rear: 1 }, v: 3 }
  traffic.guests = [guest]
  for (let t = 0; t < 60; t += 0.1) {
    guest.place = { ...guest.place, x: guest.place.x + 0.3 }
    traffic.update(0.1, 300, 60)
    for (const car of traffic.cars) assert.ok(distanceBetween(outline(car.place, car.type), outline(guest.place, 'small')) > 0, `${car.place.x} and ${guest.place.x}`)
  }
})

test('cars leave a street that comes back to its own junction', () => {
  // A square of 400 m, and a street that leads away from its corner.
  const around = new Streets({ streets: [[[0, 0, 1000, 0, 0, 1000, -1000, 0, 0, -1000], 55, 1, 1, 40, 1, 60, 0, 0], [[0, 0, -3000, 0], 55, 1, 1, 40, 1, 0, 0, -1]], turns: [[1, 1, 1, 2, -1, -1, -1, 2, -2, 1, -2, -1]] })
  const traffic = new Traffic(around, new Signals(), { now: steadyClock() })
  traffic.fill(0, 0)
  assert.ok(traffic.cars.length > 5)
  for (const car of traffic.cars) assert.ok(car.path.every((piece, i) => !i || !piece.street || piece.street !== car.path[i - 2]?.street), 'a car drives around again')
})
