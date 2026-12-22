import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { area, isConvex, offset, simplify } from '../src/geo/polygon.js'
import { COARSE_GRID, FINE_GRID, roofFaces, roofHeight } from '../src/geo/roof.js'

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

// A ridge point is at most half a cell diagonal away from a grid corner.
const TOLERANCE = COARSE_GRID * Math.SQRT1_2 * 0.72

test('the coarse roof keeps the ridge height of real concave footprints', () => {
  const { buildings } = JSON.parse(readFileSync(new URL('../src/data/plats.json', import.meta.url)))
  const rings = buildings.map((b) => simplify(b.ring)).filter((r) => r.length > 3 && !isConvex(r))
  assert.ok(rings.length > 20)
  for (const r of rings) {
    const eaves = offset(r, 0.5)
    const free = eaves.map((_, i) => i)
    const ridge = (grid) => Math.max(...roofFaces(eaves, free, 0.72, 5.4, grid).flatMap((f) => f.points.map((p) => p[1])))
    assert.ok(Math.abs(ridge(COARSE_GRID) - ridge(FINE_GRID)) <= TOLERANCE, `${ridge(COARSE_GRID)} and ${ridge(FINE_GRID)}`)
  }
})

test('the coarse roof has fewer faces and covers the same footprint', () => {
  const l = [[0, 0], [20, 0], [20, 8], [8, 8], [8, 20], [0, 20]]
  const [fine, coarse] = [FINE_GRID, COARSE_GRID].map((grid) => roofFaces(l, [0, 1, 2, 3, 4, 5], 1, 99, grid))
  assert.ok(Math.abs(footprint(coarse) - area(l)) < 1e-6)
  assert.ok(coarse.length < fine.length / 5)
})
