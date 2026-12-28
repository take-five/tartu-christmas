import test from 'node:test'
import assert from 'node:assert/strict'
import { roundAt as chaseAt } from '../../../src/globe/path/scenes/gingerMan.js'
import { bowAt } from '../../../src/globe/path/scenes/mice.js'
import { fallOf, roundAt as pullAt } from '../../../src/globe/path/scenes/porch.js'
import { POLKA } from '../../../src/globe/sound/pieces.js'

const every = (seconds, step = 0.05) => Array.from({ length: Math.round(seconds / step) }, (_, k) => k * step)
const apart = ([a, b], [c, d]) => Math.hypot(a - c, b - d)

test('the baker comes close but does not catch the gingerbread man, and neither of them jumps from place to place', () => {
  const gaps = []
  let last = null
  for (const t of every(60)) {
    const { ginger, baker } = chaseAt(t)
    gaps.push(apart(ginger.at, baker.at))
    if (last) for (const [now, before] of [[ginger, last.ginger], [baker, last.baker]]) assert.ok(apart(now.at, before.at) < 0.3, `${t.toFixed(2)}: ${apart(now.at, before.at).toFixed(2)} m`)
    last = { ginger, baker }
  }
  const nearest = Math.min(...gaps)
  assert.ok(nearest > 1 && nearest < 1.7, `${nearest}`)
})

test('the gingerbread man waves behind the back of the baker after each run', () => {
  const waves = every(60).map(chaseAt).filter(({ ginger }) => ginger.does === 'waves' && ginger.looks === 'player').filter(({ t }) => t < 12.8)
  assert.ok(new Set(waves.map(({ isBack }) => isBack)).size === 2)
  for (const { baker, ginger } of waves) {
    const [dx, dz] = [ginger.at[0] - baker.at[0], ginger.at[1] - baker.at[1]]
    assert.ok(Math.sin(baker.heading) * dx + Math.cos(baker.heading) * dz < 0)
  }
})

test('the bear comes out only after a push, and is in the porch again before the next one', () => {
  const stages = [...every(60).reduce((list, t) => { const { stage } = pullAt(t); return list.at(-1) === stage ? list : [...list, stage] }, [])]
  assert.equal(stages[stages.indexOf('pop') - 1], 'push')
  assert.ok(stages.filter((stage) => stage === 'pop').length >= 2)
  let last = null
  for (const t of every(60)) {
    const { back } = pullAt(t)
    if (last !== null && back < last) assert.ok(back === 0 && last > 0.97)
    last = back
  }
})

test('the three helpers fall in different directions and stand up one after another', () => {
  const lies = [0, 1, 2].map((k) => fallOf(k, 1.6))
  assert.equal(new Set(lies.map(({ turn }) => turn.toFixed(1))).size, 3)
  const ends = [0, 1, 2].map((k) => every(6).findLast((t) => fallOf(k, t).down > 0.02))
  assert.ok(Math.min(...[[0, 1], [1, 2], [0, 2]].map(([a, b]) => Math.abs(ends[a] - ends[b]))) > 0.25, `${ends}`)
})

test('the mice bow once in each pause, and all parts of their piece end together', () => {
  assert.equal(bowAt(null), 0)
  assert.ok(Math.max(...every(5).map(bowAt)) > 0.95)
  assert.ok(bowAt(5) < 0.01)
  const end = Math.max(...POLKA.events.map(({ at, lasts }) => at + lasts))
  assert.ok(end < POLKA.seconds && end > POLKA.seconds - 1)
  assert.deepEqual([...new Set(POLKA.events.map(({ instrument }) => instrument))].sort(), ['reed', 'string', undefined])
})
