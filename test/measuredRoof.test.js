import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshBuilder, wallFrame } from '../src/geo/MeshBuilder.js'
import { courtWalls, measuredRoof, wallTop } from '../src/geo/measuredRoof.js'

const wall = (a, r, n, length) => ({ ...wallFrame(a, r, n), length })
const flat = (x0, x1, z0, z1, y) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]
const roofOf = (...faces) => measuredRoof({ points: faces.flat(), faces: faces.map((f, i) => f.map((_, k) => faces.slice(0, i).flat().length + k)) })

test('a gable wall follows both slopes', () => {
  // The ridge runs along x at z = 4.
  const roof = roofOf([[0, 3, 0], [10, 3, 0], [10, 7, 4], [0, 7, 4]], [[0, 7, 4], [10, 7, 4], [10, 3, 8], [0, 3, 8]])
  assert.deepEqual(wallTop(roof, wall([10, 0], [0, 1], [1, 0], 8)), [{ s0: 0, s1: 4, y0: 3, y1: 7 }, { s0: 4, s1: 8, y0: 7, y1: 3 }])
  assert.equal(roof.steps.length, 0)
})

test('a step between two levels faces the lower one', () => {
  const { steps } = roofOf(flat(0, 5, 0, 8, 9), flat(5, 10, 0, 8, 4))
  assert.equal(steps.length, 1)
  assert.deepEqual(steps[0].normal.map((v) => v + 0), [1, 0, 0])
  assert.deepEqual([...new Set(steps[0].points.map((p) => p[1]))].toSorted(), [4, 9])
})

test('only the edges of a courtyard get walls of their own', () => {
  const roof = roofOf(flat(0, 9, 0, 3, 5), flat(0, 9, 6, 9, 5), flat(0, 3, 3, 6, 5), flat(6, 9, 3, 6, 5))
  const walls = [wall([0, 0], [1, 0], [0, -1], 9), wall([9, 0], [0, 1], [1, 0], 9), wall([9, 9], [-1, 0], [0, 1], 9), wall([0, 9], [0, -1], [-1, 0], 9)]
  const court = courtWalls(roof, walls)
  const total = court.reduce((sum, { points: [a, b] }) => sum + Math.hypot(a[0] - b[0], a[2] - b[2]), 0)
  assert.ok(Math.abs(total - 12) < 1e-6)
  for (const { points } of court) for (const [x, , z] of points) assert.ok(x >= 3 && x <= 6 && z >= 3 && z <= 6)
})

test('a face with two corners at one place still faces its normal', () => {
  const m = new MeshBuilder()
  // The low end of a gable: the second and the third corner are equal.
  m.poly([[0, 0, 0], [5, 0, 0], [5, 1e-9, 0], [0, 4, 0]], [0, 0, -1], [1, 1, 1])
  const p = [...m.index].slice(3).map((i) => m.position.slice(i * 3, i * 3 + 3))
  const z = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0])
  assert.ok(z < 0)
})
