import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sleepAt } from '../../../src/globe/later/LeaningHouse.js'
import { Shake } from '../../../src/globe/later/Shake.js'

const STILL = { x: 0, y: 0, roll: 0, pitch: 0 }
const largest = (shake) => {
  let most = 0
  for (let k = 0; k < 30; k++) {
    shake.update(1 / 30)
    most = Math.max(most, ...Object.values(shake.sway).map(Math.abs))
  }
  return most
}

test('the view moves for a moment and then stands still', () => {
  const shake = new Shake()
  assert.deepEqual(shake.sway, STILL)
  shake.start()
  assert.ok(largest(shake) > 0.05)
  largest(shake)
  assert.deepEqual(shake.sway, STILL)
})

test('the view does not move for people who asked for less motion', () => {
  const shake = new Shake(() => true)
  shake.start()
  assert.equal(largest(shake), 0)
})

test('the Leaning House sinks lower with each breath, and then stands up', () => {
  const breath = 4.6
  const leans = [0, 1, 2, 3, 4, 5].map((n) => sleepAt((n + 0.99) * breath).lean)
  for (let k = 1; k < leans.length; k++) assert.ok(leans[k] > leans[k - 1])
  assert.ok(sleepAt(6.2 * breath).lean < leans[2])
  assert.ok(sleepAt(6.1 * breath).open > 0.3, 'it wakes for a moment')
  assert.equal(sleepAt(3.5 * breath).open, 0)
})
