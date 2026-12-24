import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshBuilder } from '../src/geo/MeshBuilder.js'
import { createTerrain } from '../src/geo/terrain.js'
import { paving } from '../src/landmarks/parts/paving.js'

/** Flat ground of 5 m on 40 by 40 m. */
function flat() {
  const bytes = new ArrayBuffer(20 + 21 * 21 * 2)
  new Int32Array(bytes, 0, 5).set([0, 0, 2, 21, 21])
  new Int16Array(bytes, 20).fill(500)
  return bytes
}
const map = { water: [{ kind: 'river', level: -8, ring: [[100, 100], [101, 100], [101, 101]] }], decks: [], stairs: [] }
const ring = [[9, 9], [21, 9], [21, 21], [9, 21]]

test('a grade lowers the ground inside its outline and does not raise or change anything else', () => {
  const before = createTerrain(flat(), map)
  const lower = createTerrain(flat(), { ...map, grades: [{ ring, height: () => 3 }] })
  const higher = createTerrain(flat(), { ...map, grades: [{ ring, height: () => 9 }] })
  assert.equal(lower.ground(15, 15), 3)
  assert.equal(lower.ground(30, 15), 5)
  for (const [x, z] of [[15, 15], [30, 15], [9, 9]]) assert.equal(higher.ground(x, z), before.ground(x, z))
})

test('steep paving lies 4 cm above both triangles of each square of the ground mesh', () => {
  const { ground } = createTerrain(flat(), { ...map, grades: [{ ring, height: () => 3 }] })
  const plaster = new MeshBuilder()
  paving({ plaster }, [[5, 5], [25, 6], [24, 25], [6, 24]], ground, undefined, { steep: true })
  const { position } = plaster
  assert.ok(position.length > 300)
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = position.slice(i, i + 3)
    const [a, b] = [Math.floor(x / 2) * 2, Math.floor(z / 2) * 2]
    const [u, v] = [(x - a) / 2, (z - b) / 2]
    const [p, q, r, s] = [[a, b], [a + 2, b], [a, b + 2], [a + 2, b + 2]].map((c) => ground(...c))
    const mesh = u + v <= 1 ? p + (q - p) * u + (r - p) * v : s + (r - s) * (1 - u) + (q - s) * (1 - v)
    assert.ok(Math.abs(y - mesh - 0.04) < 1e-3, `${y - mesh} m at ${x}, ${z}`)
  }
})
