import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Fleet } from '../../src/bus/Fleet.js'
import { Ride } from '../../src/bus/Ride.js'
import { Timetable } from '../../src/bus/Timetable.js'
import { insideOf } from '../../src/bus/place.js'
import { poseOf, wheelsOf } from '../../src/bus/pose.js'
import { SEATS } from '../../src/bus/seats.js'
import { BUS, FRONT, REAR } from '../../src/bus/size.js'
import { inside } from '../../src/geo/polygon.js'
import { Interactions } from '../../src/interactions/Interactions.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { keyOf, tileOf } from '../../src/tiles/grid.js'
import { index, loadTown } from '../town/town.js'
import { rides, tracks } from './rides.js'

globalThis.addEventListener ??= () => {}
globalThis.document ??= { addEventListener() {} }
const { Walker } = await import('../../src/player/Walker.js')
const city = loadTown(...index.chunks.map(([cx, cz]) => [cx, cz]))
const { terrain } = city
const timetable = new Timetable(rides)
const START = 16 * 3600 + 50 * 60

const built = new Map()
const collidersAt = (tx, tz) => {
  const key = keyOf(tx, tz)
  if (!built.has(key)) built.set(key, buildTile(tx, tz, false, city).colliders)
  return built.get(key)
}
const world = { city, isOpen: () => true, collidersAround: (x, z) => {
  const [tx, tz] = tileOf(x, z)
  return [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((k) => collidersAt(tx + i, tz + k)))
} }
const newWalker = (extra = {}) => new Walker(new THREE.PerspectiveCamera(), { addEventListener() {} }, { ...world, ...extra })
/** A bus that stands with open doors at a stop of a pattern, without the rest of the fleet. */
function atStop(pattern, i, walker) {
  const fleet = new Fleet(timetable, (k) => tracks[k])
  const trip = timetable.trips.find((t) => t.pattern === pattern)
  fleet.start(START)
  const Bus = fleet.buses[0].constructor
  const bus = new Bus({ trip, shift: 0, key: 'test' }, tracks[pattern], 1)
  bus.next = i
  bus.moveTo(bus.target(i))
  bus.stand()
  bus.doors = 1
  bus.pose = poseOf(bus, terrain, null, 0)
  fleet.buses = [bus]
  return { bus, ride: new Ride(fleet, walker) }
}

test('the wheels of every pattern are on the ground or on a deck, and the road has no step under them', () => {
  let decks = 0
  for (const track of tracks) {
    let last = null
    for (let s = 8; s < track.length; s += 2) {
      const bus = { track, s, place: null }
      const [i, j] = [Math.floor(s), Math.max(0, Math.floor(s - BUS.wheelbase))]
      const size = Math.hypot(track.x[i] - track.x[j], track.z[i] - track.z[j]) || 1
      bus.place = { x: (track.x[i] + track.x[j]) / 2, z: (track.z[i] + track.z[j]) / 2, dx: (track.x[i] - track.x[j]) / size, dz: (track.z[i] - track.z[j]) / size }
      const wheels = wheelsOf(bus, terrain)
      const ground = terrain.ground(track.x[i], track.z[i])
      if (track.deck[i]) decks++
      else assert.ok(Math.abs(wheels.front - ground) < 1, `${track.x[i]}, ${track.z[i]}: ${wheels.front - ground}`)
      assert.ok(wheels.front > terrain.level, 'a bus in the river')
      assert.ok(Math.abs(wheels.front - wheels.rear) / BUS.wheelbase < 0.2, `slope at ${track.x[i]}, ${track.z[i]}: ${wheels.front - wheels.rear}`)
      if (last !== null) assert.ok(Math.abs(wheels.front - last) < 1.1, `step at ${track.x[i]}, ${track.z[i]}`)
      last = wheels.front
    }
  }
  assert.ok(decks > 500, `${decks}`)
})

