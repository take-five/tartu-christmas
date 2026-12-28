import test from 'node:test'
import assert from 'node:assert/strict'
import { SQUARE, boxAround, shareOf } from '../../../src/globe/wake/districts.js'
import { WAY } from '../../../src/globe/path/way.js'
import { FINALE, STAGES } from '../../../src/globe/wake/stages.js'
import { Wake } from '../../../src/globe/wake/Wake.js'
import { TREE, place } from '../../../src/square/layout.js'

/** A place that keeps one value, like the browser does. */
const store = (value = null) => ({ value, read() { return this.value }, write(next) { this.value = next } })
/** A storage that the browser blocks: it keeps nothing. */
const blocked = { read: () => null, write() {} }
const run = (wake, seconds, step = 1 / 30) => { for (let t = 0; t < seconds; t += step) wake.update(step) }

const IDS = STAGES.map(({ id }) => id)
const HALL_STAGE = STAGES[IDS.indexOf('square')]
const { wave: { reachAt, done: DONE }, tree: { climbAt, star: STAR } } = HALL_STAGE
/** What a visitor has kept before a stage, as the browser stores it. */
const before = (id) => JSON.stringify(IDS.slice(0, IDS.indexOf(id)))
/** Presses the key at the place with this id. */
const press = (wake, id) => wake.ring(STAGES[IDS.indexOf(id)])
/** The stages that are awake for the next visitor of the page. */
const awakeIn = (wake) => STAGES.filter((stage) => wake.has(stage)).map(({ id }) => id)

const HALL = place(-36, 0)
const ARCH = place(138, 8.6)
const BRIDGE = [196, -75]
/** One place of each district in the order of the stages, which no district before it wakes. */
const PLACES = [BRIDGE, [108, -60], HALL, [-45, -145], [-134, -110], [-150, 12], [-284, 57], [-384, 126], [-446, -12]]
const awakeAt = (wake) => IDS.filter((_, k) => wake.isAwake(...PLACES[k]))
/** The scenes in the side streets wake with the place before them. */
const STREETS = { bridge: [134, -112], square: [15, 217], ruutli: [-46, -268], university: [-197, -372] }

test('each side street with a scene wakes with one place of the way', () => {
  for (const [id, at] of Object.entries(STREETS)) assert.deepEqual(STAGES.filter(({ district }) => shareOf(district, ...at) > 0.9).map((one) => one.id), [id])
})

/** They belong to no stage and sleep until the finale. */
const LATE = { 'the end of Lai street': [-250, -250], 'the bank to the north': [105, -150], 'the bank to the south': [235, 60] }

test('the square has its houses and the way to Rüütli street, and not the streets behind them', () => {
  for (const [x, z] of [HALL, ARCH, place(TREE.u, TREE.v), place(40, -38), [-12, -44], [-20, -62]]) assert.equal(shareOf(SQUARE, x, z), 1)
  for (const [x, z] of [BRIDGE, PLACES[3], [-446, -12], place(-10, 90)]) assert.equal(shareOf(SQUARE, x, z), 0)
})

test('the box around a district leaves out none of it', () => {
  for (const { district } of STAGES) {
    const [x0, x1, z0, z1] = boxAround(district)
    for (let x = -530; x < 300; x += 12) for (let z = -440; z < 400; z += 12) if (x < x0 || x > x1 || z < z0 || z > z1) assert.equal(shareOf(district, x, z), 0)
  }
})

test('the city is asleep at the start, and nothing in it moves', () => {
  const wake = new Wake(store())
  run(wake, 20)
  assert.deepEqual(wake.asleep, STAGES)
  for (const [x, z] of PLACES) assert.equal(wake.isAwake(x, z), false)
})

test('each wave lights the way almost up to the next place, and leaves no dark gap on it', () => {
  STAGES.slice(1).forEach(({ id }, i) => {
    // The market stays dark for the bell, and the beam shows across the open square.
    if (id === 'square') return
    const wake = new Wake(store(JSON.stringify(IDS.slice(0, i + 1))))
    const line = WAY[id].flatMap(([x, z], k, all) => (k ? Array.from({ length: 10 }, (_, t) => all[k - 1].map((c, n) => c + ([x, z][n] - c) * (t / 10))) : []))
    const [ex, ez] = WAY[id].at(-1)
    for (const [x, z] of line) if (Math.hypot(x - ex, z - ez) > 42) assert.ok(wake.isAwake(x, z), `before ${id} it is dark at ${x.toFixed()}, ${z.toFixed()}`)
  })
})

