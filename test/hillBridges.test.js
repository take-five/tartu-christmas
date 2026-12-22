import test from 'node:test'
import assert from 'node:assert/strict'
import * as angel from '../src/landmarks/angelsBridge.js'
import * as devil from '../src/landmarks/devilsBridge.js'
import { buildSite, checkLandmark, free, siteOf } from './hillSite.js'

const bridges = [
  // The laser scan shows the deck of Angel's Bridge at 24.3 m and of Devil's Bridge at 31.1 m.
  { name: "Angel's Bridge", landmark: angel, id: 33238707, deck: 24.3, clear: 5.2, road: 16.6 },
  { name: "Devil's Bridge", landmark: devil, id: 53879353, deck: 31.1, clear: 6.5, road: 12.1 },
]
const line = (id) => {
  const [a, b] = siteOf(id).ring
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const e = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  return { length, at: (s, left = 0) => [a[0] + e[0] * s + e[1] * left, a[1] + e[1] * s - e[0] * left] }
}

for (const { name, landmark, id, deck, clear, road } of bridges) {
  test(`${name} fits its place and budget`, () => {
    checkLandmark(landmark, id, { tolerance: 34, height: [1, 3], near: 10000, far: 1500 })
    const { at, length } = line(id)
    const { points } = buildSite(landmark, id)
    const middle = at(length / 2)
    const long = Math.max(...points.map(([x, , z]) => Math.hypot(x - middle[0], z - middle[1])))
    assert.ok(long < length / 2 + 3, `reaches ${long} m from the middle`)
  })

  test(`a player crosses ${name} on the deck`, () => {
    const site = siteOf(id)
    const { ring, height } = landmark.deck(site)
    const { colliders } = buildSite(landmark, id)
    const { at, length } = line(id)
    assert.equal(ring.length, 4)
    assert.ok(Math.abs(height(...at(length / 2)) - deck) < 0.5, `deck at ${height(...at(length / 2))}`)
    const shift = id === 33238707 ? -0.5 : 0.8
    for (let s = -1; s <= length + 1; s += 0.25) {
      const p = at(s, shift)
      assert.ok(free(colliders, ...p, height(...p)), `blocked at ${s} m`)
    }
    for (const s of [-1, length + 1]) assert.ok(Math.abs(height(...at(s, shift)) - site.ground(...at(s, shift))) < 0.3, 'no step at the end')
    assert.ok(!free(colliders, ...at(length / 2, shift + 1.75), deck), 'the parapet stops the player')
  })

  test(`a player walks under ${name}`, () => {
    const site = siteOf(id)
    const { colliders, points } = buildSite(landmark, id)
    const { at } = line(id)
    for (let left = -8; left <= 8; left += 0.25) {
      const p = at(road, left)
      assert.ok(free(colliders, ...p, site.ground(...p)), `blocked at ${left} m`)
    }
    const above = points.filter(([x, , z]) => Math.hypot(x - at(road)[0], z - at(road)[1]) < 1.2).map((p) => p[1])
    assert.ok(Math.min(...above) - site.ground(...at(road)) > clear - 0.7, `lowest part ${Math.min(...above)}`)
  })
}
