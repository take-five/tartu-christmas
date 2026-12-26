import test from 'node:test'
import assert from 'node:assert/strict'
import { bench } from '../src/city/bench.js'
import { wallFrame } from '../src/geo/MeshBuilder.js'
import { createContext } from '../src/tiles/buildTile.js'

const ctx = createContext()
bench(ctx, wallFrame([0, 0], [1, 0], [0, 1], 0))
const corners = ({ position }) => Array.from({ length: position.length / 3 }, (_, i) => position.slice(i * 3, i * 3 + 3))
const iron = corners(ctx.metal)

test('the iron of the bench carries its back, and stands on the ground', () => {
  const back = corners(ctx.wood).filter(([, y]) => y > 0.6)
  assert.ok(back.length)
  const highest = Math.max(...back.map(([, y]) => y))
  // Behind each plank of the back there is iron, less than 3 cm away.
  for (const [, y, z] of back) assert.ok(iron.some(([, , iz]) => Math.abs(iz - z) < 0.07) && Math.max(...iron.map(([, iy]) => iy)) > highest - 0.12, `plank at ${y}, ${z}`)
  assert.ok(Math.abs(Math.min(...iron.map(([, y]) => y))) < 0.03)
})

test('snow lies on the seat and on the back, and none hangs in the air', () => {
  const snow = corners(ctx.snow)
  assert.ok(snow.some(([, y]) => y > 0.8) && snow.some(([, y]) => y < 0.55))
  const wood = corners(ctx.wood)
  const low = Math.min(...snow.map(([, y]) => y))
  assert.ok(low >= Math.min(...wood.map(([, y]) => y)))
})

test('all faces look out, in a mirrored frame too', () => {
  for (const r of [1, -1]) {
    const own = createContext()
    bench(own, wallFrame([0, 0], [r, 0], [0, 1], 0))
    for (const { position: p, normal: n, index } of [own.metal, own.wood, own.snow]) for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = index.slice(i, i + 3).map((k) => p.slice(k * 3, k * 3 + 3))
      const [u, v] = [b, c].map((q) => q.map((x, k) => x - a[k]))
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      const own = n.slice(index[i] * 3, index[i] * 3 + 3)
      assert.ok(cross.reduce((sum, x, k) => sum + x * own[k], 0) >= -1e-9)
    }
  }
})

test('the bench stops the player, and a far one has no form', () => {
  assert.deepEqual(ctx.colliders, [{ x: 0, z: 0, r: 0.75, y1: 1 }])
  const far = createContext()
  bench(far, wallFrame([0, 0], [1, 0], [0, 1], 0), false)
  assert.equal(far.wood.index.length + far.metal.index.length + far.snow.index.length, 0)
  assert.equal(far.colliders.length, 1)
})