test('the places that belong to no stage sleep until the finale', () => {
  const wake = new Wake(store(before('ruins')))
  for (const [name, at] of Object.entries(LATE)) assert.equal(wake.isAwake(...at), false, name)
  press(wake, 'ruins')
  assert.equal(wake.stage, FINALE, 'the great bell as the last one starts the finale at once')
  run(wake, 15)
  for (const [name, at] of Object.entries(LATE)) assert.equal(wake.isAwake(...at), true, name)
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
  const wake = new Wake(store(before('square')))
  const rung = []
  wake.on('ring', () => rung.push('ring'))
  wake.on('done', () => rung.push('done'))
  assert.equal(press(wake, 'square'), true)
  run(wake, 2.2)
  assert.equal(wake.isAwake(...place(-10, 0)), true)
  assert.equal(wake.isAwake(...place(75, 10)), false)
  run(wake, DONE)
  assert.equal(wake.isAwake(...place(75, 10)), true)
  assert.equal(wake.isAwake(...PLACES[3]), false)
  assert.deepEqual(rung, ['ring', 'done'])
})

test('a press during the wave does nothing', () => {
  const wake = new Wake(store())
  let rings = 0
  wake.on('ring', () => rings++)
  press(wake, 'bridge')
  run(wake, 2)
  const { reach } = wake
  assert.equal(press(wake, 'bridge'), false)
  assert.equal(press(wake, 'square'), false)
  assert.equal(wake.reach, reach)
  assert.equal(rings, 1)
})

test('a place stays awake for the next visit, also when the page closes during the wave', () => {
  const kept = store()
  press(new Wake(kept), 'bridge')
  const next = new Wake(kept)
  assert.equal(next.isAwake(...BRIDGE), true)
  assert.equal(next.isAwake(...HALL), false)
  assert.equal(next.last, STAGES[0])
})

test('without a storage the lantern still works, and the next visit starts asleep', () => {
  const wake = new Wake(blocked)
  assert.equal(press(wake, 'bridge'), true)
  run(wake, 10)
  assert.equal(wake.isAwake(...BRIDGE), true)
  assert.equal(new Wake(blocked).isAwake(...BRIDGE), false)
})

test('names that the page does not know do not count, and a value that is no list means a frozen town', () => {
  for (const value of ['', '{', '7', 'null', '["harbour"]', '[["square"]]', '[null]']) assert.deepEqual(awakeIn(new Wake(store(value))), [], value)
  assert.deepEqual(awakeIn(new Wake(store('["square","river","rest","bridge","square"]'))), ['bridge', 'square'])
})

test('the menu wakes everything and freezes it again', () => {
  const kept = store()
  const wake = new Wake(kept)
  wake.wakeAll()
  run(wake, 4)
  for (const [x, z] of PLACES) assert.equal(wake.isAwake(x, z), true)
  assert.equal(new Wake(kept).isOver, true)
  assert.equal(wake.isOver, true)
  wake.freeze()
  run(wake, 4)
  for (const [x, z] of PLACES) {
    assert.equal(wake.isAwake(x, z), false)
    assert.equal(new Wake(kept).isAwake(x, z), false)
  }
  for (const at of Object.values(LATE)) assert.equal(wake.isAwake(...at), false)
  assert.deepEqual(wake.asleep, STAGES)
})

/** A random order that is the same in each run. */
const mixed = (seed) => IDS.map((id, i) => [Math.sin(seed * 99 + i * 37) * 1e4 % 1, id]).sort(([a], [b]) => a - b).map(([, id]) => id)
const ORDERS = {
  'the way': IDS,
  'the way back': IDS.toReversed(),
  'the ruins first': ['ruins', ...IDS.slice(0, -1)],
  'the lantern skipped': [...IDS.slice(1), 'bridge'],
  ...Object.fromEntries([1, 2, 3].map((seed) => [`random order ${seed}`, mixed(seed)])),
}

