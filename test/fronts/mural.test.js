import test from 'node:test'
import assert from 'node:assert/strict'
import { mural } from '../../src/city/fronts/mural.js'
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
    assert.ok(x > 4.99 && x < 19.01 && y > 1.99 && y < 10.01 && z > 0.01 && z < 0.06, `${x}, ${y}, ${z}`)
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
