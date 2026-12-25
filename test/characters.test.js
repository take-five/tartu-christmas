import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { complete, describe } from '../src/people/characters.js'
import { REACH } from '../src/people/material.js'
import { LightField } from '../src/light/LightField.js'

// Compression gives every mesh its own number range, and hides the range in the inverse bone matrices.
function level(name, bones, range) {
  const pack = new THREE.Matrix4().makeScale(range, range, range).setPosition(0, range / 2, 0)
  const geometry = new THREE.BoxGeometry(0.4, 1.6, 0.3).translate(0, 0.8, 0).applyMatrix4(pack.clone().invert())
  const count = geometry.attributes.position.count
  geometry.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(count * 4), 4))
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => Number(i % 4 === 0)), 4))
  geometry.setAttribute('_part', new THREE.Uint8BufferAttribute(Array.from({ length: count }, (_, i) => (i < 12 ? 0 : 5)), 1))
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial())
  mesh.name = name
  mesh.bind(new THREE.Skeleton(bones, bones.map((b) => b.matrixWorld.clone().invert().multiply(pack))), new THREE.Matrix4())
  return mesh
}

function file() {
  const scene = new THREE.Group()
  const bone = Object.assign(new THREE.Bone(), { name: 'hips' })
  scene.add(bone)
  scene.updateMatrixWorld(true)
  scene.add(level('LOD1', [bone], 0.9), level('LOD0', [bone], 1.7), level('LOD2', [bone], 2.3))
  return [scene, [new THREE.AnimationClip('walk_b', 1, [new THREE.VectorKeyframeTrack('hips.position', [0, 1], [0, 0, 0, 0, 0, 0])]), new THREE.AnimationClip('dance', 1, [])]]
}

const rigs = new Map()
const entry = (id, speed) => ({ id, age: 'adult', clips: { walk_b: { speed, duration: 1 }, dance: { speed: 0, duration: 1 } } })
const character = await complete(describe(entry('a', 1.3)), ...file(), new LightField(), { rigs })

test('a character can act before its file arrives', () => {
  const { acts, clips, levels } = describe(entry('a', 1.3))
  assert.deepEqual({ ...acts }, { walk: ['walk_b'] }, 'clips that nobody plays are left out')
  assert.deepEqual(clips, { walk_b: { speed: 1.3, duration: 1 } })
  assert.equal(levels, undefined)
})

test('the file adds the levels in order, and one material for all of them', () => {
  assert.equal(character.levels.length, 3)
  assert.ok(character.material.isMaterial)
  assert.deepEqual(character.clips, { walk_b: { speed: 1.3, duration: 1, row: 0, frames: 30 } })
})

test('all levels fit the one baked skeleton, in metres, and keep the parts of the person', () => {
  const m = Array.from(character.bake.data.slice(0, 12), THREE.DataUtils.fromHalfFloat)
  const pose = new THREE.Matrix4().set(...m, 0, 0, 0, 1).scale(new THREE.Vector3(REACH, REACH, REACH))
  for (const { attributes: { position, part } } of character.levels) {
    const box = new THREE.Box3().setFromBufferAttribute(position).applyMatrix4(pose)
    assert.ok(Math.abs(box.min.y) < 0.002 && Math.abs(box.max.y - 1.6) < 0.002)
    assert.deepEqual([part.getX(0), part.getX(23)], [0, 5])
  }
})

test('characters with one skeleton share their baked clips, but keep their own speeds', async () => {
  const other = await complete(describe(entry('b', 0.9)), ...file(), new LightField(), { rigs })
  assert.ok(other.bake === character.bake)
  assert.ok(other.bones === character.bones)
  assert.deepEqual([other.clips.walk_b.speed, character.clips.walk_b.speed], [0.9, 1.3])
})

test('two files of one skeleton that differ in the last digit share their baked clips', async () => {
  const [scene, animations] = file()
  scene.children[0].position.x = 5e-6
  const other = await complete(describe(entry('c', 1)), scene, animations, new LightField(), { rigs })
  assert.ok(other.bake === character.bake)
})
