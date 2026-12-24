import test from 'node:test'
import assert from 'node:assert/strict'
import { perSecond, shown, spread, thousands } from '../../src/stats/summary.js'

test('the middle and the slow value ignore the order and single long pictures', () => {
  const values = [...Array(38).fill(16), 40, 900].reverse()
  assert.deepEqual(spread(values), { middle: 16, slow: 40 })
  assert.equal(values[0], 900)
})

test('pictures per second count all the time', () => {
  assert.equal(perSecond([100, 100, 300, 300]), 5)
})

test('a missing measurement is a line, not a zero', () => {
  assert.deepEqual(spread([]), { middle: null, slow: null })
  assert.equal(perSecond([]), null)
  assert.deepEqual([null, undefined, 0, 12.345].map((v) => shown(v)), ['-', '-', '0.0', '12.3'])
  assert.equal(thousands(586_600), '587k')
})
