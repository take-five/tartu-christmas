import test from 'node:test'
import assert from 'node:assert/strict'
import { storageBytes } from '../tools/gpuMemory.mjs'

test('storage without mipmaps is texels times bytes times samples', () => {
  assert.equal(storageBytes(8, 1440, 810, { samples: 4 }), 1440 * 810 * 8 * 4)
})

test('every mipmap level is counted down to one texel', () => {
  assert.equal(storageBytes(4, 4, 2, { levels: 3 }), (8 + 2 + 1) * 4)
})

test('all layers are counted', () => {
  assert.equal(storageBytes(8, 2, 2, { levels: 2, layers: 6 }), (4 + 1) * 6 * 8)
})
