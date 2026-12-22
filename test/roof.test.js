import test from 'node:test'
import assert from 'node:assert/strict'
import { area } from '../src/geo/polygon.js'
import { roofFaces, roofHeight } from '../src/geo/roof.js'

const ring = [[0, 0], [20, 0], [20, 10], [0, 10]]
const footprint = (faces) => faces.reduce((sum, f) => sum + Math.abs(area(f.points.map(([x, , z]) => [x, z]))), 0)

test('a hipped roof covers the footprint and peaks on the ridge', () => {
  const faces = roofFaces(ring, [0, 1, 2, 3], 1, 99)
  assert.ok(Math.abs(footprint(faces) - 200) < 1e-6)
  assert.equal(Math.max(...faces.flatMap((f) => f.points.map((p) => p[1]))), 5)
})

test('the height cap makes a flat top', () => {
  const faces = roofFaces(ring, [0, 1, 2, 3], 1, 3)
  assert.ok(Math.abs(footprint(faces) - 200) < 1e-6)
  assert.equal(Math.max(...faces.flatMap((f) => f.points.map((p) => p[1]))), 3)
})

test('the roof does not slope down to a shared wall', () => {
  assert.equal(roofHeight(ring, [0, 2], 1, 99, 0, 5), 5)
  assert.equal(roofHeight(ring, [0, 1, 2, 3], 1, 99, 0, 5), 0)
})

test('an L-shaped footprint is covered without spilling into the courtyard', () => {
  const l = [[0, 0], [20, 0], [20, 8], [8, 8], [8, 20], [0, 20]]
  const covered = footprint(roofFaces(l, [0, 1, 2, 3, 4, 5], 1, 99))
  assert.ok(Math.abs(covered - area(l)) < 1e-6)
})
