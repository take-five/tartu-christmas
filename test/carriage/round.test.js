import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceBetween, distanceTo, outline } from '../../src/vehicles/outline.js'
import { drive } from './world.js'

/** One round among people and cars: how near others come, and how long the carriage stands. */
function round(options) {
  const seen = { person: Infinity, car: Infinity, stop: 0, seconds: null, worstStep: 0 }
  let stands = 0
  drive(600, ({ carriage, pool, visitors, traffic }, t) => {
    if (t === 0) carriage.start(0)
    const isNear = (p) => Math.hypot(p.x - carriage.place.x, p.z - carriage.place.z) < 14
    for (const ring of carriage.outlines) {
      for (const p of [...pool.people, ...visitors.people].filter(isNear)) seen.person = Math.min(seen.person, distanceTo(ring, p.x, p.z))
      for (const car of traffic.cars.filter(({ place }) => isNear(place))) seen.car = Math.min(seen.car, distanceBetween(ring, outline(car.place, car.type)))
    }
    stands = carriage.mode === 'drives' && carriage.v < 0.05 ? stands + 0.1 : 0
    seen.stop = Math.max(seen.stop, stands)
    if (carriage.mode === 'waits' && t > 10) {
      seen.seconds = t
      return false
    }
  }, options)
  return seen
}

for (const seed of [2, 8]) test(`the carriage comes back to the square through crowd ${seed}, and touches nobody`, () => {
  const { person, car, stop, seconds } = round({ seed })
  assert.ok(seconds > 240 && seconds < 400, `the round took ${seconds} s`)
  assert.ok(stop < 40, `it stood for ${stop} s`)
  // This is the distance to the middle of a body.
  assert.ok(person > 0.05, `a person was ${person} m away`)
  assert.ok(car > 0.4, `a car was ${car} m away`)
})

test('people make room before the horse and the wheels are beside them, and do not hop back to their path', () => {
  // In these crowds a person came nearer than 0.3 m on the first metres of the round, because the path pulled them back to the wheels.
  for (const seed of [10, 11, 12, 22]) {
    let [near, quick] = [Infinity, 0]
    drive(35, ({ carriage, pool }, t) => {
      if (t === 0) carriage.start(0)
      for (const p of pool.people) {
        const away = Math.min(...carriage.outlines.map((ring) => distanceTo(ring, p.x, p.z)))
        near = Math.min(near, away)
        if (away < 1.5) quick = Math.max(quick, p.speed)
      }
    }, { seed })
    assert.ok(near > 0.35, `crowd ${seed}: a person was ${near.toFixed(2)} m away`)
    assert.ok(quick < 2.6, `crowd ${seed}: a person moved with ${quick.toFixed(1)} m/s`)
  }
})

test('the horse waits for the player who stands in its way, and goes on when they leave', () => {
  let block = null
  let passed = null
  drive(120, ({ carriage }, t) => {
    if (t === 0) carriage.start(0)
    if (!block && t > 15) {
      const [x, z] = carriage.track.pointAt(carriage.s + 6)
      block = { x, z, from: t }
    }
    if (block && t < block.from + 30) assert.ok(carriage.outlines.every((ring) => distanceTo(ring, block.x, block.z) > 0.5), 'nobody is hit')
    if (block && Math.abs(t - block.from - 29) < 0.05) assert.equal(carriage.v, 0)
    if (block && t > block.from + 30) Object.assign(block, { x: 1e4, z: 1e4 })
    if (block && t > block.from + 45) passed = carriage.v
    return passed === null
  }, { seed: 4, limit: 0, player: ({ carriage }) => block ?? { x: carriage.place.x + 1e4, z: 1e4 } })
  assert.ok(passed > 0.8, `${passed} m/s`)
})