test('the player gets on and off at every stop of every bus, and stands on open ground beside it', () => {
  const walker = newWalker()
  const places = new Set()
  for (const [k, { stops }] of rides.patterns.entries()) for (let i = 0; i < stops.length; i++) {
    const key = `${Math.round(tracks[k].x[tracks[k].stops[i]])},${Math.round(tracks[k].z[tracks[k].stops[i]])}`
    if (places.has(key)) continue
    places.add(key)
    const { bus, ride } = atStop(k, i, walker)
    const where = `line ${bus.trip.line}, ${rides.stops[stops[i][0]]}`
    ride.getOn(bus)
    walker.update(0.016)
    assert.equal(ride.use(), true)
    const { x, z } = walker
    const [right, back] = insideOf(bus.place, x, z)
    assert.ok(right > BUS.width / 2 + 0.5 && right < 9 && back > FRONT - 5 && back < REAR + 5, `${where}: ${right}, ${back}`)
    assert.deepEqual(walker.pushed(x, z), [x, z], where)
    assert.ok(walker.isGround(x, z), where)
    assert.ok(!city.buildingLookup.at(x, z, 0.3).some((b) => inside(b.ring, x, z)), where)
    assert.ok(Math.abs(walker.floor - bus.pose.y) < 1.2, `${where}: ${walker.floor - bus.pose.y}`)
    if (i === stops.length - 1) continue
    assert.equal(ride.near, bus, `${where}: cannot get on again`)
    walker.held.add('KeyW')
    for (const yaw of [0, 1.6, 3.1, 4.7]) for (let t = 0; t < 20; t++) Object.assign(walker, { yaw }).update(1 / 60)
    walker.held.clear()
    assert.ok(Math.hypot(walker.x - x, walker.z - z) < 2)
  }
  assert.ok(places.size > 400, `${places.size}`)
})

test('the stop signs stand beside the front doors, within reach of the player', () => {
  const signs = new Map([...city.town.chunks.values()].flatMap((chunk) => chunk.stops).map((stop) => [stop.id, stop]))
  const away = rides.patterns.flatMap(({ stops }, k) => stops.map(([id], i) => {
    const { x, z } = signs.get(id)
    return Math.hypot(x - tracks[k].x[tracks[k].stops[i]], z - tracks[k].z[tracks[k].stops[i]])
  })).sort((a, b) => a - b)
  assert.ok(away.at(-1) < 10, `${away.at(-1)}`)
  // Where streets join, the sign stands beside the way of all lines.
  assert.ok(away[Math.floor(away.length * 0.93)] < 5)
})

test('on board the view stays at the seat and turns with the bus, and the doors keep the player inside between stops', () => {
  const walker = newWalker()
  const { bus, ride } = atStop(0, 2, walker)
  ride.getOn(bus)
  let turned = 0
  let last = null
  for (let t = 0; t < 40; t += 1 / 30) {
    ride.fleet.step(1 / 30, ride.before(1 / 30))
    bus.pose = poseOf(bus, terrain, bus.pose, 1 / 30)
    ride.after(1 / 30)
    walker.update(1 / 30)
    const { x, z } = walker.camera.position
    const [right, back] = insideOf(bus.place, x, z)
    assert.ok(Math.abs(right - SEATS[0].x) < 0.15 && Math.abs(back - SEATS[0].z) < 0.3, `${right}, ${back}`)
    const relative = walker.yaw - Math.atan2(-bus.place.dx, -bus.place.dz)
    assert.ok(Math.abs(Math.sin((relative - SEATS[0].yaw) / 2)) < 1e-6)
    if (last !== null) turned = Math.max(turned, Math.abs(walker.camera.position.y - last))
    last = walker.camera.position.y
    if (!bus.open) assert.equal(ride.use(), false)
  }
  assert.ok(turned < 0.05, `the eyes jump by ${turned} m`)
  assert.equal(ride.bus, bus)
})

test('keys on board change the seat but do not lift the player, and a view button ends the ride', () => {
  const walker = newWalker()
  const { bus, ride } = atStop(0, 2, walker)
  ride.getOn(bus)
  walker.held.add('Space').add('KeyW')
  for (let t = 0; t < 60; t++) walker.update(1 / 60)
  assert.equal(walker.free, false)
  assert.ok(Math.abs(insideOf(bus.place, walker.x, walker.z)[1] - SEATS[0].z) < 0.1)
  ride.changeSeat(1)
  walker.update(1 / 60)
  assert.ok(Math.abs(insideOf(bus.place, walker.x, walker.z)[1] - SEATS[1].z) < 0.1)
  walker.held.clear()
  ride.end()
  walker.show({ from: [118, 1.7, 0], to: [20, 7, 0] })
  walker.update(1 / 60)
  assert.equal(ride.bus, null)
  assert.ok(Math.hypot(walker.x - 118, walker.z) < 0.1)
  assert.equal(ride.use(), false, 'no bus is near')
})

test('at the end of the line the player is put off after a while', () => {
  const walker = newWalker()
  const { bus, ride } = atStop(0, tracks[0].stops.length - 1, walker)
  ride.bus = bus
  ride.changeSeat(1)
  ride.over = 0
  assert.deepEqual(ride.news, { stop: 'Nõlvaku', next: 'Nõlvaku', end: true })
  for (let t = 0; t < 120 && ride.bus; t += 0.1) {
    ride.fleet.step(0.1, ride.before(0.1))
    ride.after(0.1)
    if (ride.bus) walker.update(0.1)
  }
  assert.equal(ride.bus, null)
  assert.equal(walker.seat, null)
})

