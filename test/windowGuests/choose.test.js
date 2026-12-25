import test from 'node:test'
import assert from 'node:assert/strict'
import { nearestPlaces } from '../../src/windowGuests/choose.js'

/** Places 6 m long beside each other. The street is at larger z. */
const places = [0, 10, 20, 30, 40].map((x) => ({ origin: [x, 0], right: [1, 0], into: [0, -1], length: 6 }))
const near = (player, { most = 2, open = [] } = {}) => nearestPlaces(places, player, most, (p) => open.includes(p)).map((p) => places.indexOf(p))

test('the nearest places on the side of the street get guests', () => {
  assert.deepEqual(near({ x: 3, z: 5 }), [0, 1])
  assert.deepEqual(near({ x: 3, z: 5 }, { most: 9 }), [0, 1, 2])
  assert.deepEqual(near({ x: 3, z: -5 }), [])
  assert.deepEqual(near({ x: 3, z: 40 }), [])
})

test('an open place stays a little longer, so the player sees no change at the border', () => {
  assert.deepEqual(near({ x: 18.5, z: 5 }), [2, 1])
  assert.deepEqual(near({ x: 18.5, z: 5 }, { most: 1 }), [2])
  assert.deepEqual(near({ x: 18.5, z: 5 }, { most: 1, open: [places[1]] }), [1])
  assert.deepEqual(near({ x: 3, z: 27 }, { open: [places[0]] }), [0])
})
