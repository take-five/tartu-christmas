import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { palmOf } from '../../../src/globe/felt/playing.js'
import { GINGER_REST, MOUSE_REST, PORCH_REST } from '../../../src/globe/path/scenes/bones.js'
import { MOVES, STRIDE, poseGinger } from '../../../src/globe/path/toys/GingerMan.js'
import { PLAYERS, poseMouse } from '../../../src/globe/path/toys/Mice.js'
import { FLIES, INSIDE, PULLERS, posePorch, puller, stuckAt, stuckBear } from '../../../src/globe/path/toys/Porch.js'
import { Joints } from '../../../src/globe/places/bones.js'
import { boneMatrix } from '../../../src/people/gear/bone.js'
import { felt } from '../felt/folk.js'

/** Joints that keep the matrices of all bones and draw nothing. */
const jointsOf = (rest) => { const bones = {}; return Object.assign(new Joints({ set: (name, m) => { bones[name] = m.clone() } }, rest), { bones }) }
const lengthOf = (joints, name) => new THREE.Vector3().setFromMatrixColumn(joints.bones[name], 1).length()

test('the gingerbread man keeps a foot on the ground and does not slide when he runs', () => {
  const joints = jointsOf(GINGER_REST)
  const foot = (steps) => {
    const up = poseGinger(joints, MOVES.runs(0, { steps, side: 1 }))
    return ['L', 'R'].map((side) => joints.point(`${side}Calf`, [side === 'L' ? 0.11 : -0.11, 0.008, 0]).add(new THREE.Vector3(0, up, 0)))
  }
  const slides = []
  for (let steps = 0; steps < 1; steps += 0.01) {
    const [a, b] = [foot(steps), foot(steps + 0.01)]
    const low = Math.min(...a.map(({ y }) => y))
    assert.ok(low > -0.02 && low < 0.12, `${steps}: ${low}`)
    a.forEach((p, i) => { if (p.y < 0.025 && b[i].y < 0.025) slides.push((b[i].z - p.z) / 0.01 + STRIDE) })
  }
  assert.ok(slides.length > 10)
  const mean = slides.reduce((sum, v) => sum + v, 0) / slides.length
  assert.ok(Math.abs(mean) < 0.3 * STRIDE, `${mean}`)
})

test('every mouse holds its instrument with both hands, in a rest and on every beat', () => {
  for (const player of PLAYERS) {
    const joints = jointsOf(MOUSE_REST)
    for (const k of [0, 0.5, 1]) for (let beats = 0; beats < 4; beats += 0.25) {
      const palms = poseMouse(joints, player, { beats, k, time: beats })
      for (const side of ['L', 'R']) {
        const [elbow, wrist] = ['Forearm', 'Hand'].map((name) => new THREE.Vector3().setFromMatrixPosition(joints.at[side + name]))
        const far = wrist.clone().add(wrist.clone().sub(elbow).setLength(0.045)).distanceTo(palms[side])
        assert.ok(far < 0.02, `${player.plays} ${side}, k ${k}, beat ${beats}: ${far.toFixed(3)}`)
      }
    }
  }
})

test('a mouse shows only its own hat and its own instrument', () => {
  const own = { violin: ['Bow', 'Violin'], bass: ['Bass', 'Bow'], trumpet: ['Trumpet'], drum: ['Drum', 'LStick', 'RStick'] }
  for (const player of PLAYERS) {
    const joints = jointsOf(MOUSE_REST)
    poseMouse(joints, player, { beats: 0.3, k: 1 })
    assert.deepEqual(Object.keys(joints.bones).sort(), Object.keys(MOUSE_REST).sort())
    const shown = ['Beret', 'Bowler', 'Bobble', 'Ribbon', 'Violin', 'Bow', 'Bass', 'Trumpet', 'Drum', 'LStick', 'RStick', 'Shelf'].filter((name) => lengthOf(joints, name) > 0.5)
    assert.deepEqual(shown.sort(), [player.hat, ...own[player.plays]].sort())
  }
})

