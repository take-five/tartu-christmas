import test from 'node:test'
import assert from 'node:assert/strict'
import { insideOf } from '../../src/bus/place.js'
import { Carriage } from '../../src/carriage/Carriage.js'
import { Riders } from '../../src/carriage/Riders.js'
import { SIZE } from '../../src/carriage/size.js'
import { Cast } from '../../src/people/cast.js'
import { rng } from '../../src/random.js'
import { PathPool } from '../../src/people/paths.js'
import { loadPeople } from '../support/people.js'
import { loadCentre } from '../scenes/world.js'

const characters = await loadPeople('m9', 'w1', 'm1', 'c2')
const { city, walk, network } = loadCentre()

function create() {
  const carriage = new Carriage(city.terrain)
  const cast = new Cast(characters, rng(1))
  const pool = new PathPool({ network, walk, cast })
  return { carriage, pool, riders: new Riders({ carriage, characters: new Map(characters.map((c) => [c.id, c])), cast, pool, walk }) }
}

test('the driver sits in front, and two passengers behind', () => {
  const { carriage, riders } = create()
  assert.ok(riders.board(true))
  riders.update(0.1)
  const [driver, ...passengers] = riders.people.map((p) => ({ place: insideOf(carriage.place, p.x, p.z), y: p.y }))
  assert.ok(driver.place[1] < -0.3)
  assert.equal(passengers.length, 2)
  for (const { place: [right, back] } of passengers) assert.ok(Math.abs(right) < SIZE.width / 2 && back > 0.3 && back < 1)
})

test('nobody appears in the carriage while the player looks at it', () => {
  const { riders } = create()
  assert.equal(riders.board(false), false)
  assert.equal(riders.passengers.length, 0)
})

test('passengers step down on both sides without a jump and walk away', () => {
  const { carriage, pool, riders } = create()
  riders.board(true)
  riders.update(0)
  const [a, b] = riders.passengers
  riders.leave(false)
  let last = [a, b].map(({ x, y, z }) => [x, y, z])
  for (let i = 0; i < 30 * 10; i++) {
    riders.update(1 / 30)
    const now = [a, b].map(({ x, y, z }) => [x, y, z])
    now.forEach((p, k) => assert.ok(Math.hypot(...p.map((v, c) => v - last[k][c])) < 0.12))
    last = now
  }
  assert.deepEqual(pool.people, [a, b])
  assert.equal(riders.isBusy, false)
  for (const p of [a, b]) {
    assert.ok(Math.abs(insideOf(carriage.place, p.x, p.z)[0]) > SIZE.width / 2 + 0.4)
    assert.ok(Math.abs(p.y - walk(p.x, p.z, p.y + 0.3)) < 0.02)
    assert.ok(p.edge && !p.isGuest)
  }
})
