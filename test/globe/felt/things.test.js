import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { readLevels } from '../../../src/globe/felt/figures/load.js'
import { Copies, parted } from '../../../src/globe/felt/things/Copies.js'
import { shadesOf } from '../../../src/globe/felt/things/place.js'
import { BELL_REST, BOOTH_REST, GIFTS_REST, SLEDGE_REST, SQUARE_REST } from '../../../src/globe/felt/things/rest.js'

const file = (name) => new URL(`../../../public/globe/figures/${name}`, import.meta.url)
const levelsOf = (name) => {
  const { buffer, byteOffset, length } = gunzipSync(readFileSync(file(`${name}.bin.gz`)))
  return readLevels(buffer.slice(byteOffset, byteOffset + length))
}
/** The most triangles of one model on the three levels. */
const MODELS = { gifts: { rest: GIFTS_REST, most: [6000, 1500, 400] }, booth: { rest: BOOTH_REST, most: [4000, 1000, 350] }, bell: { rest: BELL_REST, most: [6500, 2300, 800] }, sledges: { rest: SLEDGE_REST, most: [2300, 900, 470] }, square: { rest: SQUARE_REST, most: [3500, 1150, 500] } }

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

/** Copies with meshes whose levels have these triangles, because Node cannot fetch the files. */
function fakeCopies(places, triangles) {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500)
  const copies = new Copies({ scene: new THREE.Scene(), camera, field: { uniforms: {} } }, '', { rest: GIFTS_REST, places, prepare: async () => {} })
  copies.ready.catch(() => {})
  const geometry = (count) => new THREE.BufferGeometry().setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(20), 4)).setIndex(new THREE.BufferAttribute(new Uint16Array(count * 3), 1))
  copies.meshes = triangles.map((count) => Object.keys(GIFTS_REST).map(() => new THREE.InstancedMesh(geometry(count), undefined, 5)))
  return { copies, camera, counts: () => copies.meshes.map((level) => level[2].count) }
}
const at = (z, more) => ({ at: [0, 0, z], ...more })

test('only the copies in the picture are drawn, each one on the level for its distance', () => {
  const { copies, camera, counts } = fakeCopies({ Fir: [at(-4), at(-15), at(-60), at(-80, { sight: 50 }), at(30)] }, [40000, 20000, 400])
  copies.update()
  assert.deepEqual(counts(), [1, 1, 1])
  assert.equal(copies.meshes[0][0].visible, false)
  camera.rotation.y = Math.PI
  copies.update()
  assert.deepEqual(counts(), [0, 0, 1])
})

test('a few copies use the draw call of a finer level when that costs few triangles', () => {
  const { copies, counts } = fakeCopies({ Fir: [at(-4), at(-15), at(-60), at(-61)] }, [3000, 1000, 400])
  copies.update()
  assert.deepEqual(counts(), [4, 0, 0])
})

test('a copy can move, change its colour and hide', () => {
  const { copies, counts } = fakeCopies({ Fir: [at(30)] }, [3000, 1000, 400])
  copies.put('Fir', 0, new THREE.Matrix4().makeTranslation(1, 0, -4))
  copies.paint('Fir', 0, [2, 0, 0, 0])
  copies.update()
  const [near] = copies.meshes.map((level) => level[2])
  assert.equal(near.count, 1)
  assert.equal(near.geometry.attributes.look.getX(0), 2)
  const matrix = new THREE.Matrix4()
  near.getMatrixAt(0, matrix)
  assert.ok(GIFTS_REST.Fir.clone().applyMatrix4(matrix).distanceTo(new THREE.Vector3(1, 0, -4)) < 1e-5)
  copies.put('Fir', 0, null)
  copies.update()
  assert.deepEqual(counts(), [0, 0, 0])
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