test('a way to a ride exists for every line: the player waits on open ground, and the bus comes within two minutes', () => {
  const walker = newWalker()
  const fleet = new Fleet(timetable, (k) => tracks[k])
  const ride = new Ride(fleet, walker)
  fleet.start(START)
  for (const name of new Set(rides.patterns.map((p) => `${p.line}|${p.to}`))) {
    const [line, to] = name.split('|')
    const found = ride.find(line, to)
    if (found.clock) fleet.start(found.clock)
    const { x, z } = ride.waitingPlace(found)
    walker.stand({ x, z, yaw: 0 })
    assert.deepEqual(walker.pushed(x, z), [x, z], name)
    const from = fleet.clock
    while (!ride.near || ride.near.trip.line !== line) {
      fleet.step(0.5, ride.before(0.5))
      assert.ok(fleet.clock - from < 240, `${name} does not come to ${rides.stops[found.trip.ids[found.i]]}`)
    }
    assert.ok(ride.use(), name)
    assert.equal(ride.bus.trip.to, to)
    ride.end()
    walker.seat = null
  }
})

/** Rides from one stop for some minutes. Returns the seconds between the closed doors of one stop and the next, and the stand times. */
function standTimes(ride, bus, stops) {
  const stands = []
  let open = 0
  for (let t = 0; t < 1500 && stands.length < stops; t += 0.1) {
    const { standing } = bus
    ride.fleet.step(0.1, ride.before(0.1))
    if (bus.standing) open += 0.1
    else if (standing) {
      stands.push(open)
      open = 0
    }
  }
  return stands
}

test('the bus of the player leaves soon after the player gets on, and does not wait for the timetable', () => {
  const { bus, ride } = atStop(0, 2, newWalker())
  bus.shift = START - bus.trip.times[2] + 300
  ride.fleet.clock = START
  bus.wait = -60
  ride.getOn(bus)
  assert.equal(ride.leavesIn, 10)
  assert.ok(bus.arrival(3, START) < bus.timeAt(3) - 120, 'the shown time is the time of the timetable')
  const [first, ...later] = standTimes(ride, bus, 6)
  assert.ok(first > 9 && first < 13, `${first}`)
  assert.equal(later.length, 5)
  assert.ok(later.every((s) => s > 8 && s < 13), `${later}`)
  assert.ok(ride.fleet.clock < bus.timeAt(bus.next - 1), 'the bus is not early')
})

test('a bus waits for the timetable again when the player has got off', () => {
  const { bus, ride } = atStop(0, 2, newWalker())
  bus.shift = START - bus.trip.times[2] + 120
  ride.fleet.clock = START
  ride.getOn(bus)
  ride.fleet.step(0.1, ride.before(0.1))
  ride.end()
  assert.equal(ride.leavesIn, null)
  while (bus.standing) ride.fleet.step(0.1, {})
  assert.ok(ride.fleet.clock >= bus.leavesAt(2), 'the bus left too early')
})

test('no departure is shown on the way and at the last stop', () => {
  const { bus, ride } = atStop(0, tracks[0].stops.length - 1, newWalker())
  ride.bus = bus
  assert.equal(ride.leavesIn, null)
  bus.next--
  bus.standing = false
  assert.equal(ride.leavesIn, null)
})

test('E gets on a bus before it accepts an offer, and one press does only one of them', () => {
  const presses = [(ride, interactions) => [ride.use(), interactions.act()], (ride, interactions) => [interactions.act(), ride.use()].reverse()]
  for (const press of presses) {
    const walker = newWalker()
    const { ride, bus } = atStop(0, 1, walker)
    const [x, z] = ride.exit(bus)
    walker.stand({ x, z, yaw: 0 })
    let calls = 0
    const interactions = new Interactions({ walker, isTaken: () => Boolean(ride.near) })
    interactions.add({ x, z, reach: 2, text: 'wave', act: () => calls++ })
    assert.deepEqual(press(ride, interactions), [true, false])
    assert.deepEqual(press(ride, interactions), [true, false], 'the player gets off, and the offer is not accepted by the same key')
    assert.equal(calls, 0)
    bus.doors = 0
    assert.deepEqual(press(ride, interactions), [false, true])
    assert.equal(calls, 1)
  }
})
