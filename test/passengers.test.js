import test from 'node:test'
import assert from 'node:assert/strict'
import { Fleet } from '../src/bus/Fleet.js'
import { Timetable } from '../src/bus/Timetable.js'
import { insideOf } from '../src/bus/place.js'
import { poseOf } from '../src/bus/pose.js'
import { SEATS } from '../src/bus/seats.js'
import { BUS, DOORS, FRONT, HALF_DOOR, REAR } from '../src/bus/size.js'
import { Passengers } from '../src/passengers/Passengers.js'
import { Platform } from '../src/passengers/Platform.js'
import { PLACES, quietest } from '../src/passengers/plan.js'
import { Cast } from '../src/people/cast.js'
import { connect } from '../src/people/network.js'
import { PathPool } from '../src/people/paths.js'
import { rng } from '../src/random.js'
import { busLanes } from '../src/town/busLanes.js'
import { stopFrame } from '../src/town/furniture.js'
import { rides, tracks } from './bus/rides.js'
import { readPaths, readPlatforms } from './town/paths.js'
import { index, loadTown } from './town/town.js'

const city = loadTown(...index.chunks)
const { terrain } = city
const timetable = new Timetable(rides)
const clips = { walk_a: { speed: 1.2, duration: 1 }, idle_a: { speed: 0, duration: 2 }, sit: { speed: 0, duration: 5, seat_height: 0.53 }, sit_b: { speed: 0, duration: 5, seat_height: 0.53 } }
const characters = Array.from({ length: 24 }, (_, i) => ({ id: `p${i}`, face: `f${i}`, age: i < 5 ? 'child' : 'adult', sex: 'female', clips, acts: { walk: ['walk_a'], idle: ['idle_a'], sit: ['sit', 'sit_b'] } }))

const platforms = index.chunks.flatMap(([cx, cz]) => readPlatforms(cx, cz).map((p) => {
  const { r } = stopFrame(city.town.chunks.get(`${cx},${cz}`).stops.find(({ id }) => id === p.id), terrain.ground)
  return { ...p, ahead: Math.atan2(r[0], r[1]) }
}))
const network = connect(index.chunks.flatMap(([cx, cz]) => readPaths(cx, cz, terrain)))

/** One bus on its way, and the people around a player who goes with it. */
function ride(pattern, { mine = false, seat = 0, seed = 5 } = {}) {
  const fleet = new Fleet(timetable, (k) => tracks[k])
  const trip = timetable.trips.find((t) => t.pattern === pattern)
  fleet.start(trip.times[3] - 40)
  const bus = fleet.buses.find((b) => b.trip === trip) ?? fleet.buses.find((b) => b.trip.pattern === pattern)
  fleet.buses = [bus]
  const cast = new Cast(characters, rng(seed))
  const pool = new PathPool({ network, walk: terrain.walk, cast, random: rng(seed + 1) })
  const passengers = new Passengers({ cast, pool, walk: terrain.walk, stops: () => platforms, random: rng(seed + 2) })
  const step = (dt = 1 / 20) => {
    fleet.step(dt, { keep: bus })
    bus.pose = poseOf(bus, terrain, bus.pose, dt)
    const player = mine ? bus.place : { x: bus.place.x + 30 * bus.place.dz, z: bus.place.z - 30 * bus.place.dx }
    pool.update(dt, player, () => false, passengers.outside)
    passengers.update(dt, 0, player, () => false, { buses: [bus], mine: mine ? bus : null, seat, jumped: pool.jumped })
    return passengers.cabins.get(bus)
  }
  return { bus, pool, passengers, step }
}
const patterns = [0, 7, 14, 21].filter((k) => rides.patterns[k])

test('the seats of the player are not for passengers', () => {
  assert.ok(PLACES.length >= 19)
  for (const { x, z } of SEATS) {
    assert.ok(PLACES.every((p) => Math.hypot(p.x - x, p.z - z) > 0.35))
    assert.ok(!PLACES.some((p) => Math.abs(p.x - x) < 0.2 && p.z < z && p.z > z - 1), 'nobody sits right before the eyes of the player')
  }
})

const isBeside = (a, b) => a !== b && Math.abs(a.z - b.z) < 0.15 && Math.abs(a.x - b.x) < 0.6

test('people keep their distance: an empty pair first, then beside a passenger, and beside the player last', () => {
  const random = rng(3)
  for (let round = 0; round < 50; round++) {
    const taken = new Set()
    const kinds = []
    while (taken.size < PLACES.length) {
      const seats = PLACES.filter((s) => !taken.has(s) && !taken.has(s.inner))
      const seat = random.pick(quietest(seats, taken))
      kinds.push(SEATS.some((s) => isBeside(seat, s)) ? 2 : [...taken].some((s) => isBeside(seat, s)) ? 1 : 0)
      taken.add(seat)
    }
    assert.deepEqual(kinds, kinds.toSorted(), `${kinds}`)
    assert.deepEqual([0, 1, 2].map((kind) => kinds.filter((k) => k === kind).length), [9, 6, 4])
  }
})

