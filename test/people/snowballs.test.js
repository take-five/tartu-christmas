import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { boneMatrix } from '../../src/people/gear/bone.js'
import { FULL, HAND, RELEASE, SNOWBALLS } from '../../src/people/moves/snowballs.js'
import { createMotion } from '../../src/people/playback.js'
import { loadPeople } from '../support/people.js'

const characters = await loadPeople()
const children = characters.filter((c) => c.age === 'child')

/** The joint of a child in a clip, for a child who is 1.45 m tall. */
function joint(character, clip, share, name) {
  const bone = character.skeleton.names.indexOf(name)
  const motion = createMotion(clip, share * character.clips[clip].duration)
  return new THREE.Vector3().setFromMatrixPosition(character.skeleton.rest[bone]).applyMatrix4(boneMatrix({ character, motion }, bone)).multiplyScalar(1.45 / character.height)
}

test('only children play with snowballs', () => {
  for (const c of characters) for (const clip of ['scoop', 'throw', 'duck']) assert.equal(clip in c.clips, c.age === 'child')
})

test('both hands go down to the snow, and then the ball is before the chest', () => {
  for (const c of children) for (const side of ['L', 'R']) {
    assert.ok(joint(c, 'scoop', FULL - 0.02, `${side}Hand`).y < 0.32, `${c.id}: ${joint(c, 'scoop', FULL - 0.02, `${side}Hand`).y.toFixed(2)}`)
    const pressed = joint(c, 'scoop', 0.82, `${side}Hand`)
    assert.ok(pressed.y > 0.75 && pressed.y < 1.1 && pressed.z > 0.15)
  }
})

test('the hand goes back behind the shoulder, and then ahead, where the ball leaves it', () => {
  for (const c of children) {
    assert.ok(joint(c, 'throw', 0.34, 'RHand').z < 0.05)
    const at = joint(c, 'throw', RELEASE, 'RHand')
    assert.ok(at.distanceTo(new THREE.Vector3(-HAND[0], HAND[1], HAND[2])) < 0.16, `${c.id}: ${at.toArray().map((v) => v.toFixed(2))}`)
  }
})

test('the moves keep their length, because they end as they begin', () => {
  for (const c of children) for (const { name, duration } of SNOWBALLS) assert.ok(Math.abs(c.clips[name].duration - duration) < 0.04, `${c.id} ${name}: ${c.clips[name].duration} s`)
})

test('the feet stay on the ground in all three moves', () => {
  for (const c of children) for (const clip of ['scoop', 'throw', 'duck']) for (const side of ['L', 'R']) {
    const from = joint(c, clip, 0, `${side}Foot`)
    for (let t = 0; t < 1; t += 0.1) assert.ok(joint(c, clip, t, `${side}Foot`).distanceTo(from) < 0.03, `${c.id} ${clip} at ${t.toFixed(1)}`)
  }
})
