import test from 'node:test'
import assert from 'node:assert/strict'
import { Fleet } from '../../src/bus/Fleet.js'
import { Timetable } from '../../src/bus/Timetable.js'
import { beside } from '../../src/bus/place.js'
import { BUS, FRONT, REAR } from '../../src/bus/size.js'
import { buildTrack } from '../../src/bus/Track.js'
import { inside } from '../../src/geo/polygon.js'
import { rides, tracks } from './rides.js'

const START = 16 * 3600 + 50 * 60
const timetable = new Timetable(rides)
const newFleet = (clock = START, options) => {
  const fleet = new Fleet(timetable, (k) => tracks[k], options)
  fleet.start(clock)
  return fleet
}
const half = BUS.width / 2
const outline = (place) => [[-half, FRONT], [half, FRONT], [half, REAR], [-half, REAR]].map(([r, b]) => beside(place, r, b))
const edge = (place) => Array.from({ length: 13 }, (_, i) => [-half, half].map((r) => beside(place, r, FRONT + i))).flat()

test('the timetable has all day lines of a Wednesday evening, and the evening repeats', () => {
  assert.equal(rides.day, '2026-12-23')
  assert.deepEqual([...new Set(timetable.trips.map((t) => t.line))].toSorted((a, b) => a - b), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '31', '69'])
  const keys = (clock) => timetable.running(clock).map(({ trip }) => trip.key).toSorted((a, b) => a - b)
  assert.deepEqual(keys(START), keys(START + rides.period))
  assert.equal(timetable.label(START), '16:50')
  assert.equal(timetable.label(START + rides.period + 60), '16:51')
  assert.ok(timetable.trips.every(({ times, leaves }) => times.every((t, i) => leaves[i] >= t && (!i || t >= leaves[i - 1]))))
})

test('in one hour no two buses share a place, nobody jumps, and all buses keep the order and the times of their stops', () => {
  const fleet = newFleet()
  const seen = new Map()
  const late = []
  let served = 0
  for (let t = 0; t < 3600; t += 0.5) {
    fleet.step(0.5)
    for (const [i, bus] of fleet.buses.entries()) {
      const before = seen.get(bus.key)
      const { x, z } = bus.place
      if (before) {
        assert.ok(Math.hypot(x - before.x, z - before.z) <= 0.5 * 26, `line ${bus.trip.line} jumps`)
        assert.ok(bus.next === before.next || bus.next === before.next + 1, `line ${bus.trip.line} leaves out a stop`)
        assert.ok(bus.next === before.next || before.standing, `line ${bus.trip.line} does not stop`)
        if (bus.next > before.next) {
          served++
          late.push(fleet.clock - bus.leavesAt(before.next))
          assert.ok(before.doors < 0.8 && before.opened, `line ${bus.trip.line} did not open its doors`)
        }
      }
      const opened = bus.standing && (bus.open || (before?.standing && before.opened))
      seen.set(bus.key, { x, z, next: bus.next, standing: bus.standing, doors: bus.doors, opened })
      for (const other of fleet.buses.slice(i + 1)) {
        if (Math.hypot(x - other.place.x, z - other.place.z) > 13) continue
        const body = outline(other.place)
        assert.ok(!edge(bus.place).some((p) => inside(body, ...p)), `lines ${bus.trip.line} and ${other.trip.line} at ${x}, ${z}`)
      }
      assert.ok(bus.blocked < 200, `line ${bus.trip.line} stands at ${x}, ${z}`)
    }
  }
  late.sort((a, b) => a - b)
  const share = (q) => late[Math.floor(late.length * q)]
  assert.ok(served > 1500, `${served}`)
  assert.ok(late[0] > -1, 'a bus left too early')
  assert.ok(share(0.5) < 30 && share(0.95) < 180, `late: ${share(0.5)}, ${share(0.95)}`)
})

