import test from 'node:test'
import assert from 'node:assert/strict'
import * as embankment from '../src/landmarks/parts/embankment.js'
import { buildLandmark } from './support/landmark.js'

const built = (build) => buildLandmark({ build }, {})
const PIECES = {
  quay: (ctx, far) => embankment.quay(ctx, [[0, 0], [30, 0], [50, 10]], { ground: () => 0, water: -3, far }),
  waterSteps: (ctx, far) => embankment.waterSteps(ctx, [0, 0], [5, 0], { top: 0, water: -3, far }),
  riverBoat: (ctx, far) => embankment.riverBoat(ctx, [0, 0], 0.4, { water: -3, far }),
  pontoon: (ctx, far) => embankment.pontoon(ctx, [0, 0], [14, 0], { water: -3, far }),
  cafeBoat: (ctx, far) => embankment.cafeBoat(ctx, [0, 0], 0.4, { water: -3, far }),
}

for (const [name, piece] of Object.entries(PIECES)) {
  test(`${name} is cheap and has the same lights near and far`, () => {
    const [near, far] = [built((ctx) => piece(ctx, false)), built((ctx) => piece(ctx, true))]
    assert.ok(near.numbers.every(Number.isFinite) && far.numbers.every(Number.isFinite))
    assert.ok(near.triangles < 10000 && far.triangles < near.triangles, `${near.triangles} ${far.triangles}`)
    assert.deepEqual(far.ctx.field.lights, near.ctx.field.lights)
    assert.deepEqual(far.ctx.bulbs, near.ctx.bulbs)
    assert.deepEqual(far.ctx.colliders, near.ctx.colliders)
    assert.deepEqual(far.ctx.window.win, near.ctx.window.win)
  })
}

test('the quay faces the water on the side that is asked for', () => {
  const facing = (side) => built((ctx) => embankment.quay(ctx, [[0, 0], [30, 0]], { ground: () => 0, water: -3, side })).ctx.plaster.normal[2]
  assert.equal(facing('left'), -1)
  assert.equal(facing('right'), 1)
})

test('a gap has no railing and no colliders', () => {
  assert.deepEqual(embankment.runs(20, [[5, 8]]), [[0, 5], [8, 20]])
  assert.deepEqual(embankment.runs(20, [[-5, 30]]), [])
  const { ctx } = built((c) => embankment.quay(c, [[0, 0], [20, 0]], { ground: () => 0, water: -3, gaps: [[5, 8]] }))
  assert.equal(ctx.colliders.filter(({ x }) => x > 5.4 && x < 7.6).length, 0)
  assert.ok(ctx.colliders.length > 0)
})

test('the thin bars of the railing are visible from both sides', () => {
  const { ctx } = built((c) => embankment.quay(c, [[0, 0], [30, 0]], { ground: () => 0, water: -3 }))
  const { normal } = ctx.metal
  const count = (sign) => normal.filter((v, i) => i % 3 === 2 && v === sign).length
  assert.ok(count(1) > 800 && count(-1) > 800, `${count(1)} ${count(-1)}`)
})
