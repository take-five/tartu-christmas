import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FOUNTAIN, RINK } from '../../../src/globe/later/layout.js'
import { ROUND, danceAt } from '../../../src/globe/later/skaters/dance.js'
import { Skaters } from '../../../src/globe/later/skaters/Skaters.js'

const STEP = 1 / 30
const run = (skaters, seconds, look = () => {}) => {
  for (let t = 0; t < seconds; t += STEP) {
    skaters.update(STEP)
    look(skaters)
  }
}
const fromMiddle = ({ root: { position: p } }) => Math.hypot(p.x - RINK.x, p.z - RINK.z)

test('the pair stays on the ice between the fountain and the wall', () => {
  run(new Skaters(), ROUND * 2, ({ him, her }) => {
    for (const doll of [him, her]) {
      assert.ok(fromMiddle(doll) > FOUNTAIN.radius + 0.6)
      assert.ok(fromMiddle(doll) < RINK.radius - 0.8)
    }
  })
})

test('no part of the dance starts with a jump', () => {
  let before = danceAt(0)
  for (let t = STEP; t < ROUND * 2.5; t += STEP) {
    const now = danceAt(t)
    for (const who of ['him', 'her']) {
      for (const name of ['x', 'z', 'up']) assert.ok(Math.abs(now[who][name] - before[who][name]) < 0.2, `${who} ${name} at ${t}`)
      assert.ok(Math.abs(now[who].yaw - before[who].yaw) < 0.6, `${who} turns at ${t}`)
    }
    before = now
  }
})

test('after a shake both sit on the ice, and then they stand up and skate on', () => {
  const skaters = new Skaters()
  run(skaters, 3)
  skaters.fall()
  assert.equal(skaters.isDown, true)
  run(skaters, 2)
  for (const name of ['him', 'her']) assert.ok(skaters.poses[name].up < -0.25, `${name} does not sit`)
  const { time, angle } = skaters
  run(skaters, 1)
  assert.equal(skaters.time, time, 'the dance waits')
  assert.ok(Math.abs(skaters.angle - angle) < 1e-9, 'they do not slide on')
  run(skaters, 5)
  assert.equal(skaters.isDown, false)
  for (const name of ['him', 'her']) assert.ok(Math.abs(skaters.poses[name].up) < 0.1, `${name} does not stand`)
  run(skaters, 2)
  assert.ok(skaters.angle > angle + 0.3)
})

test('a second shake keeps them on the ice for longer', () => {
  const skaters = new Skaters()
  skaters.fall()
  run(skaters, 3)
  skaters.fall()
  run(skaters, 3)
  assert.equal(skaters.isDown, true)
  run(skaters, 4)
  assert.equal(skaters.isDown, false)
})
