import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { colourFormat } from '../src/render/colourFormat.js'

const browser = ({ extension = {}, samples = [4, 2, 1] } = {}) => ({ getExtension: () => extension, getInternalformatParameter: () => samples })

test('the small format is used only where the browser can draw smooth edges in it', () => {
  assert.equal(colourFormat(browser(), 4).type, THREE.UnsignedInt101111Type)
  for (const gl of [browser({ extension: null }), browser({ samples: [2, 1] }), browser({ samples: null })]) {
    assert.deepEqual(colourFormat(gl, 4), { type: THREE.HalfFloatType, format: THREE.RGBAFormat })
  }
})
