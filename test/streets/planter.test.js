import test from 'node:test'
import assert from 'node:assert/strict'
import { wallFrame } from '../../src/geo/MeshBuilder.js'
import { FURNITURE } from '../../src/city/streets/furniture.js'
import { createContext } from '../../src/tiles/buildTile.js'

const built = (near) => {
  const ctx = createContext()
  FURNITURE.treeBox.build(ctx, { y: 0, frame: wallFrame([0, 0], [1, 0], [0, 1], 0), near }, {})
  return ctx
}

test('the seats around a tree stay above their obstacle, near and far', () => {
  const [near, far] = [built(true), built(false)]
  assert.deepEqual(near.colliders, far.colliders)
  const [{ ring }] = near.colliders
  const [xs, zs] = [0, 1].map((k) => ring.map((p) => p[k]))
  for (const { position } of [near.metal, near.snow]) for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = position.slice(i, i + 3)
    assert.ok(x > Math.min(...xs) - 0.01 && x < Math.max(...xs) + 0.01 && z > Math.min(...zs) - 0.01 && z < Math.max(...zs) + 0.01, `${x}, ${z}`)
    assert.ok(y > -0.01 && y < 0.55)
  }
})

test('there is room for the trunk between the seats', () => {
  const { metal } = built(true)
  for (let i = 0; i < metal.position.length; i += 3) assert.ok(Math.hypot(metal.position[i], metal.position[i + 2]) > 0.45)
})