test('the sticks are on the drum with the beat, and the bow changes its direction with it', () => {
  const pose = (plays, beats) => { const joints = jointsOf(MOUSE_REST); poseMouse(joints, PLAYERS.find((one) => one.plays === plays), { beats, k: 1 }); return joints.bones }
  const tip = (beats, side) => { const bones = pose('drum', beats); return new THREE.Vector3(0, 0.175, 0).applyMatrix4(bones[`${side}Stick`]).applyMatrix4(bones.Drum.clone().invert()).y }
  for (const beat of [0, 1, 2]) {
    assert.ok(Math.abs(tip(beat, 'R')) < 0.035 && tip(beat, 'L') > 0.09, `${beat}: ${tip(beat, 'R')} ${tip(beat, 'L')}`)
    assert.ok(Math.abs(tip(beat + 0.5, 'L')) < 0.035 && tip(beat + 0.5, 'R') > 0.09)
  }
  const slide = (beats) => { const { Bow, Violin } = pose('violin', beats); return new THREE.Vector3().setFromMatrixPosition(Bow).applyMatrix4(Violin.clone().invert()).x }
  assert.ok(Math.abs(slide(0.5) - slide(1.5)) > 0.15)
})

const { characters } = await felt()
const place = { x: 3, z: -2, heading: 0.7, ground: () => 1 }
const figure = (character, scale) => ({ character, acts: { idle: 'idle_a' }, scale, width: 1, motion: { clip: 'idle_a', from: 'idle_a', time: 0, fromTime: 0, fade: 1 } })
const bear = figure(characters.find((c) => c.id === 'm3'), 1.2)
const helper = characters.find((c) => c.id === 'c8')
const palm = (one, side) => palmOf(one.character.skeleton, side).applyMatrix4(boneMatrix(one, one.character.skeleton.names.indexOf(`${side}Hand`))).multiplyScalar(one.scale)

test('the bear stays between the posts until he pops out, and then he stands on the ground before the porch', () => {
  for (const stage of ['held', 'wriggle', 'push']) for (let t = 0; t < 2; t += 0.1) {
    const at = stuckAt(stage, t, t % 1)
    assert.ok(at.ahead >= 0 && at.ahead < 0.1 && at.up > 0, stage)
    assert.ok(at.push >= 0 && at.push <= 1)
  }
  const end = stuckAt('pop', 4, 0)
  assert.ok(Math.abs(end.ahead - FLIES) < 0.01 && Math.abs(end.up) < 0.01 && Math.abs(end.pitch) < 0.01 && end.push === 0)
  const highest = Math.max(...Array.from({ length: 30 }, (_, k) => stuckAt('pop', k / 50, 0).up))
  assert.ok(highest > 0.3)
  assert.ok(FLIES + 0.4 < PULLERS[0])
})

test('the hands of the bear are at the posts when he pushes', () => {
  // The change from the clip before takes some time.
  for (let t = 0; t < 2; t += 0.05) stuckBear(bear, 'push', t, 0.05, place)
  for (let t = 0; t < 1; t += 0.1) {
    stuckBear(bear, 'push', t, 0.05, place)
    for (const [side, s] of [['L', 1], ['R', -1]]) {
      const { x, y } = palm(bear, side)
      assert.ok(s * x > 0.48 && s * x < 0.62, `${side} at ${t}: ${x.toFixed(2)}`)
      assert.ok(y > 0.7 && y < 1.2, `${y}`)
    }
  }
})

test('the helpers pull at the rope, fall when it is loose and stand again', () => {
  const one = figure(helper, 1)
  for (let t = 0; t < 2; t += 0.05) puller(one, 0, 'push', t, 0.05, 0.6, place)
  assert.equal(one.motion.clip, 'play-heave')
  assert.ok(palm(one, 'L').distanceTo(palm(one, 'R')) < 0.16)
  assert.ok(Math.abs(Math.hypot(one.x - 3, one.z + 2) - INSIDE - PULLERS[0]) < 0.1)
  puller(one, 0, 'pop', 1, 0.05, 0, place)
  assert.ok(one.pitch < -1.3)
  puller(one, 0, 'pop', 4, 0.05, 0, place)
  assert.ok(Math.abs(one.pitch) < 0.02 && Math.abs(one.lift) < 0.02 && !one.motion.clip.startsWith('play'))
})

test('the porch gives way when the bear pushes, and its snow is gone after it fell', () => {
  const joints = jointsOf(PORCH_REST)
  const wide = (push) => { posePorch(joints, { push, time: 0, falls: null }); return joints.bones.LPost.elements[12] - joints.bones.RPost.elements[12] }
  assert.ok(wide(1) > wide(0) + 0.05)
  assert.ok(lengthOf(joints, 'Snow') > 0.9)
  posePorch(joints, { push: 0, time: 0, falls: 1 })
  assert.ok(lengthOf(joints, 'Snow') < 0.01)
})
