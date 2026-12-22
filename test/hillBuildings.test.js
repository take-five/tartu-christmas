import test from 'node:test'
import * as observatory from '../src/landmarks/observatory.js'
import * as theatre from '../src/landmarks/anatomicalTheatre.js'
import * as court from '../src/landmarks/supremeCourt.js'
import * as rotund from '../src/landmarks/rotund.js'
import * as cellar from '../src/landmarks/gunpowderCellar.js'
import assert from 'node:assert/strict'
import { buildSite, checkLandmark, free, siteOf } from './hillSite.js'

// The laser scan gives 18.3 m for the top railing. The flagpole stands on it.
test('the Old Observatory fits its place and budget', () => {
  checkLandmark(observatory, 30234436, { tolerance: 0.9, height: [18, 23.5], near: 15000, far: 3500 })
})

// The laser scan gives 18.4 m for the roof lantern of the rotunda.
test('the Old Anatomical Theatre fits its place and budget', () => {
  checkLandmark(theatre, 30221752, { tolerance: 1.6, height: [17.5, 19.5], near: 40000, far: 5000 })
})

test('a player walks in the court of the theatre and not through its walls', () => {
  const { colliders } = buildSite(theatre, 30221752)
  const { ground } = siteOf(30221752)
  assert.ok(free(colliders, -290, 210, ground(-290, 210)))
  for (const p of [[-293.3, 229.3], [-315, 205], [-262, 215], [-310, 190], [-260, 203]]) assert.ok(!free(colliders, ...p, ground(...p)), `${p} is a building`)
})

// The city model has the north front 1.5 m outside the mapped line.
// Heights are above the hill side behind the house, which is 5 m higher than the front door.
test('the Supreme Court fits its place and budget', () => {
  checkLandmark(court, 30235208, { tolerance: 3, height: [11, 15], near: 40000, far: 5000 })
})

test('the Rotund cafe fits its place and budget', () => {
  checkLandmark(rotund, 30228556, { tolerance: 1.2, height: [4, 6], near: 10000, far: 1500 })
})

test('the front of the Gunpowder Cellar reaches the top of the hill', () => {
  // The yard with its pergola and the gate reaches 28 m from the front.
  const { full } = checkLandmark(cellar, 30223514, { tolerance: 28, height: [0, 8], near: 10000, far: 1500 })
  const { ground } = siteOf(30223514)
  const top = Math.max(...full.points.map((p) => p[1]))
  assert.ok(Math.abs(top - ground(-211, 104)) < 1, `top ${top}, ground ${ground(-211, 104)}`)
  assert.ok(free(full.colliders, -211.2, 95.5, ground(-211, 97)), 'a player reaches the door')
  assert.ok(!free(full.colliders, -211.2, 98, ground(-211, 97)))
  for (let t = 0; t <= 1; t += 0.05) assert.ok(free(full.colliders, -197.4 - 13.8 * t, 73.8 + 21 * t), `the way from the gate to the door is open at ${t}`)
})
