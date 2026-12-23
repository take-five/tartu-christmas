import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stepsOf } from '../src/render/steps.js'
import { createDisplayRate, createPace, evenRate, pictureRate } from '../src/render/framePace.js'

/** The times at which a display with this refresh rate draws a new picture. */
const drawn = (hertz, { seconds = 2, jitter = 0, from = 1000 } = {}) => {
  const pace = createPace()
  const isDue = (now) => pace(now, 60)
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
  const pace = createPace()
  const isDue = (now) => pace(now, 60)
  isDue(0)
  const times = Array.from({ length: 120 }, (_, i) => 60000 + (i * 1000) / 120).filter(isDue)
  assert.equal(times.length, 60)
})

test('a change from 30 to 60 pictures per second starts with the next call of the display', () => {
  const pace = createPace()
  const times = Array.from({ length: 240 }, (_, i) => (i * 1000) / 120).filter((now) => pace(now, now < 1000 ? 30 : 60))
  const gaps = times.slice(1).map((t, i) => t - times[i])
  assert.equal(times.filter((t) => t < 999).length, 30)
  assert.equal(times.filter((t) => t >= 999).length, 60)
  assert.ok(Math.max(...gaps) < 34)
})

const moment = { now: 100_000, lastInput: 0, hasFocus: true, travels: false, saver: false, hertz: 120 }

test('the rate falls when nobody uses the page', () => {
  assert.equal(pictureRate({ ...moment, lastInput: 99_000 }), 60)
  assert.equal(pictureRate(moment), 30)
  assert.equal(pictureRate({ ...moment, travels: true }), 60)
  assert.equal(pictureRate({ ...moment, travels: true, hasFocus: false }), 10)
})

test('a device that shows at most 30 pictures in time gets no more', () => {
  const slow = { ...moment, hertz: 60, most: 30 }
  assert.equal(pictureRate({ ...slow, lastInput: 99_000 }), 30)
  assert.equal(pictureRate({ ...slow, travels: true, saver: true }), 30)
  assert.equal(pictureRate({ ...slow, hasFocus: false }), 10)
})

test('a pointer over a window without focus brings the full rate back', () => {
  assert.equal(pictureRate({ ...moment, hasFocus: false, lastInput: 99_000 }), 60)
})

test('the battery saver only lowers the rate, and shows each picture equally long', () => {
  const saver = { ...moment, saver: true }
  assert.equal(pictureRate({ ...saver, lastInput: 99_000 }), 40)
  assert.equal(pictureRate({ ...saver, lastInput: 99_000, hertz: 60 }), 30)
  assert.equal(pictureRate(saver), 30)
  assert.equal(pictureRate({ ...saver, hasFocus: false }), 10)
  for (const hertz of [59, 60, 75, 90, 100, 119, 120, 121, 144, 165, 240]) {
    const rate = evenRate(hertz, 40)
    assert.ok(rate > 26 && rate < 41, `${hertz} Hz: ${rate}`)
    assert.ok(Number.isInteger(Math.round((hertz / rate) * 1e6) / 1e6))
  }
})

test('the refresh rate is measured also when some pictures are late', () => {
  const measure = createDisplayRate()
  let now = 0
  for (let i = 0; i < 200; i++) measure((now += i % 10 ? 1000 / 120 : 25))
  assert.equal(measure(now + 8), 120)
})

test('the world keeps its speed at 10 pictures per second, in steps that are not longer than before', () => {
  for (const dt of [0, 0.008, 0.05, 0.1, 0.117]) {
    const steps = stepsOf(dt)
    assert.ok(Math.abs(steps.reduce((a, b) => a + b) - dt) < 1e-9)
    assert.ok(Math.max(...steps) <= 0.05 + 1e-9)
  }
  assert.equal(stepsOf(0.05).length, 1)
  assert.equal(stepsOf(60).reduce((a, b) => a + b).toFixed(6), '0.150000')
})
