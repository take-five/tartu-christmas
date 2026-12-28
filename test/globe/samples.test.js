import test from 'node:test'
import assert from 'node:assert/strict'
import { roomSamples } from '../../src/globe/samples.js'

const field = { uniforms: {}, pars: '', apply: () => {} }

test('one hidden sample has the light of the room at its corners and the other finds it for each piece', () => {
  const samples = roomSamples(field)
  assert.deepEqual(samples.map((mesh) => [Boolean(mesh.isInstancedMesh), 'light' in mesh.geometry.attributes, 'lightStart' in mesh.geometry.attributes]), [[false, true, false], [true, false, true]])
  for (const { visible, receiveShadow, castShadow } of samples) assert.deepEqual({ visible, receiveShadow, castShadow }, { visible: false, receiveShadow: true, castShadow: false })
  assert.equal(samples[0].material, samples[1].material)
})
