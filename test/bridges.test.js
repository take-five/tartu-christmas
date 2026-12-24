import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../src/geo/polygon.js'
import * as kaarsild from '../src/landmarks/kaarsild.js'
import * as kroonuaiaSild from '../src/landmarks/kroonuaiaSild.js'
import * as rahuSild from '../src/landmarks/rahuSild.js'
import * as vabadussild from '../src/landmarks/vabadussild.js'
import { checkLandmark, siteOf } from './support/landmark.js'

/** Walks along the middle of the deck from one end to the other. */
function walk({ ring, height }) {
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const [from, to] = [mid(ring[0], ring[3]), mid(ring[1], ring[2])]
  return Array.from({ length: 101 }, (_, i) => height(from[0] + (to[0] - from[0]) * i / 100, from[1] + (to[1] - from[1]) * i / 100))
}

function checkDeck(landmark, { rise, width }) {
  const level = landmark.deck(siteOf(landmark.ids[0]))
  const heights = walk(level)
  assert.ok(Math.abs(heights[0]) < 0.01 && Math.abs(heights.at(-1)) < 0.01, 'the ends meet the banks')
  assert.ok(Math.abs(Math.max(...heights) - rise) < 0.15)
  assert.ok(heights.every((h, i) => !i || Math.abs(h - heights[i - 1]) < 0.1), 'no steps')
  assert.ok(Math.abs(Math.hypot(level.ring[0][0] - level.ring[3][0], level.ring[0][1] - level.ring[3][1]) - width) < 0.6)
  const slope = landmark.deck(siteOf(landmark.ids[0], { ground: (x) => x * 0.01 }))
  const [a, b] = [walk(slope)[0], walk(slope).at(-1)]
  assert.ok(b > a, 'the deck follows the banks')
  return level
}

test('Kaarsild has a level deck with the arch above it', () => {
  const { near } = checkLandmark(kaarsild, siteOf(kaarsild.ids[0]), { top: 8.0, outside: 2.5 })
  const { ring } = checkDeck(kaarsild, { rise: 0.2, width: 7.5 })
  const middle = near.ctx.colliders.filter((c) => c.r === 0.6)
  assert.equal(middle.length, 1)
  const [{ from, to }] = middle
  assert.ok(Math.hypot(to[0] - from[0], to[1] - from[1]) > 48 && [from, to].every((p) => inside(ring, ...p)), 'the wall under the arch blocks the player')
})

test('Vabadussild has an arch 20 m above the road', () => {
  // The ends of the footprint are cut at an angle, and the arch stands outside the deck.
  checkLandmark(vabadussild, siteOf(vabadussild.ids[0]), { top: 20.2 + 1.2, outside: 11 })
  checkDeck(vabadussild, { rise: 1.2, width: 19 })
})

test('Rahu sild has the road over the arch and four obelisks', () => {
  const { near } = checkLandmark(rahuSild, siteOf(rahuSild.ids[0]), { top: 9, outside: 4.5 })
  checkDeck(rahuSild, { rise: 0.5, width: 18.6 })
  assert.equal(near.ctx.colliders.filter((c) => c.r === 1.7).length, 4)
})

test('Kroonuaia sild has its lamps over the road', () => {
  const { near } = checkLandmark(kroonuaiaSild, siteOf(kroonuaiaSild.ids[0]), { top: 8.2 + 1.9 + 0.14, outside: 4 })
  const { ring } = checkDeck(kroonuaiaSild, { rise: 1.9, width: 14.3 })
  assert.equal(near.ctx.field.lights.length, 10)
  assert.ok(near.ctx.field.lights.every((l) => inside(ring, l.x, l.z)))
})
