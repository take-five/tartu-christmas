import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshBuilder } from '../../src/geo/MeshBuilder.js'
import { holesOf, worst } from '../support/holes.js'

const box = (skip) => {
  const plaster = new MeshBuilder()
  const [a, b] = [0, 8]
  const sides = [[[a, a], [b, a], [0, -1]], [[b, a], [b, b], [1, 0]], [[b, b], [a, b], [0, 1]], [[a, b], [a, a], [-1, 0]]]
  sides.forEach(([p, q, n], i) => i !== skip && plaster.poly([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], 5, q[1]], [p[0], 5, p[1]]], [n[0], 0, n[1]], [1, 1, 1]))
  plaster.poly([[a, 5, a], [b, 5, a], [b, 5, b], [a, 5, b]], [0, 1, 0], [1, 1, 1])
  return { plaster }
}

test('the hole finder sees a missing wall and accepts a closed box', () => {
  assert.deepEqual(holesOf(box()), [])
  for (const side of [0, 1, 2, 3]) assert.ok(worst(holesOf(box(side))) > 15, `side ${side}`)
})
