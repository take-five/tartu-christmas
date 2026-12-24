import test from 'node:test'
import assert from 'node:assert/strict'
import { due } from '../src/render/rare.js'

test('without a limit everybody moves at each call, also by nothing', () => {
  const mover = {}
  assert.deepEqual([0, 0.05, 0.02].map((dt) => due(mover, dt)), [0, 0.05, 0.02])
})

test('a rare mover loses no time, and moves at once when the player sees it', () => {
  const mover = {}
  assert.deepEqual([0.125, 0.125, 0.125].map((dt) => due(mover, dt, 0.25)), [null, 0.25, null])
  assert.equal(due(mover, 0.125, 0), 0.25)
  assert.equal(due(mover, 0.125, 0), 0.125)
})
