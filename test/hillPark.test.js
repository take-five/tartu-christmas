import test from 'node:test'
import assert from 'node:assert/strict'
import * as tennis from '../src/landmarks/tennis.js'
import * as hill from '../src/landmarks/kissingHill.js'
import * as playground from '../src/landmarks/playground.js'
import { buildSite, checkLandmark, free, siteOf } from './hillSite.js'

// The east side of the stadium is on a slope, 3 m above the courts. The lamp masts are 10 m high.
// The street fence continues for 10 m past the stadium outline to the house Baeri 6.
test('the tennis courts are closed and dark in winter', () => {
  const { full } = checkLandmark(tennis, 30248806, { tolerance: 11, height: [5, 8], near: 12000, far: 2500 })
  assert.equal(full.lights.length, 0)
  assert.equal(full.bulbs.position.length, 0)
  const { ground } = siteOf(30248806)
  assert.ok(!free(full.colliders, -550.8, -20, ground(-550.8, -20)), 'the fence stops the player')
  assert.ok(free(full.colliders, -541, -20, ground(-541, -20)), 'the courts are empty')
})

test('the street side of the courts has a 3 m fence, a closed gate and plain green screens', () => {
  for (const far of [false, true]) {
    const { builders, colliders } = buildSite(tennis, 30248806, far)
    const { ground } = siteOf(30248806)
    const post = builders.metal.position.filter((_, i) => i % 3 === 1 && Math.hypot(builders.metal.position[i - 1] + 552.6, builders.metal.position[i + 1] - 16.3) < 0.2)
    const high = Math.max(...post) - ground(-552.6, 16.3)
    assert.ok(high > 2.9 && high < 3.3, `gate post is ${high} m high`)
    assert.ok(builders.fabric.index.length > 0, 'the screens are there')
    for (let z = -36; z < 25; z += 0.5) {
      const x = Array.from({ length: 41 }, (_, k) => -554 + k * 0.1).find((v) => !free(colliders, v, z, ground(v, z), 0.05))
      assert.ok(x, `a player gets through the fence at z ${z}`)
    }
  }
})

test('the tennis clubhouse fits its place and budget', () => {
  const { full } = checkLandmark(tennis, 30238603, { tolerance: 1.6, height: [2.4, 5], near: 8000, far: 1200 })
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
