import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Wearer } from '../../src/scenes/wear/Wearer.js'
import { createMembers } from '../../src/scenes/members.js'
import { rng } from '../../src/random.js'
import { readCharacters } from '../scenes/characters.js'

const characters = await readCharacters(['m3', 'w2', 'c4'])

/** Places of the two fists in a pose, for a person who looks along +z. +x is on their left. */
function fists(id, pose) {
  const [person] = createMembers({ members: [{ id, size: 1, look: {}, pose }] }, characters, rng(1))
  const wearer = new Wearer(person)
  wearer.follow()
  return { L: wearer.grip('L'), R: wearer.grip('R'), eye: person.character.eye }
}

test('a person who takes a picture has both hands in front of the face', () => {
  for (const id of ['m3', 'w2']) {
    const { L, R, eye } = fists(id, 'pose-photo')
    for (const p of [L, R]) assert.ok(Math.abs(p.y - eye) < 0.14 && p.z > 0.2 && Math.abs(p.x) < 0.14, `${id}: ${p.toArray().map((v) => v.toFixed(2))}`)
    assert.ok(L.distanceTo(R) < 0.2 && L.distanceTo(R) > 0.06)
  }
})

test('a person who waves has one hand beside the head, and the other one stays down', () => {
  for (const id of ['m3', 'w2', 'c4']) {
    const { L, R, eye } = fists(id, 'pose-wave')
    assert.ok(R.y > eye * 0.98 && R.x < -0.2, `${id}: ${R.toArray().map((v) => v.toFixed(2))}`)
    assert.ok(L.y < eye * 0.62)
  }
})

test('a hand that gives something is in front of the body', () => {
  const { R, eye } = fists('m3', 'pose-give')
  assert.ok(R.z > 0.4 && R.y > eye * 0.65 && R.y < eye * 0.85, `${R.toArray().map((v) => v.toFixed(2))}`)
})

test('a guide holds the flag up beside the head, and the other hand moves only while the guide explains', async () => {
  const guide = await readCharacters(['m12'])
  const place = (pose, time) => {
    const [person] = createMembers({ members: [{ id: 'm12', size: 1, look: {}, pose }] }, guide, rng(1))
    person.motion.time = time
    const wearer = new Wearer(person)
    wearer.follow()
    return { L: wearer.grip('L'), R: wearer.grip('R'), eye: person.character.eye }
  }
  const moved = (pose) => place(pose, 0).L.distanceTo(place(pose, 0.6).L)
  const { R, eye } = place('pose-flagTalk', 0)
  assert.ok(R.x < -0.2 && R.y > eye * 0.82 && R.z > 0.1, `${R.toArray()}`)
  assert.ok(moved('pose-flagTalk') > 0.02 && moved('pose-flag') < 0.02, `${moved('pose-flagTalk')}, ${moved('pose-flag')}`)
})
