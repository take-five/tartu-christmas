import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { busStation, kaluri2, mcdonalds, pallas } from '../src/landmarks/index.js'
import { clearOf } from '../src/people/obstacles.js'
import { busLanes } from '../src/town/busLanes.js'
import { loadCity } from './centre.js'
import { checkLandmark, holesIn } from './support/landmark.js'

const city = loadCity()
const siteFor = (id) => {
  const { module, ...site } = city.landmarks.find((l) => l.id === id)
  return site
}

const offices = siteFor(30235223)
const built = { offices: checkLandmark(kaluri2, offices, { top: 22.5, outside: 0.6, budget: 9000, farBudget: 3500 }).near }

const restaurant = siteFor(720411)
const nearSign = [mcdonalds.PYLON, ...mcdonalds.FLAGS].map(([x, z]) => [[x - 2, z - 2], [x + 2, z - 2], [x + 2, z + 2], [x - 2, z + 2]])
built.restaurant = checkLandmark(mcdonalds, restaurant, { top: 10.6, outside: 2.3, rings: [...mcdonalds.keepOut(restaurant).map((k) => k.ring), ...nearSign], budget: 11000, farBudget: 4500 }).near

const [hall, tower] = busStation.ids.map(siteFor)
const bays = busStation.keepOut(hall).map((k) => k.ring)
built.hall = checkLandmark(busStation, hall, { top: 0.4, outside: 3.3, rings: bays, budget: 16000, farBudget: 5000 }).near
built.tower = checkLandmark(busStation, tower, { top: 8.1, outside: 3.3, budget: 9000, farBudget: 3500 }).near

const [hotel, shed] = pallas.ids.map(siteFor)
built.hotel = checkLandmark(pallas, hotel, { top: 30.3, outside: 2, rings: pallas.keepOut(hotel).map((k) => k.ring), budget: 15000, farBudget: 5000 }).near

test('Kaluri 2 replaces its plain house and has no holes', () => {
  assert.ok(!city.buildings.some((b) => b.id === 30235223))
  for (const size of holesIn({ module: kaluri2, site: offices })) assert.ok(size < 1.2, `hole of ${size} m²`)
})

test('people can walk below the upper floors of Kaluri 2, behind the pillars', () => {
  const free = clearOf(built.offices.ctx.colliders, 0.3)
  // Beside a pillar on the side towards Kaluri street, and in the middle of the house.
  assert.ok(free(575.6, 303.2, -5))
  assert.ok(!free(580, 295, -5))
})

test('McDonald\'s has no holes, a terrace that people can enter, and a free lane around it', () => {
  for (const size of holesIn({ module: mcdonalds, site: restaurant })) assert.ok(size < 0.5, `hole of ${size} m²`)
  const free = clearOf(built.restaurant.ctx.colliders, 0.3)
  assert.ok(!free(570, 383, -4.4))
  // The lane on the map from the car park round the end towards Turu street.
  const lane = [[559.4, 382.6], [554.1, 383.7], [550, 389.4], [551.5, 393.8], [555.9, 398.8], [568.7, 409.5]]
  lane.slice(1).forEach(([x, z], i) => {
    for (let t = 0; t <= 1; t += 0.1) assert.ok(free(lane[i][0] + (x - lane[i][0]) * t, lane[i][1] + (z - lane[i][1]) * t, -4.4), `lane ${i} at ${t}`)
  })
})

test('the bus station has no holes, and it replaces two plain houses', () => {
  assert.ok(!city.buildings.some((b) => busStation.ids.includes(b.id)))
  assert.equal(city.roads.filter((r) => r.cleared && r.line.length === 16).length, 1, 'one yard without snow')
  for (const site of [hall, tower]) for (const size of holesIn({ module: busStation, site })) assert.ok(size < 1.2, `hole of ${size} m²`)
})

test('people and coaches can pass below the high part of the bus station and along the platforms', () => {
  const free = clearOf([...built.hall.ctx.colliders, ...built.tower.ctx.colliders], 0.4)
  for (const line of [[[519, 260.2], [526.4, 269.2]], [[524.6, 255.1], [532.4, 263.7]], [[531, 249.1], [538.6, 258]]]) {
    for (let t = 0; t <= 1; t += 0.05) assert.ok(free(line[0][0] + (line[1][0] - line[0][0]) * t, line[0][1] + (line[1][1] - line[0][1]) * t, -4.8), `way at ${line[0]}, ${t}`)
  }
  assert.ok(!free(527.5, 252 + 3.5, -4.8) || !free(543, 246, -4.8), 'the ground floor between the ways is solid')
  assert.ok(!free(572, 219, -4.8), 'the hall is solid')
})

test('no coach stands in the lane of the station or in the way of a city bus', () => {
  const lane = [[521.1, 244.3], [524.9, 236.9], [528.8, 231.7], [533.6, 226.4], [544.8, 215.3], [549.7, 210.2], [555.7, 205.2], [561.2, 200], [570.8, 191.9]]
  const cityBus = busLanes(JSON.parse(readFileSync(new URL('../public/town/rides.json', import.meta.url))))
  const coaches = built.hall.ctx.colliders.filter((c) => c.ring).slice(1)
  assert.equal(coaches.length, busStation.COACHES.length)
  for (const { ring } of coaches) for (const [x, z] of ring) assert.ok(!cityBus(x, z), `${x}, ${z}`)
  const free = clearOf(coaches, 1.3)
  lane.slice(1).forEach(([x, z], i) => {
    for (let t = 0; t <= 1; t += 0.1) assert.ok(free(lane[i][0] + (x - lane[i][0]) * t, lane[i][1] + (z - lane[i][1]) * t, -4.8), `lane ${i} at ${t}`)
  })
})

test('Riia 4 has no holes, and people can walk below its long roof and its round room', () => {
  assert.ok(!city.buildings.some((b) => pallas.ids.includes(b.id)))
  for (const site of [hotel, shed]) for (const size of holesIn({ module: pallas, site })) assert.ok(size < 1.2, `hole of ${size} m²`)
  const free = clearOf(built.hotel.ctx.colliders, 0.3)
  const { ground } = city.terrain
  // In front of the hotel, the café and the bus stop, and beside the columns of the round room.
  for (const [x, z] of [[262, 374], [270.5, 366.5], [281, 361.5], [308, 377]]) assert.ok(free(x, z, ground(x, z)), `${x}, ${z}`)
  for (const [x, z] of [[262, 385], [290, 372]]) assert.ok(!free(x, z, ground(x, z)), `${x}, ${z}`)
})
