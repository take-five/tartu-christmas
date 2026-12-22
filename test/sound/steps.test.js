import test from 'node:test'
import assert from 'node:assert/strict'
import { Gait } from '../../src/sound/Steps.js'
import { underfoot } from '../../src/sound/underfoot.js'
import { place } from '../../src/square/layout.js'
import { VIEWS } from '../../src/views.js'
import { loadCity } from '../centre.js'
import { walkerIn } from '../support/walk.js'

const city = loadCity()
const walker = walkerIn(city)

/** Walks for some seconds, and returns the times of the steps and the height of the eyes at each one. */
function walk(w, seconds, keys = ['KeyW']) {
  keys.forEach((key) => w.held.add(key))
  const [gait, steps] = [new Gait(), []]
  for (let t = 0; t < seconds; t += 1 / 60) {
    w.update(1 / 60)
    if (gait.step(w)) steps.push({ t, swing: Math.sin(w.stride * 2) })
  }
  return steps
}
/** Rüütli street, looking along it. */
const inStreet = () => {
  const w = walker(-10, -37)
  w.show(VIEWS.find((v) => v.name === 'Rüütli street'))
  return w
}

test('a foot meets the ground when the eyes are lowest', () => {
  const steps = walk(inStreet(), 6)
  assert.ok(steps.length >= 13 && steps.length <= 16, `${steps.length} steps`)
  for (const { swing } of steps) assert.ok(swing < -0.9)
})

test('a runner makes three to four steps in a second', () => {
  const steps = walk(inStreet(), 6, ['KeyW', 'ShiftLeft'])
  assert.ok(steps.length >= 17 && steps.length <= 24, `${steps.length} steps`)
})

test('there are no steps in a flight, in a seat, while standing, or against a wall', () => {
  const flying = inStreet()
  flying.free = true
  flying.y += 20
  assert.equal(walk(flying, 3).length, 0)
  assert.equal(walk(inStreet(), 3, []).length, 0)
  const gait = new Gait()
  const at = (stride, x, extra) => gait.step({ stride, x, z: 0, speed: { x: 1.9, z: 0 }, free: false, seat: null, ...extra })
  at(0, 0)
  assert.equal(at(3, 0.75, { seat: {} }), 0)
  assert.ok(at(6, 1.5) > 0)
  assert.equal(at(9, 1.5), 0)
})

const under = (x, z) => underfoot(city, x, z, city.terrain.walk(x, z, 60))

test('snow, paving and wood are where the picture shows them', () => {
  assert.equal(under(...place(82, -0.3)), 'snow')
  assert.equal(under(230, -200), 'snow')
  assert.equal(under(-32, -104), 'paving')
  assert.equal(under(...place(-13, 0)), 'wood')
  const { decks } = city
  const middle = (d) => [(d.from[0] + d.to[0]) / 2, (d.from[1] + d.to[1]) / 2]
  assert.equal(under(...middle(decks.find((d) => d.name === 'Inglisild'))), 'wood')
  assert.equal(under(...middle(decks.find((d) => d.name === 'Kaarsild'))), 'paving')
})
