import test from 'node:test'
import assert from 'node:assert/strict'
import * as cathedral from '../src/landmarks/cathedral.js'
import { buildSite, checkLandmark, free } from './hillSite.js'

const ID = 68815

// The buttresses of the choir stand up to 2 m outside the footprint.
// The chimneys and the turret stand on the ridge, which is 26.2 m high in the LOD2 model.
test('the cathedral fits its footprint, height and budget', () => {
  checkLandmark(cathedral, ID, { tolerance: 2.6, height: [25.2, 29.2], near: 40000, far: 5000 })
})

const { colliders } = buildSite(cathedral, ID)
// Local axes of the building: s to the east, t to the north.
const at = (s, t) => [-484.1 + 0.99913 * s + 0.04169 * t, -2.9 + 0.04169 * s - 0.99913 * t]
const walk = ([s0, t0], [s1, t1]) => Array.from({ length: 101 }, (_, i) => at(s0 + ((s1 - s0) * i) / 100, t0 + ((t1 - t0) * i) / 100))

test('a player can walk through the portal, along the nave and out to both sides', () => {
  for (const path of [walk([-4, 16.5], [47, 16.5]), walk([16.7, 16], [16.7, 34]), walk([33.6, 16], [33.6, -3])]) {
    for (const p of path) assert.ok(free(colliders, ...p), `blocked at ${p}`)
  }
})

test('towers, pillars and the museum stop a player', () => {
  for (const [s, t] of [[6, 6], [6, 26], [19.5, 10.8], [30.8, 22.4], [70, 15], [88, 15]]) assert.ok(!free(colliders, ...at(s, t)), `open at ${s}, ${t}`)
})

test('the brick material is optional', () => {
  assert.equal(buildSite(cathedral, ID, false, ['brick']).triangles, buildSite(cathedral, ID).triangles)
})
