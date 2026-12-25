import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { BUS } from '../../src/bus/size.js'
import { Fleet } from '../../src/bus/Fleet.js'
import { Timetable } from '../../src/bus/Timetable.js'
import { ACROSS, unpackMarkings, Markings } from '../../src/city/markings/Markings.js'
import { STOP_LINE } from '../../src/city/markings/sizes.js'
import { ASPHALT, surfaceLayers } from '../../src/city/surfaces.js'
import { Lookup, boxOf } from '../../src/geo/Lookup.js'
import { distanceToSegment, inside } from '../../src/geo/polygon.js'
import { Streets } from '../../src/traffic/Streets.js'
import { Signals } from '../../src/traffic/Signals.js'
import { Traffic } from '../../src/traffic/Traffic.js'
import { GateFinder, gatePlaces } from '../../src/traffic/gates.js'
import { TILE } from '../../src/tiles/grid.js'
import { steadyClock } from '../clock.js'
import { rides, tracks } from '../bus/rides.js'
import { index, loadTown, read } from './town.js'

const file = read('markings')
const city = loadTown(...index.chunks)
const NOTHING = { lines: [], stops: [], crossings: [], arrows: [] }
const only = (key) => unpackMarkings({ ...NOTHING, [key]: file[key] })
const SQUARE = 16

/** Points along a stroke about 1 m apart. */
function pointsOf({ a, b }) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])))
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])
}
const covers = ({ ring, holes = [], line, width }, x, z) => (ring
  ? inside(ring, x, z) && !holes.some((h) => inside(h, x, z))
  : line.some((p, i) => i && distanceToSegment(x, z, line[i - 1], p) < width / 2))
const squares = new Map()
function isAsphalt(x, z) {
  const [i, k] = [x, z].map((v) => Math.floor(v / SQUARE))
  const key = `${i},${k}`
  if (!squares.has(key)) squares.set(key, surfaceLayers(city, [i * SQUARE, (i + 1) * SQUARE, k * SQUARE, (k + 1) * SQUARE]))
  return squares.get(key).findLast((l) => covers(l, x, z))?.kind === ASPHALT
}

test('markings lie on asphalt, not on a pavement and not in a house', () => {
  let [all, beside] = [0, []]
  for (const key of ['lines', 'stops', 'crossings', 'arrows']) for (const [x, z] of only(key).ground.flatMap(pointsOf)) {
    all++
    if (!isAsphalt(x, z)) beside.push([key, Math.round(x), Math.round(z)])
    assert.ok(!city.buildingLookup.at(x, z).some(({ ring }) => inside(ring, x, z)), `${key} at ${x}, ${z} in a house`)
  }
  assert.ok(all > 200000)
  // A few points between two checked ones lie on the edge of the asphalt.
  assert.ok(beside.length < 10, `${beside.length} of ${all}: ${beside.slice(0, 5).join(' ')}`)
})

test('markings on a bridge lie on it and keep away from its railings', () => {
  const { terrain } = city
  const decks = [...only('lines').decks, ...only('arrows').decks]
  assert.ok(decks.length > 100)
  let low = 0
  for (const { a, b } of decks) for (const [x, z] of pointsOf({ a, b })) {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]].map((v) => v / Math.hypot(b[0] - a[0], b[1] - a[1]))
    const y = terrain.walk(x, z, 1e3)
    if (y <= terrain.ground(x, z)) low++
    else for (const side of [-0.4, 0.4]) if (terrain.walk(x - dz * side, z + dx * side, 1e3) < y - 0.3) low++
  }
  assert.ok(low < 10, `${low} points`)
})

const streets = new Streets(read('traffic'))
const network = new Lookup()
for (const [key, strokes] of [['lines', only('lines').ground], ['stops', only('stops').ground]]) for (const s of strokes) network.add({ ...s, key }, boxOf([s.a, s.b]))
const near = (key, x, z, reach) => network.at(x, z, reach).filter((s) => s.key === key)

/** How far a place lies to the side of a stroke, and how far along it. */
function against({ a, b }, [x, z]) {
  const size = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [dx, dz] = [(b[0] - a[0]) / size, (b[1] - a[1]) / size]
  return { size, dx, dz, along: (x - a[0]) * dx + (z - a[1]) * dz, side: (z - a[1]) * dx - (x - a[0]) * dz }
}

test('no line crosses the way of a car that turns', () => {
  let [ways, crossed] = [0, []]
  for (let n = 0; n < streets.turns.length; n++) for (const way of streets.junction(n).ways) {
    if (!way.side || way.line.length < 8) continue
    ways++
    for (let s = way.line.length * 0.25; s < way.line.length * 0.75; s += 0.5) {
      const [p, q] = [way.line.pointAt(s), way.line.pointAt(s + 0.5)]
      const hit = near('lines', ...p, 1).find((stroke) => {
        const [u, v] = [against(stroke, p), against(stroke, q)]
        return u.along > 0 && u.along < u.size && u.side * v.side < 0
      })
      if (hit) {
        crossed.push(p.map(Math.round))
        break
      }
    }
  }
  assert.ok(ways > 1000)
  assert.ok(crossed.length / ways < 0.01, `${crossed.length} of ${ways}: ${crossed.slice(0, 12).join(' ')}`)
})