test('women lean on the backrest, because one recording leans forward', () => {
  const { step } = ride(patterns[0])
  let sitting = 0
  for (let i = 0; i < 20 * 60; i++) for (const { ride: { sits }, motion } of step().people) if (sits === 1) {
    sitting++
    assert.equal(motion.clip, 'sit')
  }
  assert.ok(sitting > 0)
})

test('nobody sits next to the player on a ride', () => {
  for (const pattern of patterns) {
    const { step } = ride(pattern, { mine: true })
    for (let i = 0; i < 20 * 120; i++) for (const { ride: { seat } } of step().people) {
      assert.ok(!SEATS.some((s) => isBeside(seat, s)), `${pattern}: ${seat.x}, ${seat.z}`)
    }
  }
})

test('people get on and off only through open doors, and nobody shares a seat', () => {
  let [on, off] = [0, 0]
  const wrong = []
  for (const pattern of patterns) {
    const { bus, passengers, step } = ride(pattern)
    let before = new Map()
    for (let i = 0; i < 20 * 240; i++) {
      const cabin = step()
      const { taken } = cabin
      if (taken.size !== cabin.people.size) wrong.push(`${pattern}: a seat is shared`)
      const now = new Map(passengers.people.map((p) => [p, insideOf(bus.place, p.x, p.z)]))
      for (const [p, [right, back]] of now) {
        const isIn = Math.abs(right) < BUS.width / 2 && back > FRONT && back < REAR
        if (before.has(p) && before.get(p) !== isIn) {
          if (isIn) on++
          else off++
          if (!bus.standing || bus.doors < 0.05) wrong.push(`${pattern}: door closed ${bus.doors}`)
          if (!DOORS.some((z) => Math.abs(z - back) < HALF_DOOR)) wrong.push(`${pattern}: through the wall at ${right.toFixed(2)},${back.toFixed(2)}`)
        }
        before.set(p, isIn)
      }
      before = new Map([...before].filter(([p]) => now.has(p)))
    }
  }
  assert.deepEqual([...new Set(wrong)], [])
  assert.ok(on > 5 && off > 5, `${on} on, ${off} off`)
})

test('nobody walks through a player who stands at the front', () => {
  const { bus, step } = ride(patterns[1], { mine: true, seat: 1 })
  let nearest = Infinity
  for (let i = 0; i < 20 * 200; i++) for (const { ride: { body } } of step().people) nearest = Math.min(nearest, Math.hypot(body.x - SEATS[1].x, body.z - SEATS[1].z))
  assert.ok(nearest > 0.6, `${nearest}`)
  assert.ok(bus.next > 3)
})

test('nobody waits where a bus drives', () => {
  const isDriven = busLanes(rides)
  assert.deepEqual(platforms.filter(({ slots, out }) => [out, ...slots].some(([x, z]) => isDriven(x, z))).map(({ id }) => id), [])
})

test('people wait at stops, away from each other', () => {
  const most = patterns.map((pattern) => {
    const { bus, passengers, step } = ride(pattern)
    let count = 0
    for (let i = 0; i < 20 * 120; i++) {
      step()
      const waiting = [...passengers.platforms.values()].flatMap((p) => p.waiting)
      count = Math.max(count, waiting.length)
      waiting.forEach((p, k) => assert.ok(waiting.slice(k + 1).every((q) => Math.hypot(p.x - q.x, p.z - q.z) > 0.5)))
    }
    assert.ok(passengers.cabins.get(bus).people.size > 0)
    return count
  })
  assert.ok(most.every((n) => n > 0) && Math.max(...most) > 3, `${most}`)
})

test('people at a stop stand far apart', () => {
  const nearest = (p, others) => Math.min(...others.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))
  const random = rng(4)
  const gaps = platforms.filter(({ slots }) => slots.length === 8).map((stop) => {
    const platform = new Platform(stop, { walk: terrain.walk, random })
    const taken = []
    for (let i = 0; i < 3; i++) {
      const slot = platform.quietest
      if (i) assert.ok(platform.free.every((s) => nearest(s, taken) <= nearest(slot, taken)))
      platform.put({ character: characters[0], acts: { idle: 'idle_a' }, scale: 1 }, slot, 0)
      taken.push(slot)
    }
    return Math.min(...taken.map((p) => nearest(p, taken.filter((q) => q !== p))))
  }).sort((a, b) => a - b)
  assert.ok(gaps[gaps.length >> 1] > 2.2, `half of the stops have ${gaps[gaps.length >> 1]} m or less`)
})

test('people who got off walk on along the paths', () => {
  const { pool, passengers, step } = ride(patterns[0])
  const rode = new Set()
  const strolls = new Set()
  for (let i = 0; i < 20 * 240; i++) {
    for (const p of step().people) rode.add(p)
    for (const p of pool.people) if (rode.has(p)) strolls.add(p)
  }
  assert.ok(strolls.size > 0)
  assert.ok(passengers.people.every((p) => !pool.people.includes(p)), 'one person belongs to one group')
})
