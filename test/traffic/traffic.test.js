import test from 'node:test'
import assert from 'node:assert/strict'
import { BUS } from '../../src/bus/size.js'
import { STEP } from '../../src/bus/Track.js'
import { placeAt } from '../../src/bus/place.js'
import { Car } from '../../src/traffic/Car.js'
import { Signals } from '../../src/traffic/Signals.js'
import { foesOf, isFree } from '../../src/traffic/rules.js'
import { ROUND, Streets } from '../../src/traffic/Streets.js'
import { RING, Traffic } from '../../src/traffic/Traffic.js'
import { distanceBetween, distanceTo, outline } from '../../src/vehicles/outline.js'
import { steadyClock } from '../clock.js'
import { tracks } from '../bus/rides.js'
import { read } from '../town/town.js'
import { Faults, away, busRing, carRing, isOnOneLevel } from './Faults.js'
import { driveAround } from './drive.js'

const data = read('traffic')
/** Cars and buses around a place. `each(world)` runs twice a second. */
const run = (place, seconds, each) => driveAround(place, seconds, (world) => Math.round(world.seconds * 10) % 5 || each(world))

// Riia and Turu, Riia and Vaksali, the ring road at Lõunakeskus, Kalda tee, and Narva mnt before the museum.
for (const place of [[381, 239], [-542, 1105], [-2300, 2300], [1800, 960], [701, -1747]]) test(`at ${place} cars and buses do not touch, nobody jumps, and the traffic flows`, () => {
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
      const [key, gap] = [`${car.id} ${gate.plan} ${gate.stage} ${gate.s}`, gate.s - car.s - car.size.front]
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

test('cars leave a roundabout before they come to the same part of it again', () => {
  const streets = new Streets(data)
  // The small roundabout at Lõunakeskus was full of cars that drove around it.
  const traffic = new Traffic(streets, new Signals(data.plans), { now: steadyClock() })
  const paths = new Map()
  traffic.fill(-2591, 2599)
  for (let t = 0; t < 120; t += 0.1) {
    traffic.update(0.1, -2591, 2599)
    for (const car of traffic.cars) {
      const known = paths.get(car.id) ?? paths.set(car.id, []).get(car.id)
      if (car.piece.street && known.at(-1) !== car.piece) known.push(car.piece)
    }
  }
  let rounds = 0
  for (const path of paths.values()) {
    let seen = []
    for (const { rank, street } of path) {
      if (rank !== ROUND) seen = []
      else {
        assert.ok(!seen.includes(street), `a car comes to street ${street.id} again`)
        seen.push(street)
        rounds++
      }
    }
  }
  assert.ok(rounds > 50, `${rounds}`)
})

test('where a street has no room for two cars in a bend, one direction waits before it', () => {
  const faults = new Faults()
  let longest = 0
  // Bends beside Lõunakeskus, where cars touched and then stood face to face for an hour.
  const bends = [[-2199, 2060], [-2343, 2126], [-2312, 2061]]
  run(bends[0], 900, ({ traffic }) => {
    const near = traffic.cars.filter(({ place }) => bends.some(([x, z]) => Math.hypot(place.x - x, place.z - z) < 40))
    faults.lookForTouches({ cars: near, buses: [] })
    longest = Math.max(longest, ...near.map((c) => c.blocked))
  })
  assert.deepEqual([...faults.touches.values()], [])
  assert.ok(longest < 60, `a car stood for ${longest} s`)
})

test('a car drives around a bus on a bent street only when nobody comes', () => {
  // A quarter of a circle of 40 m, and a bus that stands in it.
  const points = Array.from({ length: 41 }, (_, i) => [Math.sin((i / 40) * (Math.PI / 2)) * 400, 400 - Math.cos((i / 40) * (Math.PI / 2)) * 400].map(Math.round))
  const line = [[-1500, 0], ...points, [400, 1900]]
  const deltas = line.flatMap(([x, z], i) => (i ? [x - line[i - 1][0], z - line[i - 1][1]] : [x, z]))
  const looks = [false, true].map((comes) => {
    const streets = new Streets({ streets: [[deltas, 74, 1, 1, 50, 5, 0, -1, -1]], turns: [] })
    const traffic = new Traffic(streets, new Signals(), { now: steadyClock() })
    traffic.fill(20, 20)
    const [mine, theirs] = [1, -1].map((id) => streets.lanes(id)[0])
    const add = (lane, s, v) => {
      const car = Object.assign(new Car(1000 + traffic.cars.length, { type: 'saloon' }, lane, s, 1), { v })
      traffic.cars.push(car)
      return car
    }
    const [{ x, z, length }, at] = [mine.line, mine.line.length / 2]
    const track = { x, z, length, deck: new Float32Array(x.length), gates: [] }
    traffic.buses = [{ size: BUS, track, s: at, v: 0, standing: true, trip: { line: 1 }, place: placeAt(track, at) }]
    const waiting = add(mine, at - 16, 0)
    if (comes) add(theirs, theirs.line.length - at - 70, 10)
    for (let t = 0; t < 4 && !waiting.aside; t += 0.1) traffic.update(0.1, 20, 20)
    return Boolean(waiting.aside)
  })
  assert.deepEqual(looks, [true, false])
})

test('a car that can not enter a junction names the bus that stands behind it', () => {
  // Around the corner of two wide streets a bus stands at its stop.
  const streets = new Streets({ streets: [[[0, 0, 1000, 0], 130, 1, 0, 40, 5, 0, -1, 0], [[1000, 0, 0, 1000], 130, 1, 0, 40, 5, 0, 0, -1]], turns: [[1, 2]] })
  const traffic = new Traffic(streets, new Signals(), { now: steadyClock() })
  traffic.fill(100, 0)
  const z = Float32Array.from({ length: 101 }, (_, i) => i)
  const track = { x: new Float32Array(101).fill(100), z, length: 100, deck: new Float32Array(101), gates: [] }
  const bus = { size: BUS, track, s: 17, v: 0, standing: true, trip: { line: 1 }, place: placeAt(track, 17) }
  traffic.buses = [bus]
  const car = new Car(1000, { type: 'saloon' }, streets.lanes(1)[0], 70, 1)
  traffic.cars.push(car)
  for (let t = 0; t < 10; t += 0.1) traffic.update(0.1, 100, 0)
  assert.equal(car.v, 0)
  assert.equal(car.heldBy, bus)
})

test('a car that wants to drive around a bus and can not start looks again before it goes', () => {
  const traffic = shortStreet()
  const [car] = traffic.cars.filter((c) => c.place.dx > 0)
  Object.assign(car, { v: 0, blocked: 2, aside: { from: car.driven, to: car.driven + 30, since: traffic.time, beside: [] } })
  // Somebody stands before the car.
  traffic.obstacles = [{ x: car.place.x + 3, z: car.place.z, r: 0.4 }, { x: car.place.x + 3, z: car.place.z - 2, r: 0.4 }]
  for (let t = 0; t < 0.6; t += 0.1) traffic.update(0.1, 300, 60)
  assert.equal(car.aside, null)
})

test('a car that stood beside a bus lets others pass before it goes on, and they leave it room', () => {
  const traffic = shortStreet()
  const [there, back] = [1, -1].map((id) => traffic.streets.lanes(id)[0])
  for (const lane of [there, back]) lane.cars.length = 0
  const add = (lane, s, v) => Object.assign(new Car(1000 + traffic.cars.length, { type: 'saloon' }, lane, s, 1), { v })
  const [car, other] = [add(there, 300, 0), add(back, 220, 11)]
  traffic.cars = [car, other]
  // Halfway out of its lane, with 25 m to go.
  Object.assign(car, { driven: 6, blocked: 3, aside: { from: 0, to: 31, since: 0, oncoming: true, beside: [] } })
  let least = Infinity
  for (let t = 0; t < 30; t += 0.1) {
    traffic.update(0.1, 300, 60)
    for (const c of traffic.cars) if (c !== car && c !== other) traffic.cars = [car, other]
    least = Math.min(least, distanceBetween(outline(car.place, car.type), outline(other.place, other.type)))
  }
  assert.ok(least > 0.3, `${least} m`)
  assert.ok(car.driven > 40 && other.driven > 100, `${car.driven} m and ${other.driven} m`)
})

test('a lorry does not turn beside another vehicle, and two cars do', () => {
  // Two lanes that turn right together.
  const streets = new Streets({ streets: [[[0, 0, 1000, 0], 60, 2, 0, 50, 5, 5, -1, 0], [[1000, 0, 0, 1000], 60, 2, 0, 50, 5, 5, 0, -1]], turns: [[1, 2]], arrows: { 1: [4, 4] } })
  const junction = streets.junction(0)
  const [right, left] = junction.ways
  assert.deepEqual([foesOf(right, junction).length, right.beside.length], [0, 1])
  const add = (way, type) => new Car(1, { type }, way.from, way.from.line.length - 2, 1)
  for (const [mine, others, free] of [['saloon', 'saloon', true], ['lorry', 'saloon', false], ['saloon', 'lorry', false]]) {
    const other = add(left, others)
    other.path.push(left, left.to)
    left.granted = new Set([other])
    assert.equal(isFree(add(right, mine), right, junction, 0, () => false), free, `${mine} beside ${others}`)
  }
})

test('a car goes before a bus that waits for the queue behind this car', () => {
  const streets = new Streets({ streets: [[[0, 0, 1000, 0], 130, 1, 0, 40, 5, 0, -1, 0], [[1000, 0, 0, 1000], 130, 1, 0, 40, 5, 0, 0, -1]], turns: [[1, 2]] })
  const passes = [false, true].map((isBlocked) => {
    for (const lane of [1, 2].flatMap((id) => streets.lanes(id))) lane.cars.length = 0
    for (const way of streets.junction(0).ways) Object.assign(way, { cars: [], granted: null })
    const traffic = new Traffic(streets, new Signals(), { now: steadyClock() })
    traffic.fill(100, 0)
    const [first, second] = [90, 82].map((s, i) => new Car(1000 + i, { type: 'saloon' }, streets.lanes(1)[0], s, 1))
    traffic.cars.push(first, second)
    // The bus stands beside the queue, and its way goes over the corner.
    const x = Float32Array.from({ length: 101 }, (_, i) => 60 + i)
    const track = { x, z: Float32Array.from(x, (v) => 4 - (v - 60) / 40), length: 100, deck: new Float32Array(101), gates: [] }
    traffic.buses = [{ size: BUS, track, s: 24, v: 0, blocked: 10, standing: false, by: isBlocked ? second : null, trip: { line: 1 }, place: placeAt(track, 24) }]
    for (let t = 0; t < 6; t += 0.1) traffic.update(0.1, 100, 0)
    return first.driven > 8
  })
  assert.deepEqual(passes, [false, true])
})

/**
 * Cars { type, from, to, s, v } on lanes [street, index] near a place, and nobody else. `lights` has the light at the end of streets, and it does not change.
 * `each(t, cars, traffic)` runs before every tenth of a second.
 */
function driveAlone([x, z], places, lights, seconds, each) {
  const streets = new Streets(data)
  const signals = new Signals(data.plans)
  const traffic = new Traffic(streets, signals, { density: 0, now: steadyClock() })
  traffic.fill(x, z)
  const cars = places.map(({ type, from: [id, index], to, s, v = 0 }, i) => {
    const car = Object.assign(new Car(1000 + i, { type }, streets.lanes(id)[index], s, 1), { v })
    const way = streets.junction(car.piece.to).from.get(car.piece).find((w) => w.to.id === to)
    car.path.push(way, way.to)
    return car
  })
  traffic.cars.push(...cars)
  while (Object.entries(lights).some(([id, light]) => signals.light(streets.lanes(Number(id))[0].gates.at(-1)) !== light)) signals.clock++
  for (let t = 0; t < seconds; t += 0.1) {
    each(t, cars, traffic)
    traffic.update(0.1, x, z)
  }
  return cars
}

test('a lorry that turns off waits behind another one that turns off to the other side', () => {
  // At Puiestee the back of each lorry swings out to the lane of the other one.
  let least = Infinity
  const places = [{ type: 'lorry', from: [3237, 1], to: -906, s: 190 }, { type: 'lorry', from: [3237, 0], to: 2578, s: 165 }, { type: 'small', from: [-906, 0], to: -2816, s: 5 }]
  const cars = driveAlone([349, -1061], places, { 3237: 'green' }, 60, (t, [a, b, c], traffic) => {
    // The first one waits, because a car stands behind the junction.
    traffic.obstacles = t < 25 ? [{ x: c.place.x + c.place.dx * 4, z: c.place.z + c.place.dz * 4, r: 0.2 }] : []
    least = Math.min(least, distanceBetween(carRing(a), carRing(b)))
  })
  assert.ok(least > 0.2, `${least} m`)
  for (const car of cars) assert.ok(car.driven > 60, `${car.driven} m`)
})

test('a car keeps away from the corner of a bus that stops halfway in a turn', () => {
  // Riia and Turu street, where line 9 turns beside the lane of the car.
  const near = (x, z) => (track) => track.x.findIndex((v, i) => Math.hypot(v - x, track.z[i] - z) < 1)
  const track = tracks.findLast((t) => near(485, 318)(t) > 0 && near(475, 324)(t) > 0)
  const bus = { size: BUS, track, s: near(485, 318)(track) * STEP + 12.8, standing: false, trip: { line: 9 } }
  let least = Infinity
  const [car] = driveAlone([381, 239], [{ type: 'estate', from: [1389, 0], to: 2829, s: 45.5, v: 4.2 }], { 1389: 'green' }, 30, (t, [car], traffic) => {
    // The car has the right to go already when the bus stops for others. After some seconds the bus goes on.
    if (!t) car.path[1].granted = new Set([car])
    bus.v = t > 12 ? 2.2 : 0
    bus.s += bus.v / 10
    traffic.buses = [Object.assign(bus, { place: placeAt(track, bus.s) })]
    least = Math.min(least, distanceBetween(carRing(car), busRing(bus.place)))
  })
  assert.ok(least > 0.25, `${least} m`)
  assert.ok(car.driven > 30, `${car.driven} m`)
})

test('a car that turns left lets a bus go first that comes from the front when the light changes', () => {
  const faults = new Faults()
  const buses = new Set()
  // The bus of line 4 starts at the green light after 76 s.
  run([349, -1061], 100, ({ traffic }) => {
    faults.lookForTouches(traffic)
    for (const { place, trip } of traffic.buses) if (Math.hypot(place.x - 349, place.z + 1061) < 15) buses.add(trip.line)
  })
  assert.deepEqual([...faults.touches.values()], [])
  assert.ok(buses.has('4'), [...buses].join())
})

test('others see a car in a junction when the next light is red', () => {
  // The light is 200 m behind the junction.
  let seen = 0
  driveAlone([210, -697], [{ type: 'saloon', from: [550, 0], to: 2627, s: 10 }], { 2627: 'red' }, 12, (t, [car]) => {
    if (car.piece.junction === undefined) return
    seen++
    assert.ok(car.piece.granted.has(car), `after ${t} s`)
  })
  assert.ok(seen > 5, `${seen}`)
})

test('a car stops early enough for one that comes back from the other lane, where the street gets narrow', () => {
  // Narva mnt before Puiestee: behind the bus stop the street has one lane less.
  const places = [{ type: 'lorry', from: [-906, 0], to: -2816, s: 31 }, { type: 'saloon', from: [2816, 0], to: 906, s: 215, v: 8 }]
  let least = Infinity
  const cars = driveAlone([349, -1061], places, { 906: 'green' }, 40, (t, [a, b]) => {
    if (!t) a.aside = { from: -9, to: 22, since: 0, oncoming: true, beside: [] }
    least = Math.min(least, distanceBetween(carRing(a), carRing(b)))
  })
  assert.ok(least > 0.2, `${least} m`)
  for (const car of cars) assert.ok(car.driven > 40, `${car.driven} m`)
})

test('a car does not change to the next lane before one that comes from behind', () => {
  const starts = [null, 3].map((v) => {
    // Two lanes to the east, and a bus at its stop on the right one.
    const streets = new Streets({ streets: [[[0, 0, 3000, 0], 74, 2, 0, 50, 5, 0, -1, -1]], turns: [] })
    const traffic = new Traffic(streets, new Signals(), { density: 0, now: steadyClock() })
    traffic.fill(150, 0)
    const [right, left] = streets.lanes(1)
    const x = Float32Array.from({ length: 301 }, (_, i) => i)
    const track = { x, z: new Float32Array(301).fill(right.line.z[0]), length: 300, deck: new Float32Array(301), gates: [] }
    traffic.buses = [{ size: BUS, track, s: 120, v: 0, standing: true, trip: { line: 1 }, place: placeAt(track, 120) }]
    const waiting = new Car(1000, { type: 'small' }, right, 104, 1)
    traffic.cars.push(waiting)
    if (v) traffic.cars.push(Object.assign(new Car(1001, { type: 'estate' }, left, 92, 1), { v }))
    waiting.blocked = 2
    traffic.update(0.1, 150, 0)
    traffic.update(0.1, 150, 0)
    return Boolean(waiting.aside)
  })
  assert.deepEqual(starts, [true, false])
})

test('a car goes back to its lane when the bus that it wanted to pass has left', () => {
  const traffic = shortStreet()
  const [lane] = traffic.streets.lanes(1)
  lane.cars.length = 0
  const car = Object.assign(new Car(1000, { type: 'saloon' }, lane, 200, 1), { v: 3 })
  const trip = { line: 1 }
  // Halfway out of its lane, with 36 m to go.
  car.aside = { from: -5, to: 36, since: 0, oncoming: true, beside: [], trip }
  const x = Float32Array.from({ length: 601 }, (_, i) => i)
  const track = { x, z: new Float32Array(601).fill(lane.line.z[0]), length: 600, deck: new Float32Array(601), gates: [] }
  traffic.buses = [{ size: BUS, track, s: 250, v: 8, standing: false, trip, place: placeAt(track, 250) }]
  let widest = 0
  for (let t = 0; t < 5; t += 0.1) {
    const before = car.pointAt(0)[1]
    traffic.cars = [car]
    traffic.update(0.1, 300, 60)
    const [, z] = car.pointAt(0)
    assert.ok(Math.abs(z - before) < 0.5, `${z - before} m to the side`)
    if (car.driven > 8) widest = Math.max(widest, Math.abs(z - lane.line.z[0]))
  }
  assert.ok(car.driven > 15 && widest < 0.1, `${car.driven} m, and ${widest} m beside the lane`)
})