/** Calls `each` twice a second with the cars and buses around a place. */
function run([x, z], seconds, each) {
  const signals = new Signals(read('traffic').plans)
  const own = new Streets(read('traffic'))
  const finder = new GateFinder(gatePlaces(own))
  const fleet = new Fleet(new Timetable(rides), (k) => ({ ...tracks[k], gates: finder.along(tracks[k]) }), { signals })
  const traffic = new Traffic(own, signals, { now: steadyClock() })
  fleet.start(16 * 3600 + 50 * 60)
  for (let k = 0; k < seconds * 10; k++) {
    fleet.step(0.1, { guests: traffic.cars })
    signals.clock = fleet.clock
    traffic.buses = fleet.buses.filter(({ place }) => Math.hypot(place.x - x, place.z - z) < 560)
    traffic.update(0.1, x, z)
    if (k % 5 === 0) each(traffic)
  }
}

/** True when a line lies below a vehicle: closer to its middle than half its width. */
const onLine = ({ x, z, dx, dz }, half) => near('lines', x, z, 1).some((s) => {
  const at = against(s, [x, z])
  return at.along > 0 && at.along < at.size && Math.abs(at.dx * dx + at.dz * dz) > 0.98 && Math.abs(at.side) < half
})

// Riia and Turu, and Riia and Vaksali.
for (const place of [[381, 239], [-542, 1105]]) test(`at ${place} cars and buses keep between the lines, and cars wait behind the stop line`, () => {
  const [cars, buses] = [[0, 0, 0], [0, 0]]
  let [behind, over] = [0, 0]
  run(place, 120, (traffic) => {
    for (const car of traffic.cars) {
      const { piece, s, size, aside } = car
      if (!piece.gates || aside || car.onDeck || s < 12) continue
      cars[0]++
      if (onLine(car.place, size.width / 2)) cars[1]++
      if (onLine(car.place, 2.4)) cars[2]++
      if (car.v > 0.05) continue
      const [fx, fz] = car.pointAt(size.front)
      const { dx, dz } = car.place
      for (const stop of near('stops', fx, fz, 3)) {
        const at = against(stop, [fx, fz])
        if (at.along < 0 || at.along > at.size) continue
        const ahead = ((stop.a[0] + stop.b[0]) / 2 - fx) * dx + ((stop.a[1] + stop.b[1]) / 2 - fz) * dz - STOP_LINE / 2
        if (ahead < -0.05 && ahead > -car.length) over++
        else if (ahead < 1.5) behind++
      }
    }
    for (const bus of traffic.buses) if (bus.v > 5 && !bus.detour) {
      buses[0]++
      if (onLine(bus.place, BUS.width / 2)) buses[1]++
    }
  })
  assert.ok(cars[0] > 1000 && cars[1] / cars[0] < 0.01, `${cars[1]} of ${cars[0]} cars on a line`)
  assert.ok(cars[2] > cars[0] / 3, `only ${cars[2]} cars have a line beside them`)
  assert.ok(buses[0] > 100 && buses[1] / buses[0] < 0.1, `${buses[1]} of ${buses[0]} buses on a line`)
  assert.ok(behind > 20 && over / behind < 0.05, `${over} cars over a stop line, ${behind} behind one`)
})

test('at Riia, Turu and Vabaduse puiestee stripes lie only where people cross', () => {
  const around = file.crossings.map(([, , x, z]) => [x / 100, z / 100]).filter(([x, z]) => Math.hypot(x - 370, z - 262) < 135)
  const places = [[408, 267], [352, 212], [276, 332]]
  for (const [x, z] of around.filter((p) => Math.hypot(p[0] - 370, p[1] - 262) < 75)) assert.ok(places.some((p) => Math.hypot(p[0] - x, p[1] - z) < 10), `stripes at ${x}, ${z}`)
  for (const p of places) assert.ok(around.some(([x, z]) => Math.hypot(p[0] - x, p[1] - z) < 10), `no stripes at ${p}`)
})

test('the file and the maps of the tiles are small', () => {
  const markings = new Markings(file)
  const sizes = [...markings.ground.keys()].map((key) => markings.map(...key.split(',').map(Number)).byteLength)
  assert.ok(statSync(new URL('../../public/town/markings.json', import.meta.url)).size < 300e3)
  assert.ok(Math.max(...sizes) < 250e3, `${Math.max(...sizes)} bytes`)
  assert.ok(sizes.every((size) => size % (ACROSS * 16) === 0) && TILE === 128)
})