/** One street of 400 m to the east with stops at 50 m and 350 m. */
function shortLine() {
  const track = buildTrack([[[0, 0, 4000, 0], 74, 2, 0, 50, 0, 0, 0]], { path: [1], stops: [[1, 50], [2, 350]] })
  const table = new Timetable({ start: 0, period: 7200, stops: { 1: 'A', 2: 'B' }, patterns: [{ line: '1', to: 'B', stops: [[1, 50], [2, 350]], trips: [[600, 60]] }] })
  const fleet = new Fleet(table, () => track)
  fleet.start(590)
  return fleet
}

test('a bus stops for the player on the road, and drives on when the road is free', () => {
  const fleet = shortLine()
  const [bus] = fleet.buses
  const player = { x: 200, z: 1.95, r: 0.4 }
  for (let t = 0; t < 60; t += 0.1) fleet.step(0.1, { obstacles: [player] })
  const front = bus.place.x - FRONT
  assert.equal(bus.v, 0)
  assert.ok(front < 199 && front > 190, `${front}`)
  for (let t = 0; t < 30; t += 0.1) fleet.step(0.1)
  assert.ok(bus.place.x > 300)
})

test('a player who steps in front of a moving bus is not driven over', () => {
  const fleet = shortLine()
  const [bus] = fleet.buses
  while (bus.place.x < 180) fleet.step(0.05)
  const player = { x: bus.place.x - FRONT + 9, z: 1.95, r: 0.4 }
  for (let t = 0; t < 10; t += 0.05) fleet.step(0.05, { obstacles: [player] })
  assert.ok(bus.place.x - FRONT < player.x - player.r, `${bus.place.x - FRONT} and ${player.x}`)
})

test('the board of a stop has the next buses in order, and a bus that left is not on it', () => {
  const fleet = shortLine()
  assert.deepEqual(fleet.departures(1).map((d) => [d.line, d.to]), [['1', 'B']])
  for (let t = 0; t < 40; t += 0.1) fleet.step(0.1)
  assert.deepEqual(fleet.departures(1), [])
  assert.deepEqual(fleet.departures(2), [], 'nobody gets on at the last stop')
  const city = newFleet()
  const times = city.departures(24717, 6).map((d) => d.time)
  assert.deepEqual(times, times.toSorted((a, b) => a - b))
  assert.ok(times.every((t) => t >= city.clock - 1))
})

test('a bus that waits for the timetable leaves when the bus of the player or a car stands behind it, but not for another bus', () => {
  const waited = (behind) => {
    const stops = [[1, 50], [2, 250], [3, 380]]
    const track = buildTrack([[[0, 0, 4000, 0], 74, 2, 0, 50, 0, 0, 0]], { path: [1], stops })
    // No room to pass.
    track.left.fill(0)
    const table = new Timetable({ start: 0, period: 7200, stops: { 1: 'A', 2: 'B', 3: 'C' }, patterns: [{ line: '1', to: 'C', stops, trips: [[600, [30, 600], 60], [660, 30, 60]] }] })
    const fleet = new Fleet(table, () => track)
    fleet.start(640)
    const [first] = fleet.buses
    while (fleet.buses.length < 2) fleet.step(0.5)
    const second = fleet.buses.find((b) => b !== first)
    const car = { [behind === 'junction' ? 'heldBy' : 'by']: second, blocked: 5, place: { x: 0, z: 1e3, dx: 1, dz: 0 }, size: BUS, v: 0 }
    while (first.next < 2 && fleet.clock < 2000) fleet.step(0.5, { keep: behind === 'player' ? second : null, guests: ['car', 'junction'].includes(behind) ? [car] : [] })
    return fleet.clock - 630
  }
  assert.ok(waited('player') < 120, `${waited('player')}`)
  assert.ok(waited('car') < 120, `${waited('car')}`)
  assert.ok(waited('junction') < 120, `${waited('junction')}`)
  assert.ok(waited('bus') >= 599, `${waited('bus')}`)
})
