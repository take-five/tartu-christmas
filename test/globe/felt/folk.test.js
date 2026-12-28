import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { SANTA } from '../../../src/globe/felt/figures/casting.js'
import { FELT_SCENES } from '../../../src/globe/felt/scenes.js'
import { boneMatrix } from '../../../src/people/gear/bone.js'
import { BLADE, fitSkates } from '../../../src/people/gear/skates.js'
import { REACH } from '../../../src/people/material.js'
import { createMotion } from '../../../src/people/playback.js'
import { rng } from '../../../src/random.js'
import { Fishers, WHO } from '../../../src/iceFishing/Fishers.js'
import { RISE } from '../../../src/iceFishing/sheet.js'
import { Cast } from '../../../src/people/cast.js'
import { SCENES } from '../../../src/scenes/groups/groups.js'
import { felt } from './folk.js'

const { characters, asked } = await felt()
const by = (id) => characters.find((c) => c.id === id)

/** Where a joint is at a time of a clip, as a share from 0 to 1. */
function jointAt(character, clip, t, name) {
  const k = character.skeleton.names.indexOf(name)
  const motion = createMotion(clip, t * character.clips[clip].duration * 0.999)
  return new THREE.Vector3().setFromMatrixPosition(boneMatrix({ character, motion }, k).multiply(character.skeleton.rest[k]))
}

test('every character of the town has a body of felt, and the bodies of real people are not read', () => {
  assert.equal(characters.length, 32)
  assert.ok(characters.every((c) => c.isFelt && c.levels.length === 3))
  assert.ok(asked.length < 10, `${asked.length} files`)
})

test('each point hangs on bones with a full weight', () => {
  for (const { id, levels } of characters) for (const { attributes: { position, skinWeight } } of levels) {
    const places = Array.from({ length: position.count * 3 }, (_, i) => position.getComponent(Math.floor(i / 3), i % 3))
    assert.ok(places.every(Number.isFinite), id)
    for (let i = 0; i < skinWeight.count; i++) assert.equal(skinWeight.array.slice(i * 4, i * 4 + 4).reduce((a, b) => a + b), 255, `${id}, point ${i}`)
    assert.ok(places.every((v) => Math.abs(v * REACH) < 2.2), `${id} is larger than a person`)
  }
})

test('the foot on the ground goes back as fast as the figure walks', () => {
  for (const id of ['m1', 'm8', 'w1', 'c1', 'c2']) for (const clip of ['walk_a', 'walk_b', 'walk_slow']) {
    const c = by(id)
    const { speed, duration } = c.clips[clip]
    const steps = 60
    const speeds = Array.from({ length: steps }, (_, i) => {
      const [a, b] = [i, i + 1].map((k) => ['LToe0', 'RToe0'].map((name) => jointAt(c, clip, k / steps, name)))
      const low = b[0].y < b[1].y ? 0 : 1
      return ((a[low].z - b[low].z) * steps) / duration
    }).sort((a, b) => a - b)
    assert.ok(Math.abs(speeds[steps / 2] / speed - 1) < 0.1, `${id} ${clip}: ${speeds[steps / 2].toFixed(2)} and ${speed.toFixed(2)} m/s`)
  }
})

test('the hands stay out of the belly in a walk', () => {
  for (const id of ['m1', 'm8', 'w1', 'c1']) for (let t = 0; t < 1; t += 0.1) {
    const c = by(id)
    const belly = jointAt(c, 'walk_a', t, 'Spine1')
    for (const side of ['L', 'R']) assert.ok(jointAt(c, 'walk_a', t, `${side}Hand`).setY(belly.y).distanceTo(belly) > 0.2, `${id} at ${t.toFixed(1)}`)
  }
})

test('the blades are under the boots of each figure', () => {
  for (const c of characters) for (const { bone, matrix } of fitSkates(c)) {
    const at = new THREE.Vector3().setFromMatrixPosition(matrix)
    const foot = new THREE.Vector3().setFromMatrixPosition(c.skeleton.rest[bone])
    assert.ok(Math.abs(at.x - foot.x) < 0.07 && at.y < BLADE, c.id)
  }
})

test('only those with a role skate and serve, and Santa does not come by chance', () => {
  const cast = new Cast(characters, rng(3))
  const at = (i) => ({ x: i * 6, z: 0 })
  const chosen = (extra) => Array.from({ length: 30 }, (_, i) => cast.choose({ ...at(i), ...extra }).character)
  assert.ok(chosen({ act: 'serve' }).filter((c) => c.age !== 'child').every((c) => c.roles.includes('serve')))
  assert.ok(chosen({ skates: 1 }).filter((c) => c.age !== 'child').every((c) => c.roles.includes('skate')))
  assert.ok(!chosen({}).some(({ id }) => id === SANTA))
  assert.ok(!by(SANTA).indoors)
})

test('the street scenes have only figures that exist and no clothes that were cut for real people', () => {
  assert.deepEqual(SCENES.map(({ id }) => id).filter((id) => !FELT_SCENES.some((s) => s.id === id)).sort(), ['brassQuartet', 'snowmanFamily', 'wedding'])
  assert.ok(FELT_SCENES.some(({ id }) => id === 'choir'))
  const kept = new Set(FELT_SCENES.flatMap(({ members }) => members.flatMap(({ dress = [] }) => dress)).map(({ name }) => name))
  for (const name of kept) assert.ok(!/coat|hat|cap|sash|veil|skirt|gown/i.test(name), name)
  for (const { members } of FELT_SCENES) for (const { id, animal } of members) assert.ok(animal || by(id), id)
})

test('each member of a scene has the clips for it', () => {
  for (const scene of FELT_SCENES) for (const { id, animal, pose, poses = [pose ?? 'idle_a'], walk = 'walk_a', hold } of scene.members) {
    if (animal) continue
    for (const clip of hold ? [`walk-${hold}`, `idle-${hold}`] : pose ? poses : [walk, ...poses]) assert.ok(by(id).clips[clip], `${scene.id}: ${id} (${by(id).figure}) has no ${clip}`)
  }
  for (const { id } of WHO) assert.ok(by(id).clips.fish, id)
})

test('the feet of the fishers stand on the ice, although their legs are short', () => {
  const { outfit } = new Fishers(new Map(characters.map((c) => [c.id, c])), new THREE.MeshBasicMaterial(), 0, rng(3))
  for (const wearer of outfit.wearers) for (const foot of ['LFoot', 'RFoot']) {
    const high = wearer.joint(foot).applyMatrix4(wearer.place).y - RISE
    assert.ok(high > 0.02 && high < 0.09, `a foot is ${high.toFixed(3)} m above the ice`)
  }
})
