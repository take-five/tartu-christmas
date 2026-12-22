import test from 'node:test'
import assert from 'node:assert/strict'
import { area, inside, offset, clipHalfPlane, distanceToSegment, simplify, pushOut } from '../src/geo/polygon.js'

const square = [[0, 0], [10, 0], [10, 10], [0, 10]]

test('inside separates points within the ring from points outside it', () => {
  assert.equal(inside(square, 5, 5), true)
  assert.equal(inside(square, 11, 5), false)
})

test('offset grows the ring outward on every side', () => {
  assert.deepEqual(offset(square, 1), [[-1, -1], [11, -1], [11, 11], [-1, 11]])
})

test('clipHalfPlane keeps the part where a*x + b*z <= c', () => {
  assert.equal(area(clipHalfPlane(square, 1, 0, 4)), 40)
  assert.deepEqual(clipHalfPlane(square, 1, 0, -1), [])
})

test('distanceToSegment uses the end point beyond the segment', () => {
  assert.equal(distanceToSegment(5, 3, [0, 0], [10, 0]), 3)
  assert.equal(distanceToSegment(13, 4, [0, 0], [10, 0]), 5)
})

test('simplify removes collinear and nearly duplicate points', () => {
  assert.deepEqual(simplify([[0, 0], [5, 0], [10, 0], [10, 0.05], [10, 10], [0, 10]]), square)
})

test('pushOut moves a walker out of a building and leaves other walkers alone', () => {
  const [x, z] = pushOut(square, 9.8, 5, 0.3)
  assert.ok(Math.abs(x - 10.3) < 1e-9 && z === 5)
  assert.equal(pushOut(square, 12, 5, 0.3), null)
})
