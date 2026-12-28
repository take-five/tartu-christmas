import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { readLevels } from '../../../src/globe/felt/figures/load.js'
import { Copies, parted } from '../../../src/globe/felt/things/Copies.js'
import { shadesOf } from '../../../src/globe/felt/things/place.js'
import { BOOTH_REST, GIFTS_REST } from '../../../src/globe/felt/things/rest.js'

const file = (name) => new URL(`../../../public/globe/figures/${name}`, import.meta.url)
const levelsOf = (name) => {
  const { buffer, byteOffset, length } = gunzipSync(readFileSync(file(`${name}.bin.gz`)))
  return readLevels(buffer.slice(byteOffset, byteOffset + length))
}
/** The most triangles of one model on the three levels. */
const MODELS = { gifts: { rest: GIFTS_REST, most: [6000, 1500, 400] }, booth: { rest: BOOTH_REST, most: [4000, 1000, 350] } }

test('each model of a file has its own triangles, and the far ones are cheap', () => {
  for (const [name, { rest, most }] of Object.entries(MODELS)) {
    assert.ok(statSync(file(`${name}.bin.gz`)).size + statSync(file(`${name}.webp`)).size < 1e6, name)
    levelsOf(name).forEach((level, i) => {
      const parts = parted(level, Object.keys(rest).length)
      assert.equal(parts.reduce((sum, { index }) => sum + index.count, 0), level.index.count)
      for (const { index } of parts) assert.ok(index.count > 0 && index.count / 3 <= most[i], `${name}, level ${i}: ${index.count / 3}`)
    })
  }
})

test('only the copies in the picture are drawn, each one on the level for its distance', () => {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500)
  const at = (z, more) => ({ at: [0, 0, z], ...more })
  const places = { Fir: [at(-4), at(-15), at(-60), at(-80, { sight: 50 }), at(30)] }
  const copies = new Copies({ scene: new THREE.Scene(), camera, field: { uniforms: {} } }, '', { rest: GIFTS_REST, places, prepare: async () => {} })
  copies.ready.catch(() => {})
  const mesh = () => Object.assign(new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(20), 4)), undefined, 5))
  copies.meshes = [0, 1, 2].map(() => Object.keys(GIFTS_REST).map(mesh))
  copies.update()
  assert.deepEqual(copies.meshes.map((level) => level.map(({ count }) => count)), [[0, 0, 1], [0, 0, 1], [0, 0, 1]])
  assert.equal(copies.meshes[0][0].visible, false)
  camera.rotation.y = Math.PI
  copies.update()
  assert.deepEqual(copies.meshes.map((level) => level[2].count), [0, 0, 1])
})

test('the shade of a thing lies on the slope below it, and small goods have none', () => {
  const ground = (x, z) => 2 + 0.1 * x - 0.05 * z
  const shades = shadesOf({ Booth: [{ at: [4, 2.6, -2], turn: 0.7, size: 2 }], Toys: [{ at: [0, 3, 0] }] }, ground)
  assert.equal(shades.length, 1)
  for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(shades[0])
    assert.ok(Math.abs(p.y - ground(p.x, p.z) - 0.03) < 1e-9)
  }
})
