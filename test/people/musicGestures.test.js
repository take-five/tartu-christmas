import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { STROKE, VIOLIN } from '../../src/people/musicGestures.js'
import { rng } from '../../src/random.js'
import { createMembers } from '../../src/scenes/members.js'
import { Wearer } from '../../src/scenes/wear/Wearer.js'
import { readCharacters } from '../scenes/characters.js'

const MEN = ['m1', 'm4', 'm10']
const characters = await readCharacters(MEN)

/** The hands and the head of a person who looks along +z. +x is on their left. `share` is the moment of the clip. */
function posed(id, pose, share) {
  const [person] = createMembers({ members: [{ id, size: 1, look: {}, pose }] }, characters, rng(1))
  person.motion.time = share * person.character.clips[pose].duration
  const wearer = new Wearer(person)
  wearer.follow()
  return { L: wearer.grip('L'), R: wearer.grip('R'), head: wearer.joint('Head'), eye: person.character.eye }
}
const vector = (list) => new THREE.Vector3(...list)
const chinOf = (eye) => vector([(VIOLIN.chin[0] * eye) / 1.65, VIOLIN.chin[1] * eye, (VIOLIN.chin[2] * eye) / 1.65])
const show = (v) => v.toArray().map((c) => c.toFixed(3)).join()

test('the left hand stays at the neck of the violin during a stroke', () => {
  for (const id of MEN) for (const share of [0, 0.1, 0.25, 0.4, 0.5]) {
    const { L, eye } = posed(id, 'pose-violin', share)
    const neck = chinOf(eye).addScaledVector(vector(VIOLIN.along), VIOLIN.neck)
    assert.ok(L.distanceTo(neck) < 0.02, `${id}: ${show(L)} and not ${show(neck)}`)
  }
})

test('the right hand leads the bow across the strings from one end to the other', () => {
  for (const id of MEN) {
    const along = vector(VIOLIN.along)
    const up = vector(VIOLIN.up)
    const away = [0, 0.125, 0.25, 0.375, 0.5].map((share) => {
      const { R, eye } = posed(id, 'pose-violin', share)
      const strings = chinOf(eye).addScaledVector(along, VIOLIN.strings).addScaledVector(up, VIOLIN.height)
      const bow = R.sub(strings)
      const length = bow.length()
      assert.ok(Math.abs(bow.dot(along)) / length < 0.12, `${id}: the bow is not across the strings at ${share}`)
      return length
    })
    for (const [i, length] of away.entries()) if (i) assert.ok(length > away[i - 1] + 0.04, `${id}: ${away.map((v) => v.toFixed(2))}`)
    assert.ok(Math.abs(away[0] - STROKE[0]) < 0.03 && Math.abs(away.at(-1) - STROKE[1]) < 0.05, `${id}: ${away.map((v) => v.toFixed(2))}`)
  }
})

test('a nod lowers the head and leaves the hands in the same places to each other', () => {
  for (const id of MEN) {
    const [plays, nods] = ['pose-violin', 'pose-violinNod'].map((pose) => posed(id, pose, 0.2))
    assert.ok(plays.head.y - nods.head.y > 0.01 && nods.head.z - plays.head.z > 0.05, `${show(plays.head)} ${show(nods.head)}`)
    assert.ok(Math.abs(plays.L.distanceTo(plays.R) - nods.L.distanceTo(nods.R)) < 0.01)
  }
})

test('a singer holds the two sides of an open folder before the chest', () => {
  for (const id of MEN) for (const pose of ['pose-sing', 'pose-singUp']) for (const share of [0, 0.3, 0.7]) {
    const { L, R, eye } = posed(id, pose, share)
    assert.ok(Math.abs(L.distanceTo(R) - (0.4 * eye) / 1.65) < 0.03, `${id}: ${L.distanceTo(R)}`)
    for (const p of [L, R]) assert.ok(p.y > eye * 0.7 && p.y < eye * 0.8 && p.z > 0.28, show(p))
  }
})

test('both hands of the conductor are lowest at the start of a beat', () => {
  for (const id of MEN) {
    const heights = [0, 0.25, 0.5, 0.75].map((share) => posed(id, 'pose-conduct', share)).map(({ L, R }) => {
      assert.ok(Math.abs(L.y - R.y) < 0.05)
      return L.y
    })
    assert.ok(heights[0] < heights[1] - 0.05 && heights[1] < heights[2] && heights[3] > heights[0] + 0.05, heights.join())
  }
})
