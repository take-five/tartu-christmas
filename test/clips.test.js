import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { bakeClips } from '../src/people/clips.js'

const DURATION = 1.2

/** Three bones in a scaled rig, like the ones that Blender exports. */
function rig() {
  const root = new THREE.Group()
  root.scale.setScalar(0.01)
  root.rotation.x = -Math.PI / 2
  const bones = ['hips', 'knee', 'foot'].map((name) => Object.assign(new THREE.Bone(), { name }))
  root.add(bones[0])
  bones[0].add(bones[1])
  bones[1].add(bones[2])
  bones[0].position.set(0, 0, 95)
  bones[1].position.set(0, 0, -45)
  bones[2].position.set(0, 0, -45)
  root.updateMatrixWorld(true)
  return { root, bones, inverses: bones.map((b) => b.matrixWorld.clone().invert()) }
}

const turn = (x) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, x / 3, 0)).toArray()
const swing = new THREE.AnimationClip('walk', DURATION, [
  new THREE.QuaternionKeyframeTrack('hips.quaternion', [0, 0.6, DURATION], [turn(-0.5), turn(0.5), turn(-0.5)].flat()),
  new THREE.QuaternionKeyframeTrack('knee.quaternion', [0, 0.3, DURATION], [turn(0), turn(0.9), turn(0)].flat()),
])
// Misses its start by about one degree, as recorded walks do.
const uneven = new THREE.AnimationClip('step', DURATION, [
  new THREE.QuaternionKeyframeTrack('hips.quaternion', [0, 0.6, DURATION], [turn(-0.5), turn(0.5), turn(-0.48)].flat()),
])
const drift = new THREE.AnimationClip('idle', 3, [
  new THREE.QuaternionKeyframeTrack('hips.quaternion', [0, 3], [turn(0), turn(0.8)].flat()),
])

/** Reads a baked row the way the shader does. */
function read({ data, width }, row, bone) {
  const at = (row * width + bone * 3) * 4
  const v = Array.from(data.slice(at, at + 12), THREE.DataUtils.fromHalfFloat)
  return new THREE.Matrix4().set(...v, 0, 0, 0, 1)
}

const gap = (a, b) => Math.max(...a.elements.map((v, i) => Math.abs(v - b.elements[i])))

test('baked matrices equal the pose of the skeleton', async () => {
  const a = rig()
  const bake = await bakeClips(a.root, a.bones, a.inverses, [drift, swing], { rates: { walk: 30, others: 30 } })
  const b = rig()
  const mixer = new THREE.AnimationMixer(b.root)
  mixer.clipAction(swing).play()
  const { row, frames, duration } = bake.clips.walk
  assert.equal(duration, DURATION)
  assert.equal(frames, 36)
  for (let i = 0; i < frames; i++) {
    mixer.setTime(i / 30)
    b.root.updateMatrixWorld(true)
    b.bones.forEach((bone, k) => {
      const direct = new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, b.inverses[k])
      assert.ok(gap(read(bake, row + i, k), direct) < 0.002, `frame ${i} bone ${k}`)
    })
  }
})

test('every clip ends in the pose it starts with', async () => {
  const { root, bones, inverses } = rig()
  const bake = await bakeClips(root, bones, inverses, [swing, uneven, drift], { rates: { walk: 30, others: 15 } })
  assert.equal(bake.clips.step.duration, DURATION, 'a step keeps its length')
  for (const { row, frames } of Object.values(bake.clips)) {
    for (const k of bones.keys()) assert.ok(gap(read(bake, row, k), read(bake, row + frames, k)) < 0.002)
  }
  // The recording that does not loop has no visible jump inside it either.
  const { row, frames } = bake.clips.idle
  for (let i = 0; i < frames; i++) assert.ok(gap(read(bake, row + i, 2), read(bake, row + i + 1, 2)) < 0.24)
})

test('a device with small textures gets fewer frames, and clips keep their length', async () => {
  const { root, bones, inverses } = rig()
  const [full, small] = [await bakeClips(root, bones, inverses, [swing, drift]), await bakeClips(root, bones, inverses, [swing, drift], { tallest: 50 })]
  assert.ok(full.height > 50)
  assert.ok(small.height <= 50 && small.height > 35, `${small.height} rows`)
  for (const [name, { duration }] of Object.entries(full.clips)) assert.ok(Math.abs(small.clips[name].duration - duration) < 0.15, name)
})
