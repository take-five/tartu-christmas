import test from 'node:test'
import assert from 'node:assert/strict'
import { SQUARE, shareOf } from '../../../src/globe/wake/districts.js'
import { DONE, STAR, Wake, climbAt, reachAt } from '../../../src/globe/wake/Wake.js'
import { TREE, place } from '../../../src/square/layout.js'

/** A place that keeps one value, like the browser does. */
const store = (value = null) => ({ value, read() { return this.value }, write(next) { this.value = next } })
/** A storage that the browser blocks: it keeps nothing. */
const blocked = { read: () => null, write() {} }
const run = (wake, seconds, step = 1 / 30) => { for (let t = 0; t < seconds; t += step) wake.update(step) }

const HALL = place(-36, 0)
const ARCH = place(138, 8.6)
const RIVER = place(190, 0)
const RUUTLI = place(-15, -90)

test('the district has the square, its houses and the arch, and not the streets behind them', () => {
  for (const [x, z] of [HALL, ARCH, place(TREE.u, TREE.v), place(40, -38), place(118, -28)]) assert.equal(shareOf(SQUARE, x, z), 1)
  for (const [x, z] of [RIVER, RUUTLI, [-446, -12], place(-10, 90)]) assert.equal(shareOf(SQUARE, x, z), 0)
})

test('the city is asleep at the start, and nothing in it moves', () => {
  const wake = new Wake(store())
  run(wake, 20)
  assert.equal(wake.canRing, true)
  for (const [x, z] of [HALL, ARCH, RIVER]) assert.equal(wake.isAwake(x, z), false)
})

test('the wave starts slowly at the town hall and passes the arch within 6 seconds', () => {
  assert.equal(reachAt(0), 0)
  let last = 0
  for (let t = 0; t < 7; t += 0.1) {
    assert.ok(reachAt(t) >= last)
    last = reachAt(t)
  }
  const away = Math.hypot(ARCH[0] - SQUARE.from[0], ARCH[1] - SQUARE.from[1])
  assert.ok(reachAt(3) < away)
  assert.ok(reachAt(6) > away)
})

test('the tree lights from bottom to top after the wave has passed it, and its star is last', () => {
  const away = Math.hypot(place(TREE.u, TREE.v)[0] - SQUARE.from[0], place(TREE.u, TREE.v)[1] - SQUARE.from[1])
  const start = [...Array(100)].map((_, i) => i / 10).find((t) => climbAt(t) > 0)
  assert.ok(reachAt(start) > away)
  assert.ok(climbAt(start + 1) > climbAt(start) && climbAt(STAR) === 1)
  assert.ok(STAR < DONE)
})

test('one press wakes the square house by house, and the streets behind it stay asleep', () => {
  const kept = store()
  const wake = new Wake(kept)
  const rung = []
  wake.on('ring', () => rung.push('ring'))
  wake.on('done', () => rung.push('done'))
  assert.equal(wake.ring(), true)
  run(wake, 2.2)
  assert.equal(wake.isAwake(...place(-10, 0)), true)
  assert.equal(wake.isAwake(...ARCH), false)
  run(wake, DONE)
  assert.equal(wake.isAwake(...ARCH), true)
  for (const [x, z] of [RIVER, RUUTLI]) assert.equal(wake.isAwake(x, z), false)
  assert.deepEqual(rung, ['ring', 'done'])
})

test('a press during the wave or after it does nothing', () => {
  const wake = new Wake(store())
  let rings = 0
  wake.on('ring', () => rings++)
  wake.ring()
  run(wake, 2)
  const { reach } = wake
  assert.equal(wake.canRing, false)
  assert.equal(wake.ring(), false)
  assert.equal(wake.reach, reach)
  run(wake, 20)
  assert.equal(wake.ring(), false)
  assert.equal(rings, 1)
})

test('the square stays awake for the next visit, also when the page closes during the wave', () => {
  const kept = store()
  new Wake(kept).ring()
  const next = new Wake(kept)
  assert.equal(next.isAwake(...ARCH), true)
  assert.equal(next.isAwake(...RIVER), false)
  assert.equal(next.canRing, false)
})

test('without a storage the bell still works, and the next visit starts asleep', () => {
  const wake = new Wake(blocked)
  assert.equal(wake.ring(), true)
  run(wake, 10)
  assert.equal(wake.isAwake(...ARCH), true)
  assert.equal(new Wake(blocked).isAwake(...ARCH), false)
})

test('a kept value that this version does not know is no error and wakes nothing', () => {
  for (const value of ['', '{', '7', 'null', '["harbour"]']) {
    const wake = new Wake(store(value))
    assert.equal(wake.isAwake(...ARCH), false)
    assert.equal(wake.canRing, true)
  }
})

test('the menu wakes everything and freezes it again', () => {
  const kept = store()
  const wake = new Wake(kept)
  wake.wakeAll()
  run(wake, 4)
  for (const [x, z] of [ARCH, RIVER, RUUTLI]) assert.equal(wake.isAwake(x, z), true)
  assert.equal(new Wake(kept).isAwake(...RIVER), true)
  assert.equal(wake.canRing, false)
  wake.freeze()
  run(wake, 4)
  for (const [x, z] of [ARCH, RIVER, RUUTLI]) {
    assert.equal(wake.isAwake(x, z), false)
    assert.equal(new Wake(kept).isAwake(x, z), false)
  }
  assert.equal(wake.canRing, true)
})
