import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { poseAngel } from '../../../src/globe/places/angel.js'
import { ANGEL_REST, DEVIL_REST, Joints } from '../../../src/globe/places/bones.js'
import { poseDevil } from '../../../src/globe/places/devil.js'

/** The bones of a puppet as the poses set them. */
function posed(rest, pose, state) {
  const bones = {}
  pose(new Joints({ set: (name, matrix) => { bones[name] = matrix } }, rest), state)
  return bones
}
const placeOf = (matrix) => new THREE.Vector3().setFromMatrixPosition(matrix)
const angel = (state) => posed(ANGEL_REST, poseAngel, { wakes: 1, flies: 0, rises: 0, beat: 0, time: 1, ...state })
const devil = (state) => posed(DEVIL_REST, poseDevil, { wakes: 1, swing: 1, hasBall: false, time: 1, ...state })

test('every bone of the angel and of the devil gets a finite pose', () => {
  for (const [rest, bones] of [[ANGEL_REST, angel({})], [ANGEL_REST, angel({ wakes: 0 })], [ANGEL_REST, angel({ flies: 1, rises: 1, beat: 1 })], [DEVIL_REST, devil({})], [DEVIL_REST, devil({ wakes: 0 })], [DEVIL_REST, devil({ swing: 0.5, hasBall: true })]]) {
    assert.deepEqual(new Set(Object.keys(bones)), new Set(Object.keys(rest)))
    for (const [name, { elements }] of Object.entries(bones)) assert.ok(elements.every(Number.isFinite), name)
  }
})

test('both hands of the angel stay at her star when she flies ahead', () => {
  for (const state of [{ wakes: 0 }, { wakes: 0.5 }, {}, { flies: 1, rises: 1 }]) {
    const bones = angel(state)
    for (const side of ['L', 'R']) {
      const [now, rest] = [placeOf(bones[`${side}Hand`]).distanceTo(placeOf(bones.Star)), ANGEL_REST[`${side}Hand`].distanceTo(ANGEL_REST.Star)]
      assert.ok(Math.abs(now - rest) < 0.03, `${side} ${JSON.stringify(state)}: ${now} instead of ${rest}`)
    }
  }
})

test('the wings of the angel are behind her in her sleep and wide when she is awake', () => {
  const wide = (state) => Math.abs(placeOf(angel(state).LTip).x - placeOf(angel(state).RTip).x)
  assert.ok(wide({ wakes: 0 }) < 0.75 * wide({}))
  assert.ok(placeOf(angel({ wakes: 0 }).LTip).z < ANGEL_REST.LWing.z - 0.1)
})

test('the paw of the devil goes behind his head and then to the front, and the ball is in it until it flies', () => {
  const paw = (swing) => placeOf(devil({ swing, hasBall: true }).Ball)
  assert.ok(paw(0.45).z < -0.1 && paw(0.45).y > 0.85)
  assert.ok(paw(0.62).z > paw(0.45).z + 0.25)
  assert.ok(devil({ swing: 0.5 }).Ball.getMaxScaleOnAxis() < 0.01)
  assert.equal(Math.round(devil({ swing: 0.5, hasBall: true }).Ball.getMaxScaleOnAxis()), 1)
})
