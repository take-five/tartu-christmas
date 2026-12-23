import assert from 'node:assert/strict'
import { test } from 'node:test'
import { middleOf } from '../../src/photos/crop.js'

test('a picture is cut from the middle of the view and keeps its form on a wide and on a high screen', () => {
  assert.deepEqual(middleOf({ width: 1600, height: 800 }, 3 / 4), { x: 500, y: 0, width: 600, height: 800 })
  assert.deepEqual(middleOf({ width: 1600, height: 800 }, 3 / 4, 0.5), { x: 650, y: 200, width: 300, height: 400 })
  assert.deepEqual(middleOf({ width: 300, height: 800 }, 3 / 4), { x: 0, y: 200, width: 300, height: 400 })
})
