import test from 'node:test'
import assert from 'node:assert/strict'
import * as tennis from '../src/landmarks/tennis.js'
import * as hill from '../src/landmarks/kissingHill.js'
import * as playground from '../src/landmarks/playground.js'
import { buildSite, checkLandmark, free, siteOf } from './hillSite.js'

// The east side of the stadium is on a slope, 3 m above the courts. The lamp masts are 9 m high.
test('the tennis courts are closed and dark in winter', () => {
  const { full } = checkLandmark(tennis, 30248806, { tolerance: 1.5, height: [5, 8], near: 12000, far: 2500 })
  assert.equal(full.lights.length, 0)
  assert.equal(full.bulbs.position.length, 0)
  const { ground } = siteOf(30248806)
  assert.ok(!free(full.colliders, -549.7, -20, ground(-549.7, -20)), 'the fence stops the player')
  assert.ok(free(full.colliders, -541, -20, ground(-541, -20)), 'the courts are empty')
})

test('the tennis clubhouse fits its place and budget', () => {
  const { full } = checkLandmark(tennis, 30238603, { tolerance: 1, height: [2.4, 5], near: 8000, far: 1200 })
  assert.equal(full.lights.length, 0)
})

for (const id of [158522442, 967538186]) {
  test(`a player crosses rock bridge ${id} between its parapets`, () => {
    checkLandmark(hill, id, { tolerance: 15, height: [0.5, 3.6], near: 10000, far: 1500 })
    const site = siteOf(id)
    const { height } = hill.deck(site)
    const { colliders } = buildSite(hill, id)
    const [a, b] = [site.ring[0], site.ring.at(-1)]
    let last = height(...a)
    for (let t = 0; t <= 1; t += 0.02) {
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      const y = height(...p)
      assert.ok(free(colliders, ...p, y), `blocked at ${t}`)
      assert.ok(Math.abs(y - last) < 0.35, `step of ${y - last} at ${t}`)
      last = y
    }
    for (const p of [a, b]) assert.ok(Math.abs(height(...p) - site.ground(...p)) < 0.45, 'no high step at the end')
  })
}

for (const [id, radius, high] of [[448306424, 2.4, 1.3], [429770736, 4, 1.7], [1162525541, 5, 2.5]]) {
  test(`hill place ${id} is small`, () => {
    checkLandmark(hill, id, { tolerance: radius, height: [0.3, high], near: 6000, far: 1500 })
  })
}

test('the playground stays inside its area', () => {
  checkLandmark(playground, 234992445, { tolerance: 0, height: [2, 5], near: 5000, far: 1500 })
})
