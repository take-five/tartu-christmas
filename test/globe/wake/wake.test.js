import test from 'node:test'
import assert from 'node:assert/strict'
import { SQUARE, shareOf } from '../../../src/globe/wake/districts.js'
import { STAGES } from '../../../src/globe/wake/stages.js'
import { Wake } from '../../../src/globe/wake/Wake.js'
import { TREE, place } from '../../../src/square/layout.js'

/** A place that keeps one value, like the browser does. */
const store = (value = null) => ({ value, read() { return this.value }, write(next) { this.value = next } })
/** A storage that the browser blocks: it keeps nothing. */
const blocked = { read: () => null, write() {} }
const run = (wake, seconds, step = 1 / 30) => { for (let t = 0; t < seconds; t += step) wake.update(step) }

const [FIRST, SECOND, LAST] = STAGES
const { wave: { reachAt, done: DONE }, tree: { climbAt, star: STAR } } = FIRST
/** The stages that are awake for the next visitor of the page. */
const awakeIn = (wake) => STAGES.filter((stage) => wake.has(stage)).map(({ id }) => id)

const HALL = place(-36, 0)
const ARCH = place(138, 8.6)
const RIVER = place(190, 0)
const RUINS = [-446, -12]
const RUUTLI = place(-15, -90)

test('the district has the square, its houses and the arch, and not the streets behind them', () => {
  for (const [x, z] of [HALL, ARCH, place(TREE.u, TREE.v), place(40, -38), place(118, -28)]) assert.equal(shareOf(SQUARE, x, z), 1)
  for (const [x, z] of [RIVER, RUUTLI, [-446, -12], place(-10, 90)]) assert.equal(shareOf(SQUARE, x, z), 0)
})

test('the city is asleep at the start, and nothing in it moves', () => {
  const wake = new Wake(store())
  run(wake, 20)
  assert.equal(wake.turn, FIRST)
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

test('a press during the wave does nothing', () => {
  const wake = new Wake(store())
  let rings = 0
  wake.on('ring', () => rings++)
  wake.ring()
  run(wake, 2)
  const { reach } = wake
  assert.equal(wake.turn, null)
  assert.equal(wake.ring(), false)
  assert.equal(wake.reach, reach)
  assert.equal(rings, 1)
})

test('the square stays awake for the next visit, also when the page closes during the wave', () => {
  const kept = store()
  new Wake(kept).ring()
  const next = new Wake(kept)
  assert.equal(next.isAwake(...ARCH), true)
  assert.equal(next.isAwake(...RIVER), false)
  assert.equal(next.turn, SECOND)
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
    assert.equal(wake.turn, FIRST)
  }
})

test('the menu wakes everything and freezes it again', () => {
  const kept = store()
  const wake = new Wake(kept)
  wake.wakeAll()
  run(wake, 4)
  for (const [x, z] of [ARCH, RIVER, RUUTLI]) assert.equal(wake.isAwake(x, z), true)
  assert.equal(new Wake(kept).isAwake(...RIVER), true)
  assert.equal(wake.turn, null)
  wake.freeze()
  run(wake, 4)
  for (const [x, z] of [ARCH, RIVER, RUUTLI]) {
    assert.equal(wake.isAwake(x, z), false)
    assert.equal(new Wake(kept).isAwake(x, z), false)
  }
  assert.equal(wake.turn, FIRST)
})

test('the stages come in the order of the list, each with one press, and each leaves the later ones asleep', () => {
  const kept = store()
  const wake = new Wake(kept)
  const places = [ARCH, RIVER, RUINS]
  STAGES.forEach((stage, i) => {
    assert.equal(wake.turn, stage)
    wake.ring()
    assert.equal(wake.turn, null)
    run(wake, stage.wave.done + 1)
    places.forEach((at, k) => assert.equal(wake.isAwake(...at), k <= i, `${stage.id}, place ${k}`))
    assert.deepEqual(awakeIn(new Wake(kept)), STAGES.slice(0, i + 1).map(({ id }) => id))
  })
  assert.equal(wake.turn, null)
  assert.equal(wake.isAllAwake, true)
  assert.equal(wake.ring(), false)
})

test('a town that was awake in an earlier version of the page is still awake', () => {
  assert.equal(new Wake(store('["square","rest"]')).isAllAwake, true)
})

test('a stage that is added later comes first when the visitor did not have it yet', () => {
  const fountain = { ...SECOND, id: 'fountain' }
  const wake = new Wake(store('["square","river"]'), [FIRST, fountain, SECOND, LAST])
  assert.equal(wake.turn, fountain)
})

test('the town freezes from any stage, also during a wave, and then begins with the first one', () => {
  for (const count of [1, 2, 3]) {
    const kept = store()
    const wake = new Wake(kept)
    for (let i = 0; i < count; i++) {
      wake.ring()
      run(wake, i === count - 1 ? 3 : STAGES[i].wave.done + 1)
    }
    wake.freeze()
    run(wake, 4)
    for (const at of [HALL, ARCH, RIVER, RUINS]) assert.equal(wake.isAwake(...at), false)
    assert.equal(wake.turn, FIRST)
    assert.deepEqual(awakeIn(new Wake(kept)), [])
  }
})

test('a wave does not touch what is awake already, and it is slow enough on the bridge to see each lamp', () => {
  const wake = new Wake(store('["square"]'))
  wake.ring()
  run(wake, 1)
  assert.equal(wake.isAwake(...ARCH), true)
  assert.equal(wake.wakes(...ARCH), false)
  assert.equal(wake.wakes(...RIVER), true)
  assert.ok(SECOND.wave.timeAt(60) - SECOND.wave.timeAt(5) > 1.8)
})

test('the last wave is the largest one and reaches the whole town', () => {
  for (const { wave } of [FIRST, SECOND]) assert.ok(LAST.wave.reachAt(LAST.wave.done) > 3 * wave.reachAt(wave.done))
  assert.ok(LAST.wave.done > FIRST.wave.done)
})
