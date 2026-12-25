import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Glow } from '../src/render/Glow.js'

/** The share of a light of this brightness that glows, as the shader computes it. */
const glowing = (glow, light) => {
  const { luminosityThreshold: from, smoothWidth: width } = glow.materialHighPassFilter.uniforms
  return THREE.MathUtils.smoothstep(light, from.value, from.value + width.value)
}

test('in a hall the wide lamps of the ceiling hardly glow, and small bulbs still do', () => {
  const glow = new Glow(new THREE.Vector2(64, 64), 0.42, 0.62, 1)
  const [lamp, bulb] = [1.5, 5]
  assert.deepEqual([glowing(glow, lamp), glowing(glow, bulb)], [1, 1])
  glow.move(true, 1 / 60)
  assert.ok(glowing(glow, lamp) > 0.5, 'the change takes some time')
  for (let k = 0; k < 180; k++) glow.move(true, 1 / 60)
  assert.ok(glowing(glow, lamp) < 0.1)
  assert.ok(glowing(glow, bulb) > 0.95)
  for (let k = 0; k < 400; k++) glow.move(false, 1 / 60)
  assert.ok(glowing(glow, 1.1) > 0.95)
})
