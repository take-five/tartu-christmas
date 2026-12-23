import test from 'node:test'
import assert from 'node:assert/strict'
import { onSquare } from '../../src/city/paths.js'
import { Lookup, boxOf } from '../../src/geo/Lookup.js'
import { inside } from '../../src/geo/polygon.js'
import { ENTRANCES } from '../../src/parking/entrances.js'
import { Streets } from '../../src/traffic/Streets.js'
import { ParkedCars } from '../../src/vehicles/parked/ParkedCars.js'
import { unpack } from '../../src/vehicles/parked/look.js'
import { distanceBetween, distanceTo, distanceToLine, outline } from '../../src/vehicles/outline.js'
import { VIEWS } from '../../src/views.js'
import { tracks } from '../bus/rides.js'
import { readPaths } from '../town/paths.js'
import { index, loadTown, read } from '../town/town.js'

const file = read('parked')
const cars = Object.entries(file).flatMap(([key, list]) => unpack(key, list)).map((car) => ({ ...car, ring: outline(car, car.look.type) }))
const lookup = new Lookup(cars)
const near = (x, z, reach) => lookup.at(x, z, reach)

test('cars are parked in the centre and in all parts of the city, some with snow on them', () => {
  assert.ok(cars.length > 12000 && cars.length < 22000, `${cars.length}`)
  assert.ok(cars.filter(({ x, z }) => Math.hypot(x, z) < 500).length > 200)
  const snowy = cars.filter((c) => c.look.snow > 0.5).length / cars.length
  assert.ok(snowy > 0.3 && snowy < 0.6, `${snowy}`)
})

test('no parked car touches another one, a house, a bus or a lane', () => {
  const city = loadTown(...index.chunks)
  for (const car of cars) {
    for (const other of near(car.x, car.z, 3)) if (other !== car) assert.ok(distanceBetween(car.ring, other.ring) > 0.3, `${car.x}, ${car.z}`)
    for (const b of city.buildingLookup.at(car.x, car.z, 4)) assert.ok(distanceBetween(car.ring, b.ring) > 0.4, `house at ${car.x}, ${car.z}`)
  }
  for (const { x, z } of tracks) for (let i = 0; i < x.length; i++) for (const car of near(x[i], z[i], 2)) assert.ok(distanceTo(car.ring, x[i], z[i]) > 1.6, `bus at ${x[i]}, ${z[i]}`)
  const streets = new Streets(read('traffic'))
  for (const { id, back } of streets.list) for (const way of back ? [id, -id] : [id]) for (const { line } of streets.lanes(way)) {
    for (let i = 0; i < line.x.length; i += 2) for (const car of near(line.x[i], line.z[i], 2)) assert.ok(distanceTo(car.ring, line.x[i], line.z[i]) > 1.1, `lane at ${line.x[i]}, ${line.z[i]}`)
  }
})

test('the square, the car park ramps, the bus stops and the places of the menu are free', () => {
  assert.ok(!cars.some(({ x, z }) => onSquare(x, z)))
  for (const { points } of ENTRANCES) for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]].map(([x, z]) => [x, z])
    for (const car of near(...a, 25)) assert.ok(distanceToLine(car.ring, a, b) > 5, `${car.x}, ${car.z}`)
  }
  for (const { from: [x, , z] } of VIEWS) assert.ok(!near(x, z, 5).some((car) => distanceTo(car.ring, x, z) < 3))
  for (const track of tracks) for (const s of track.stops) for (const car of near(track.x[s], track.z[s], 3)) assert.ok(distanceTo(car.ring, track.x[s], track.z[s]) > 1.6)
})

test('the entrances of Hotel Tartu and Püha Georgi kirik have no car in front of them, as in the photos', () => {
  const city = loadTown()
  const cars = (x, z, r) => city.standing(x - r, x + r, z - r, z + r).filter((c) => c.ring)
  assert.deepEqual(cars(617, 277, 5), [])
  assert.deepEqual(cars(271, -766, 4), [])
})

test('a parked car stands on the ground and stops the player, and other places stay open', () => {
  const terrain = { ground: (x) => x * 0.05, walk: (x) => x * 0.05 }
  const key = Object.keys(file)[0]
  const parked = new ParkedCars({ [key]: file[key].slice(0, 3) }, terrain)
  const [{ x, z }] = unpack(key, file[key].slice(0, 3))
  const found = []
  parked.each(x, z, 50, (car) => found.push(car))
  assert.equal(found.length, 1)
  assert.ok(Math.abs(found[0].matrix[13] - x * 0.05) < 0.01)
  const [collider] = parked.collidersAround(x + 2, z)
  assert.ok(distanceTo(collider.ring, x, z) === 0 && collider.y0 < x * 0.05 && collider.y1 > x * 0.05 + 1.2)
  assert.deepEqual(parked.collidersAround(x + 40, z), [])
})

test('cars wait with their height until the ground is known, and get a new height when it changes', () => {
  let height = 1
  const terrain = { ground: () => height, walk: () => height }
  const key = Object.keys(file)[0]
  const parked = new ParkedCars({ [key]: file[key] }, terrain)
  const [{ x, z }] = unpack(key, file[key])
  const heights = () => {
    const out = []
    parked.each(x, z, 200, (car) => out.push(car.y), 1e4)
    return new Set(out)
  }
  assert.deepEqual(heights(), new Set([1]))
  height = 2
  assert.deepEqual(heights(), new Set([1]))
  parked.refresh([x - 500, x + 500, z - 500, z + 500])
  assert.deepEqual(heights(), new Set([2]))
})

test('the paths of people go around parked cars and the poles of the traffic lights', () => {
  const town = loadTown([0, 0])
  const near = town.standing(0, 768, 0, 768)
  const rings = near.filter((c) => c.ring)
  assert.ok(rings.length > 50 && near.length > rings.length, `${rings.length} of ${near.length}`)
  const inCar = readPaths(0, 0, town.terrain).flatMap(({ line }) => line.slice(1).map((b, i) => [(b[0] + line[i][0]) / 2, (b[1] + line[i][1]) / 2]))
    .filter(([x, z]) => rings.some((c) => inside(c.ring, x, z)))
  assert.deepEqual(inCar, [])
})
