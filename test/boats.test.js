import test from 'node:test'
import assert from 'node:assert/strict'
import { riverBoat } from '../src/river/boats.js'
import { buildLandmark } from './support/landmark.js'

const built = (build) => buildLandmark({ build }, {})
const PIECES = {
  riverBoat: (ctx, far) => riverBoat(ctx, [0, 0], 0.4, { water: -3, far }),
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
