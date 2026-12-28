import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { dyesOf, figureMaterial } from '../../../src/globe/felt/figures/material.js'
import { LightField } from '../../../src/light/LightField.js'

test('the lamps shine through the wool of a figure', () => {
  const material = figureMaterial(new LightField(), { dyes: dyesOf() })
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard
  const shader = { uniforms: {}, vertexShader, fragmentShader }
  material.onBeforeCompile(shader)
  assert.match(shader.fragmentShader, /if \( isWool \) irradiance \+= lfC/)
})
