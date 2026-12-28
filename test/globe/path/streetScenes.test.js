import test from 'node:test'
import assert from 'node:assert/strict'
import { roundAt } from '../../../src/globe/path/scenes/candles.js'
import { countAfter } from '../../../src/globe/path/scenes/CupTower.js'
import { step } from '../../../src/globe/path/scenes/slide.js'

test('the flame goes along the row one by one, and after the sneeze all candles are out', () => {
  const most = [0, 0, 0, 0, 0, 0]
  let last = 0
  for (let t = 0; t < 7.5; t += 0.1) {
    const { lights } = roundAt(t)
    const count = lights.filter((v) => v === 1).length
    assert.ok(count >= last && count <= last + 1)
    assert.ok(lights.every((v, k) => !k || v <= lights[k - 1]))
    lights.forEach((v, k) => { most[k] = Math.max(most[k], v) })
    last = count
  }
  assert.deepEqual(most.slice(0, 5), [1, 1, 1, 1, 1])
  assert.deepEqual(roundAt(9).lights, [1, 1, 1, 1, 1, 1])
  const after = Array.from({ length: 170 }, (_, k) => roundAt(k / 10)).find(({ stage, after }) => stage === 'stares' && after > 1)
  assert.deepEqual(after.lights, [0, 0, 0, 0, 0, 0])
})

test('a child slides down, comes out of the heap and climbs up again, in this order', () => {
  const one = { stage: 'sits', clock: 0, s: 0, v: 0 }
  const seen = []
  for (let t = 0; t < 30; t += 0.05) if (step(one, 0.05).stage !== seen.at(-1)) seen.push(one.stage)
  assert.deepEqual(seen.slice(0, 6), ['sits', 'slides', 'hidden', 'laughs', 'climbs', 'sits'])
})

test('the tower of empty cups grows with each cup of the bear and does not end with the other guests', () => {
  const drinks = (count, isBear, times) => Array.from({ length: times }, () => (count = countAfter(count, isBear)))
  const start = countAfter()
  const grown = drinks(start, true, 5)
  assert.deepEqual(grown, [1, 2, 3, 4, 5].map((k) => start + k))
  assert.deepEqual(drinks(grown.at(-1), false, 3), [5, 3, 2])
  assert.equal(drinks(start, true, 50).at(-1), 9)
})
