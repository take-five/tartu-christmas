import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { createCharacter } from '../src/people/characters.js'
import { LightField } from '../src/light/LightField.js'

// Compression gives every mesh its own number range, and hides the range in the inverse bone matrices.
function part(name, material, bones, range) {
  const pack = new THREE.Matrix4().makeScale(range, range, range).setPosition(0, range / 2, 0)
  const geometry = new THREE.BoxGeometry(0.4, 1.6, 0.3).translate(0, 0.8, 0).applyMatrix4(pack.clone().invert())
  const count = geometry.attributes.position.count
  geometry.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(count * 4), 4))
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => Number(i % 4 === 0)), 4))
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial({ name: material }))
  mesh.name = name
  mesh.bind(new THREE.Skeleton(bones, bones.map((b) => b.matrixWorld.clone().invert().multiply(pack))), new THREE.Matrix4())
  return mesh
}

function file() {
  const scene = new THREE.Group()
  const bone = Object.assign(new THREE.Bone(), { name: 'hips' })
  scene.add(bone)
  scene.updateMatrixWorld(true)
  scene.add(part('LOD0_body', 'body', [bone], 1.7), part('LOD0_coat', 'coat', [bone], 1.1), part('LOD1_coat', 'coat', [bone], 0.9), part('LOD2_coat', 'coat', [bone], 2.3))
  return [scene, [new THREE.AnimationClip('walk_b', 1, [new THREE.VectorKeyframeTrack('hips.position', [0, 1], [0, 0, 0, 0, 0, 0])]), new THREE.AnimationClip('sit', 1, [])]]
}

const rigs = new Map()
const character = await createCharacter({ id: 'a', age: 'adult', clips: { walk_b: { speed: 1.3 } } }, ...file(), new LightField(), { rigs })

test('meshes are grouped by level and by material', () => {
  assert.deepEqual(character.levels.map((parts) => parts.map((p) => p.name)), [['body', 'coat'], ['coat'], ['coat']])
  const [[body, coat], [coat1]] = character.levels
  assert.ok(coat.material === coat1.material)
  assert.ok(body.material !== coat.material)
})

test('all parts fit the one baked skeleton, in metres', () => {
  const m = Array.from(character.bake.data.slice(0, 12), THREE.DataUtils.fromHalfFloat)
  const pose = new THREE.Matrix4().set(...m, 0, 0, 0, 1)
  for (const { geometry } of character.levels.flat()) {
    const box = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position).applyMatrix4(pose)
    assert.ok(Math.abs(box.min.y) < 0.002 && Math.abs(box.max.y - 1.6) < 0.002)
  }
  assert.ok(Math.abs(pose.getMaxScaleOnAxis() - 1) < 0.002)
})

test('clips take their speed from the manifest', () => {
  assert.equal(character.clips.walk_b.speed, 1.3)
  assert.deepEqual(character.acts, { walk: ['walk_b'] }, 'clips that nobody plays are left out')
})

test('characters with one skeleton share their baked clips, but keep their own speeds', async () => {
  const other = await createCharacter({ id: 'b', age: 'adult', clips: { walk_b: { speed: 0.9 } } }, ...file(), new LightField(), { rigs })
  assert.ok(other.bake === character.bake)
  assert.ok(other.bones === character.bones)
  assert.deepEqual([other.clips.walk_b.speed, character.clips.walk_b.speed], [0.9, 1.3])
})
