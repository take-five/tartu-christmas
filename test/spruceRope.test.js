import test from 'node:test'
import assert from 'node:assert/strict'
import { spruceRope } from '../src/geo/spruce.js'
import { rng } from '../src/random.js'
import { createContext } from '../src/tiles/buildTile.js'

const POINTS = [[0, 2, 0], [2, 2, 0]]
const rope = (plain) => {
  const ctx = createContext({ plain })
  spruceRope(ctx, POINTS, rng(1), { r: 0.1 })
  return ctx.fabric
}

test('a garland has thin needles and no broad shards', () => {
  const { position: p, index } = rope(false)
  // The rope itself comes first, with five sides.
  for (let i = 30; i < index.length; i += 3) {
    const [a, b] = index.slice(i, i + 2).map((k) => p.slice(k * 3, k * 3 + 3))
    assert.ok(Math.hypot(...a.map((v, k) => v - b[k])) < 0.015)
  }
})

test('the needles stay close to the rope, and the work for the graphics chip is limited', () => {
  const { position: p, index } = rope(false)
  for (let i = 0; i < p.length; i += 3) assert.ok(Math.hypot(p[i + 1] - 2, p[i + 2]) < 0.3)
  assert.ok(index.length / 3 / 2 < 1700)
  assert.ok(rope(true).index.length < index.length / 4)
})
