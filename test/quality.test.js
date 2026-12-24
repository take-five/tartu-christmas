import test from 'node:test'
import assert from 'node:assert/strict'
import { FULL, LIGHT, pixelRatio, qualityFor } from '../src/render/quality.js'
import { QualitySteps } from '../src/render/QualitySteps.js'

test('only a device whose main pointer is a finger gets the light level', () => {
  assert.equal(qualityFor(true), LIGHT)
  assert.equal(qualityFor(false), FULL)
  assert.equal(qualityFor(false, '?stats&light'), LIGHT)
  assert.equal(qualityFor(false, '?stats'), FULL)
  assert.deepEqual(Object.keys(LIGHT).sort(), Object.keys(FULL).sort())
})

test('a computer draws 1.25 pixels for each point at any size of the window', () => {
  for (const [width, height] of [[1512, 860], [3840, 2160]]) assert.equal(pixelRatio({ width, height, density: 2 }, FULL), 1.25)
  assert.equal(pixelRatio({ width: 1440, height: 810, density: 1 }, FULL), 1)
})

test('the light level has at most 800,000 pixels, and a small phone stays sharp', () => {
  const drawn = (width, height, density, share) => width * height * pixelRatio({ width, height, density }, LIGHT, share) ** 2
  assert.ok(Math.abs(drawn(1280, 800, 2) - 8e5) < 1)
  assert.ok(Math.abs(drawn(1280, 800, 2, 0.5) - 4e5) < 1)
  assert.ok(Math.abs(drawn(1480, 924, 2) - 8e5) < 1)
  assert.equal(pixelRatio({ width: 800, height: 360, density: 3 }, LIGHT), 1.5)
  assert.equal(pixelRatio({ width: 800, height: 360, density: 1 }, LIGHT), 1)
})

/** Plays the device for some seconds. `cost` gives the milliseconds of a picture at a step. Returns the changes as [second, step]. */
function play(steps, { seconds, cost, hertz = 60, wanted = (step) => step.rate, loads = () => false }) {
  const refresh = 1000 / hertz
  const changes = []
  for (let now = 0; now < seconds * 1000;) {
    const rate = wanted(steps.current)
    if (steps.update(now, rate, loads(now))) changes.push([Math.round(now / 1000), LIGHT.steps.indexOf(steps.current)])
    now += Math.max(1, Math.ceil(Math.max(refresh * Math.round(hertz / rate), cost(steps.current, now)) / refresh - 1e-6)) * refresh
  }
  return changes
}
const light = () => new QualitySteps(LIGHT.steps)
/** A chip that needs this many milliseconds for all pixels of the light level. */
const chip = (ms) => ({ share }) => ms * share

test('a fast tablet stays at the best step', () => {
  for (const hertz of [60, 120]) assert.deepEqual(play(light(), { seconds: 300, cost: chip(12), hertz }), [])
})

test('a tablet that is a little too slow draws fewer pixels', () => {
  const steps = light()
  assert.deepEqual(play(steps, { seconds: 30, cost: chip(20) }), [[5, 1]])
})

test('a much slower tablet goes to an even 30 at once, and lower only while it is late', () => {
  assert.deepEqual(play(light(), { seconds: 30, cost: chip(45) }), [[5, 2], [10, 3]])
  assert.deepEqual(play(light(), { seconds: 40, cost: ({ share }) => 20 + 60 * share }).map(([, step]) => step), [LIGHT.steps.length - 1])
})

test('a device with 8 pictures per second gets the cheapest step after 3 seconds', () => {
  const [[at, step], ...more] = play(light(), { seconds: 25, cost: () => 125 })
  assert.ok(at <= 4, `${at} s`)
  assert.ok(LIGHT.steps[step].bare)
  assert.deepEqual(more, [])
})

test('tries of a better step become rare when they fail', () => {
  const changes = play(light(), { seconds: 1200, cost: chip(20) })
  const tries = changes.filter(([, step]) => step === 0).map(([at]) => at)
  assert.ok(tries.length >= 3 && tries.length <= 6, `${tries}`)
  const gaps = tries.slice(1).map((at, i) => at - tries[i])
  assert.ok(gaps.every((gap, i) => i === 0 || gap > gaps[i - 1] * 1.7), `${tries}`)
})

test('tries from the cheapest step become rare too', () => {
  const changes = play(light(), { seconds: 600, cost: ({ bare }) => (bare ? 20 : 125) })
  assert.ok(changes.length > 3 && changes.length < 12, `${changes.length}`)
})

test('the sharpness comes back when the chip has less to do', () => {
  const steps = light()
  play(steps, { seconds: 120, cost: ({ share }, now) => (now < 20_000 ? 20 : 10) * share })
  assert.equal(steps.current, LIGHT.steps[0])
})

test('single late pictures change nothing', () => {
  let i = 0
  assert.deepEqual(play(light(), { seconds: 100, cost: () => (i++ % 8 ? 10 : 30) }), [])
})

test('a quiet page at 30 pictures does not count as a proof for 60', () => {
  const steps = light()
  play(steps, { seconds: 10, cost: chip(20) })
  assert.deepEqual(play(steps, { seconds: 200, cost: chip(20), wanted: () => 30 }), [])
})

test('a hidden page is not late', () => {
  const steps = light()
  for (let i = 0; i < 50; i++) assert.equal(steps.update(i * 5000, 60), false)
})

test('the full level has one step', () => {
  const steps = new QualitySteps(FULL.steps)
  play(steps, { seconds: 60, cost: () => 100 })
  assert.equal(steps.current, FULL.steps[0])
})

/** A walk loads a new part of the city for 1.5 of 10 seconds, and the pictures of this time take 50 ms. */
const loads = (now) => now % 10_000 > 8500
const walk = (now, usual) => (loads(now) ? 50 : usual)

test('late pictures of a short loading time do not change the sharpness', () => {
  const at30 = light()
  // This chip needs 30 pictures per second, and goes there at the start.
  assert.deepEqual(play(at30, { seconds: 25, cost: ({ share }, now) => walk(now, 45 * share), loads }).at(-1)[1], 3)
  assert.deepEqual(play(light(), { seconds: 200, cost: (_, now) => walk(now, 12), loads }), [])
  // Without the news about loading the same pictures change it.
  assert.ok(play(light(), { seconds: 200, cost: (_, now) => walk(now, 12) }).length > 0)
})

test('a device that is too slow is still found while the city loads all the time', () => {
  assert.deepEqual(play(light(), { seconds: 30, cost: chip(20), loads: () => true }), [[13, 1]])
})
