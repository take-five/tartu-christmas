import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPace } from '../src/render/framePace.js'

/** The times at which a display with this refresh rate draws a new picture. */
const drawn = (hertz, { seconds = 2, jitter = 0, from = 1000 } = {}) => {
  const isDue = createPace(60)
  return Array.from({ length: hertz * seconds }, (_, i) => from + (i * 1000) / hertz + jitter * Math.sin(i * 7)).filter(isDue)
}

test('a 120 Hz display draws 60 even pictures per second', () => {
  const times = drawn(120)
  assert.equal(times.length, 120)
  assert.ok(times.slice(1).every((t, i) => Math.abs(t - times[i] - 1000 / 60) < 0.01))
})

test('a 60 Hz display draws every picture, also when its times vary by a millisecond', () => {
  assert.equal(drawn(60).length, 120)
  assert.equal(drawn(60, { jitter: 1 }).length, 120)
})

test('other displays stay at 60 or less and do not lose many pictures', () => {
  for (const hertz of [75, 90, 100, 144, 165, 240]) {
    const count = drawn(hertz).length
    assert.ok(count <= 121 && count >= 112, `${hertz} Hz: ${count}`)
  }
})

test('after a pause the pictures do not come faster to catch up', () => {
  const isDue = createPace(60)
  isDue(0)
  const times = Array.from({ length: 120 }, (_, i) => 60000 + (i * 1000) / 120).filter(isDue)
  assert.equal(times.length, 60)
})
