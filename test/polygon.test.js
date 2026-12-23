import test from 'node:test'
import assert from 'node:assert/strict'
import { area, clipHalfPlane, distanceToSegment, inside, insideOf, offset, pushOut, simplify } from '../src/geo/polygon.js'
import { rng } from '../src/random.js'
import { loadCity } from './centre.js'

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

test('the prepared test of a ring gives the same answer as the plain one, also at the height of a corner', () => {
  const { water } = loadCity()
  const random = rng(5)
  for (const { ring } of water) {
    const test = insideOf(ring)
    const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]))
    const [x0, x1, z0, z1] = [Math.min(...xs) - 5, Math.max(...xs) + 5, Math.min(...zs) - 5, Math.max(...zs) + 5]
    const points = Array.from({ length: 2000 }, () => [x0 + random() * (x1 - x0), z0 + random() * (z1 - z0)])
    for (const [x, z] of ring) points.push([x, z], [x - 0.5, z], [x + 0.5, z])
    for (const [x, z] of points) assert.equal(test(x, z), inside(ring, x, z), `${x}, ${z}`)
  }
})
