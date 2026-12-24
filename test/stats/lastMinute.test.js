import test from 'node:test'
import assert from 'node:assert/strict'
import { LastMinute } from '../../src/stats/summary.js'

test('the last minute has the number of late pictures and the longest one, and forgets older ones', () => {
  const minute = new LastMinute()
  assert.deepEqual([minute.late, minute.longest], [0, 0])
  let now = 0
  const show = (gap, rate = 30) => minute.add((now += gap), gap, rate)
  for (const gap of [33, 50, 90, 33, 67]) show(gap)
  assert.deepEqual([minute.late, minute.longest], [3, 90])
  // The same gap is late when the page wants 60 pictures, and a pause does not count.
  show(33, 60)
  show(5000)
  assert.deepEqual([minute.late, minute.longest], [4, 90])
  for (let i = 0; i < 1900; i++) show(33)
  assert.deepEqual([minute.late, minute.longest], [0, 33])
})