test('the places wake in any order, each with one press, and each leaves the others as they are', () => {
  for (const [name, order] of Object.entries(ORDERS)) {
    const kept = store()
    let wake = new Wake(kept)
    order.forEach((id, i) => {
      const stage = STAGES[IDS.indexOf(id)]
      assert.equal(wake.ring(stage), true, name)
      assert.deepEqual([wake.climb, wake.star], order.slice(0, i).includes('square') ? [1, 1] : [0, 0], `${name}: the tree at the press of ${id}`)
      run(wake, stage.wave.done + 1)
      const woken = IDS.filter((one) => order.indexOf(one) <= i)
      assert.deepEqual(awakeAt(wake), woken, `${name}: after ${id}`)
      assert.equal(wake.ring(stage), false, 'a place that is awake does not ring again')
      assert.equal(wake.hasFinale, i === IDS.length - 1)
      if (i === IDS.length - 1) return
      for (const at of Object.values(LATE)) assert.equal(wake.isAwake(...at), false, name)
      // The next press comes after a new visit, which finds the same town.
      if (i % 2) wake = new Wake(kept)
      assert.deepEqual([awakeAt(wake), wake.last.id], [woken, id])
    })
    run(wake, FINALE.wave.done + 1)
    assert.equal(wake.isOver, true, name)
    for (const at of Object.values(LATE)) assert.equal(wake.isAwake(...at), true, name)
  }
})

test('the finale follows by itself when the last place is not the great bell', () => {
  const kept = store(JSON.stringify(IDS.slice(1)))
  const wake = new Wake(kept)
  const told = []
  for (const event of ['ring', 'done']) wake.on(event, ({ id }) => told.push(`${event} ${id}`))
  press(wake, 'bridge')
  assert.equal(wake.stage.id, 'bridge')
  run(wake, STAGES[0].wave.done - 0.5)
  assert.equal(wake.isAwake(...LATE['the end of Lai street']), false)
  run(wake, 1)
  assert.equal(wake.stage, FINALE)
  assert.notEqual(wake.time, null)
  assert.equal(wake.isAwake(...LATE['the bank to the north']), false, 'its wave has just begun')
  run(wake, FINALE.wave.done)
  assert.deepEqual(told, ['ring bridge', 'done bridge', 'ring town', 'done town'])
  assert.equal(wake.isOver, true)
  assert.equal(new Wake(kept).isOver, true)
})

test('each wave reaches the whole of its district before it is over', () => {
  for (const { id, district, wave } of STAGES) {
    let far = 0
    for (let x = -540; x < 310; x += 4) for (let z = -440; z < 400; z += 4) if (shareOf(district, x, z) > 0.5) far = Math.max(far, Math.hypot(x - district.from[0], z - district.from[1]))
    // The front has a soft edge, so the last metres may be a little late.
    assert.ok(wave.reachAt(wave.done) > far - 1, `${id}: ${far.toFixed()} m`)
  }
})

test('the town freezes from any stage, also during a wave', () => {
  for (const count of [1, 3, 9]) {
    const kept = store()
    const wake = new Wake(kept)
    for (let i = 0; i < count; i++) {
      wake.ring(STAGES[i])
      run(wake, i === count - 1 ? 3 : STAGES[i].wave.done + 1)
    }
    wake.freeze()
    run(wake, 4)
    for (const at of PLACES) assert.equal(wake.isAwake(...at), false)
    assert.equal(wake.hasFinale, false)
    assert.deepEqual(awakeIn(new Wake(kept)), [])
  }
})

test('a wave does not touch what is awake already, and it is slow enough on the bridge to see each lamp', () => {
  const wake = new Wake(store(before('square')))
  press(wake, 'square')
  run(wake, 1)
  assert.equal(wake.isAwake(...BRIDGE), true)
  assert.equal(wake.wakes(...BRIDGE), false)
  assert.equal(wake.wakes(...HALL), true)
  assert.ok(STAGES[0].wave.timeAt(65) - STAGES[0].wave.timeAt(8) > 1.8)
})

test('the last wave is the largest one and reaches the whole town', () => {
  const last = FINALE.wave
  for (const { wave } of STAGES) {
    assert.ok(last.reachAt(last.done) > 3 * wave.reachAt(wave.done))
    assert.ok(last.done > wave.done)
  }
})
