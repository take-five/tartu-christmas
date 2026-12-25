import test from 'node:test'
import assert from 'node:assert/strict'
import { mural, painting } from '../../src/city/fronts/mural.js'
import { wallFrame } from '../../src/geo/MeshBuilder.js'
import { createContext } from '../../src/tiles/buildTile.js'

// A wall along the x axis that is seen from +z. Its left end for a viewer is at x = 0.
const wall = { ...wallFrame([20, 0], [-1, 0], [0, 1]), length: 20 }
const PLACE = { s: 8, y: 2, w: 14, h: 8 }
function draw(holes = [], near = true) {
  const ctx = createContext()
  mural(ctx, wall, PLACE, holes, near)
  const { position, index } = ctx.builders.plaster
  const corner = (i) => position.slice(index[i] * 3, index[i] * 3 + 3)
  return Array.from({ length: index.length / 3 }, (_, k) => [0, 1, 2].map((n) => corner(k * 3 + n)))
}
const middle = (triangle) => [0, 1, 2].map((k) => triangle.reduce((sum, p) => sum + p[k], 0) / 3)

test('the painting stays inside its place, just in front of the wall', () => {
  for (const near of [true, false]) for (const [x, y, z] of draw([], near).flat()) {
    assert.ok(x > 4.99 && x < 19.01 && y > 1.99 && y < 10.01 && z > 0.01 && z < 0.1, `${x}, ${y}, ${z}`)
  }
})

test('the painting leaves a window open and still surrounds it', () => {
  const triangles = draw([{ s0: 11, s1: 12.4, y0: 2.4, y1: 4.6 }])
  // The window goes from 7.6 to 9 m along x.
  const inside = ([x, y]) => x > 7.61 && x < 8.99 && y > 2.41 && y < 4.59
  assert.deepEqual(triangles.map(middle).filter(inside), [])
  assert.ok(triangles.flat().some(([x, y]) => Math.abs(x - 7.6) < 1e-6 && y > 2.5 && y < 4.7))
})

test('from afar the painting costs less, and the building in it stays', () => {
  const [near, far] = [draw().length, draw([], false).length]
  assert.ok(near < 700 && far < near / 2.5, `${near} near and ${far} far`)
  assert.ok(far > 80)
})

/** The size of the common part of two triangles in the plane of the wall, as the width of the smallest gap that would part them. */
function overlap(a, b) {
  let least = Infinity
  for (const t of [a, b]) for (let i = 0; i < 3; i++) {
    const [p, q] = [t[i], t[(i + 1) % 3]]
    const [nx, ny] = [q[1] - p[1], p[0] - q[0]]
    const size = Math.hypot(nx, ny)
    if (size < 1e-9) return 0
    const [ka, kb] = [a, b].map((c) => c.map(([x, y]) => (x * nx + y * ny) / size))
    least = Math.min(least, Math.max(...ka) - Math.min(...kb), Math.max(...kb) - Math.min(...ka))
  }
  return least
}

test('shapes that overlap never lie in the same plane, because their pixels would flicker', () => {
  for (const near of [true, false]) {
    const triangles = draw([], near)
    const bad = triangles.flatMap((a, i) => triangles.slice(i + 1).filter((b) => Math.abs(a[0][2] - b[0][2]) < 0.006 && overlap(a, b) > 0.002))
    assert.equal(bad.length, 0, `${bad.length} pairs`)
  }
})

const L_SHAPE = { colour: '#0a5a72', points: [[1, 1], [9, 1], [9, 3], [3, 3], [3, 8], [1, 8]] }
const SQUARE = { colour: '#ff0000', points: [[4, 2], [6, 2], [6, 5], [4, 5]] }
function paint(shapes, holes = []) {
  const ctx = createContext()
  painting(ctx, wall, shapes, holes, (x) => 20 - x)
  const { position, index } = ctx.builders.plaster
  const corner = (i) => position.slice(index[i] * 3, index[i] * 3 + 3)
  return Array.from({ length: index.length / 3 }, (_, k) => [0, 1, 2].map((n) => corner(k * 3 + n)))
}
const area = ([a, b, c]) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2

test('a described shape has its own outline, also with a corner that goes inwards', () => {
  const triangles = paint([L_SHAPE])
  assert.ok(Math.abs(triangles.reduce((sum, t) => sum + area(t), 0) - 26) < 1e-6)
  assert.deepEqual(triangles.map(middle).filter(([x, y]) => x > 3 && y > 3), [])
})

test('a later shape lies in front of an earlier one, and a window stays free', () => {
  const triangles = paint([L_SHAPE, SQUARE], [{ s0: 18, s1: 18.5, y0: 4, y1: 5 }])
  const depth = (list) => [...new Set(list.map(([[, , z]]) => Number(z.toFixed(3))))]
  assert.deepEqual(depth(triangles), [0.012, 0.024])
  // The window goes from 1.5 to 2 m along x.
  assert.deepEqual(triangles.map(middle).filter(([x, y]) => x > 1.51 && x < 1.99 && y > 4.01 && y < 4.99), [])
  assert.ok(Math.abs(triangles.reduce((sum, t) => sum + area(t), 0) - 26 - 6 + 0.5) < 1e-6)
})
