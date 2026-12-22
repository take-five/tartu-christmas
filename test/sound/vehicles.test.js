import test from 'node:test'
import assert from 'node:assert/strict'
import { doorMove, engineSpeed, heard } from '../../src/sound/Vehicles.js'

test('the engine is slowest when the vehicle stands, and drops at each change of gear', () => {
  assert.equal(engineSpeed(0), 1)
  assert.ok(engineSpeed(7.9) > engineSpeed(8.1))
  for (let v = 0; v < 45; v += 0.1) assert.ok(engineSpeed(v) >= 1 && engineSpeed(v) <= 1.96)
})

test('the doors are heard once when they begin to move', () => {
  const heardMoves = (states) => states.map((s, i) => doorMove(states[i - 1], s)).filter(Boolean)
  assert.deepEqual(heardMoves([0, 0, 0.1, 0.5, 1, 1, 0.9, 0.4, 0, 0]), ['open', 'close'])
  assert.deepEqual(heardMoves([1, 1, 1]), [])
  // A closing door that opens again for a passenger makes no second sound.
  assert.deepEqual(heardMoves([1, 0.7, 0.5, 0.8, 1]), ['close'])
})

const ear = { x: 0, y: 0, z: 0 }
const car = (key, x, extra) => ({ key, kind: 'car', x, y: 0, z: 0, speed: 5, ...extra })

test('only the nearest vehicles are heard, and the one of the player is first', () => {
  const list = heard(ear, [car('a', 40), car('b', 10), car('c', 300), car('d', 30), car('e', 20), car('f', 50), car('own', 200, { inside: true })])
  assert.deepEqual(list.map((v) => v.key), ['own', 'b', 'e', 'd'])
})
