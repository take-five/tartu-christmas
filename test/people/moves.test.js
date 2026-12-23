import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { boneMatrix } from '../../src/people/gear/bone.js'
import { SEATS } from '../../src/people/moves/sledding.js'
import { createMotion } from '../../src/people/playback.js'
import { loadPeople } from '../support/people.js'

const characters = await loadPeople()
const children = characters.filter((c) => c.age === 'child')

/** The joint of a person in a clip, in metres above the ground. */
function joint(character, clip, share, name) {
  const bone = character.skeleton.names.indexOf(name)
  const motion = createMotion(clip, share * character.clips[clip].duration)
  return new THREE.Vector3().setFromMatrixPosition(character.skeleton.rest[bone]).applyMatrix4(boneMatrix({ character, motion }, bone))
}

test('children walk on the ground when they pull a sled, with the rope hand behind them', () => {
  for (const c of children) {
    assert.equal(c.clips.pull.speed, c.clips.walk_slow.speed)
    for (let t = 0; t < 1; t += 0.1) {
      for (const foot of ['LFoot', 'RFoot']) assert.ok(joint(c, 'pull', t, foot).distanceTo(joint(c, 'walk_slow', t, foot)) < 0.01, `${c.id} at ${t}`)
      assert.ok(joint(c, 'pull', t, 'RHand').z < -0.15)
    }
  }
})

test('a child sits on the seat of the sled with the feet above the snow', () => {
  for (const c of children) for (const [clip, seat] of [['rideHigh', SEATS.high], ['rideLow', SEATS.low]]) {
    const hip = joint(c, clip, 0.3, 'LThigh').y - seat
    assert.ok(hip > 0.05 && hip < 0.12, `${c.id} ${clip}: the hip is ${hip.toFixed(2)} m above the seat`)
    for (const side of ['L', 'R']) assert.ok(joint(c, clip, 0.3, `${side}Foot`).y > 0.1)
  }
})

test('only children have the moves of the sleds, and everybody can skate', () => {
  for (const c of characters) {
    assert.equal('pull' in c.clips, c.age === 'child')
    assert.deepEqual(c.acts.skate, ['skate_a', 'skate_b'])
    assert.ok(c.clips.glide && c.clips.cling && !c.clips.skate)
  }
})
