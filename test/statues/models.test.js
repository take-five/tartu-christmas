import test from 'node:test'
import assert from 'node:assert/strict'
import { modelOf } from '../../src/statues/model.js'
import { nearestFigures } from '../../src/statues/nearest.js'
import { SCULPTURES } from '../../src/statues/sculptures/index.js'
import { lifted } from '../../src/tiles/lifted.js'
import { createContext, figuresLast } from '../../src/tiles/buildTile.js'

// The largest sculpture must leave room for a second one in nearest.js.
const LIMIT = { close: 38_000, near: 7000, far: 1600 }

/** Volume from the triangles. It is positive when they look outwards. */
function volume({ position: p, index }) {
  let v = 0
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => p.slice(index[i + k] * 3, index[i + k] * 3 + 3))
    v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6
  }
  return v
}

for (const name of Object.keys(SCULPTURES)) test(`${name} has one form at each level`, () => {
  const box = ({ position }) => [0, 1, 2].flatMap((k) => {
    const list = position.filter((_, i) => i % 3 === k)
    return [list.reduce((a, b) => Math.min(a, b)), list.reduce((a, b) => Math.max(a, b))]
  })
  const detailed = modelOf(name, 'close')
  const close = box(detailed)
  // From afar a foot or a branch may be missing.
  const tolerance = { close: 0, near: 0.15, far: 0.45 }
  for (const [level, limit] of Object.entries(LIMIT)) {
    const model = level === 'close' ? detailed : modelOf(name, level)
    assert.ok(model.index.length / 3 <= limit, `${level} has ${model.index.length / 3} triangles`)
    assert.ok([...model.position, ...model.normal].every(Number.isFinite))
    assert.ok([...model.shade, ...model.snow].every((v) => v > -0.2 && v <= 1.001))
    assert.ok(model.index.every((i) => i < model.position.length / 3))
    // Limbs that are thinner than a cell of the grid must not disappear.
    const share = volume(model) / volume(detailed)
    assert.ok(share > 0.8 && share < 1.25, `${level} has ${share.toFixed(2)} of the volume, and the faces look outwards`)
    box(model).forEach((v, i) => assert.ok(Math.abs(v - close[i]) <= tolerance[level], `${level} differs by ${Math.abs(v - close[i]).toFixed(2)} m`))
  }
})

const at = (name, x) => ({ name, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1] })

test('only the nearest figures get details, and they stay within the triangles of one picture', () => {
  const [a, b, c, d, far] = [at('a', 3), at('b', -5), at('c', 9), at('d', 12), at('far', 34)]
  const eye = { x: 0, z: 0 }
  assert.deepEqual(nearestFigures([d, far, c, b, a], eye, () => 100), [a, b, c])
  assert.deepEqual(nearestFigures([a, b, c], eye, () => 30_000), [a], 'the second one does not fit')
  assert.deepEqual(nearestFigures([far], eye, () => 100), [])
  assert.deepEqual(nearestFigures([far], eye, () => 100, new Set([far])), [far], 'a figure with details keeps them a little longer')
})

test('a figure moves up with the thing that it stands on', () => {
  const ctx = createContext()
  ctx.figures.push(at('before', 0))
  lifted(ctx, 2.5, () => ctx.figures.push(at('after', 0)))
  assert.deepEqual(ctx.figures.map((f) => f.matrix[13]), [0, 2.5])
})

test('the triangles of the figures go to the end of the mesh of a tile', () => {
  const ctx = createContext()
  ctx.metal.index.push(0, 1, 2, 10, 11, 12, 3, 4, 5, 20, 21, 22, 6, 7, 8)
  ctx.figures.push({ spans: { metal: [3, 3] } }, { spans: { metal: [9, 3] } }, { spans: {} })
  figuresLast(ctx)
  assert.deepEqual(ctx.metal.index, [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 20, 21, 22])
  assert.deepEqual(ctx.figures.map((f) => f.spans), [{ metal: [9, 3] }, { metal: [12, 3] }, {}])
})
