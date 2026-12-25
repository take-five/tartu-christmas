import test from 'node:test'
import assert from 'node:assert/strict'
import { Attention } from '../../src/people/attention.js'
import { jawShare, kindOf } from '../../src/people/face.js'
import { REACH } from '../../src/people/material.js'
import { createMotion } from '../../src/people/playback.js'
import { loadPeople, loadTwins } from '../support/people.js'

const DT = 1 / 60
const everybody = await loadPeople()
const twins = await loadTwins()
const times = (seconds, act) => Array.from({ length: Math.round(seconds / DT) }, (_, i) => act(i))
const someone = (act, more) => {
  const character = everybody.find(({ id }) => id === 'w1')
  return { character, acts: {}, scale: 1, x: 0, y: 0, z: 0, heading: 0, reach: 3, level: 0, motion: createMotion(character.acts[act][0]), ...more }
}
const FAR = { x: 50, y: 1.6, z: 50 }

/** The points of the skin in the middle of the face, in metres from the closed lips. */
function lipsOf({ face, levels: [{ attributes: { position, part } }] }) {
  const points = Array.from({ length: position.count }, (_, i) => ({ mark: part.getX(i), x: position.getX(i) * REACH, up: position.getY(i) * REACH - face.mouth.y, front: position.getZ(i) * REACH - face.mouth.z }))
  return points.filter(({ mark, x, front }) => kindOf(mark) === 0 && Math.abs(x) < 0.008 && front > -0.008)
}

test('each head has a mouth that opens and eyes that turn', () => {
  for (const character of [...everybody, ...twins]) {
    const { face, id } = character
    assert.ok(face?.eyes && face.inside, id)
    // The middle of an eye is the same place for both eyes, and the inside of the mouth is another part of the picture.
    assert.ok(Math.abs(face.eyes.middle.x - face.inside.middle.x) > face.eyes.reach.x || Math.abs(face.eyes.middle.y - face.inside.middle.y) > face.eyes.reach.y, id)
    assert.ok(face.inside.reach.x < 0.1, id)
    const lips = lipsOf(character)
    const [above, below] = [lips.filter(({ up }) => up > 0.004 && up < 0.015), lips.filter(({ up }) => up < -0.004 && up > -0.015)]
    assert.ok(above.length && below.length, id)
    assert.ok(above.every(({ mark }) => mark === 0), `${id}: the upper lip stays`)
    assert.ok(below.every(({ mark }) => mark < -12), `${id}: the lower lip moves`)
  }
})

test('both halves of the lower lip move, because a point that stays pulls a white corner out of the mouth', () => {
  for (const character of [...everybody, ...twins]) {
    const { face, id, levels: [{ attributes: { position, normal, part } }] } = character
    const lip = Array.from({ length: position.count }, (_, i) => ({ mark: part.getX(i), faces: normal.getY(i), at: [position.getX(i) * REACH, position.getY(i) * REACH - face.mouth.y, position.getZ(i) * REACH - face.mouth.z] }))
      .filter(({ mark, faces, at: [x, up, front] }) => kindOf(mark) === 0 && faces > -0.1 && Math.abs(x) < 0.019 && up < -0.0016 && up > -0.006 && front > -0.012)
    assert.ok(lip.length, id)
    assert.deepEqual(lip.filter(({ mark }) => mark > -12), [], id)
  }
})

test('the jaw moves the chin, but not the neck, the ears and the back of the head', () => {
  const chin = { side: 0, up: -0.028, front: -0.005, faces: -0.3 }
  assert.ok(jawShare(chin) > 0.9)
  for (const still of [{ up: -0.08 }, { up: 0.03 }, { front: -0.12 }]) assert.equal(jawShare({ ...chin, ...still }), 0)
})

test('the mouth moves while somebody talks, with pauses, and not while somebody stands', () => {
  const jaws = (act) => {
    const attention = new Attention()
    const p = someone(act)
    return times(30, () => (attention.update([p], FAR, DT), p.gaze.face.jaw))
  }
  const talking = jaws('talk')
  assert.ok(Math.max(...talking) > 0.5)
  assert.ok(talking.filter((jaw) => jaw < 0.02).length > 60)
  assert.ok(talking.every((jaw) => jaw >= 0 && jaw <= 1))
  assert.equal(Math.max(...jaws('idle')), 0)
})

test('two people who talk do not speak at the same time', () => {
  const [a, b] = [someone('talk'), someone('talk', { z: 1, heading: Math.PI })]
  Object.assign(a, { partner: b })
  b.partner = a
  const attention = new Attention()
  let [first, second] = [0, 0]
  times(60, () => {
    attention.update([a, b], FAR, DT)
    const [x, y] = [a, b].map((p) => p.gaze.face.isSpeaking)
    first += x
    second += y
    assert.ok(!(x && y))
  })
  assert.ok(first > 0 && second > 0)
})

test('somebody who sits alone does not talk, and guests at one table do', () => {
  const [a, b] = [someone('sit', { inside: true, isGuest: true }), someone('sit', { z: 1, inside: true, isGuest: true })]
  const most = (people) => {
    const attention = new Attention()
    return Math.max(...times(60, () => (attention.update(people, FAR, DT), a.gaze.face.jaw)))
  }
  assert.equal(most([a]), 0)
  assert.ok(most([a, b]) > 0.3)
})

test('the mouth opens for the cup and the fork, and nobody talks while they drink or eat', () => {
  for (const [name, reaches] of [['sip', 2.8], ['bite', 3]]) {
    const at = { inside: true, isGuest: true }
    const [a, b] = [someone('dine', at), someone('dine', { ...at, z: 1 })]
    const attention = new Attention()
    // Without this the guest could be silent by chance.
    times(20, () => attention.update([a, b], FAR, DT))
    a.gaze.face.isSpeaking = true
    a.motion = createMotion(name)
    const jaws = times(a.character.clips[name].duration - 0.1, (i) => {
      a.motion.time = i * DT
      attention.update([a, b], FAR, DT)
      assert.equal(a.gaze.face.isSpeaking, false)
      return a.gaze.face.jaw
    })
    assert.ok(jaws[Math.round(reaches / DT)] > 0.25, `${name}: ${jaws[Math.round(reaches / DT)]}`)
    // The mouth is closed on the way there and back.
    assert.ok(jaws.every((jaw, i) => Math.abs(i * DT - reaches) < 0.8 || i * DT < 0.3 || jaw < 0.01), name)
  }
})

test('only the speaker of a group opens the mouth', () => {
  const group = { members: [] }
  const [a, b] = [someone('talk', { group }), someone('talk', { group, z: 1 })]
  group.speaker = a
  const attention = new Attention()
  let most = 0
  times(20, () => {
    attention.update([a, b], FAR, DT)
    most = Math.max(most, b.gaze.face.jaw)
  })
  assert.equal(most, 0)
})

test('the eyes are at their goal before the head, and then the head brings them back to the middle', () => {
  const attention = new Attention()
  const p = someone('idle')
  const player = { x: 2, y: 1.6, z: 2 }
  attention.update([p], FAR, DT)
  Object.assign(p.gaze, { target: 'player', left: 9, rests: 99 })
  const all = times(3, () => (attention.update([p], player, DT), { eyes: p.gaze.face.yaw, head: p.gaze.yaw }))
  assert.ok(all[6].eyes > 0.3 && all[6].eyes > all[6].head)
  assert.ok(Math.abs(all.at(-1).eyes) < 0.1 && all.at(-1).head > 0.5)
})

test('nobody moves the face where the player cannot see it', () => {
  const far = someone('talk', { reach: 15 })
  new Attention().update([far], FAR, DT)
  assert.equal(far.gaze.face, null)
})
