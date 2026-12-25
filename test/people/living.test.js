import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { rng } from '../../src/random.js'
import { Attention } from '../../src/people/attention.js'
import { Cast } from '../../src/people/cast.js'
import { withGaze } from '../../src/people/gaze.js'
import { boneMatrix } from '../../src/people/gear/bone.js'
import { linger } from '../../src/people/linger.js'
import { advance, createMotion, play, rows } from '../../src/people/playback.js'
import { stepsOf, turn } from '../../src/people/turn.js'
import { loadPeople } from '../support/people.js'

const [woman, man] = await loadPeople('w1', 'm1')
const DT = 1 / 60
const times = (seconds, act) => Array.from({ length: Math.round(seconds / DT) }, (_, i) => act(i))
const actsOf = (character) => Object.fromEntries(Object.entries(character.acts).map(([act, clips]) => [act, clips[0]]))

function someone(character, act, more) {
  const acts = actsOf(character)
  return { character, acts, scale: 1, x: 0, y: 0, z: 0, heading: 0, reach: 3, level: 0, motion: createMotion(acts[act]), ...more }
}

test('a turn starts and ends softly and does not go past the goal', () => {
  for (const goal of [0.3, 1.5, -3]) {
    const p = { heading: 0 }
    const spins = times(3, () => (turn(p, goal, DT), p.spin))
    assert.ok(spins.every((spin, i) => Math.abs(spin - (spins[i - 1] ?? 0)) < 0.35), `${goal}`)
    assert.ok(Math.abs(p.heading - goal) < 0.01)
    assert.ok(spins.every((spin) => spin * goal >= -1e-9))
  }
})

test('somebody makes steps for a large turn on the spot, and not for a small one', () => {
  assert.ok(stepsOf({ spin: 2.5 }, DT) > 0)
  assert.equal(stepsOf({ spin: 0.3 }, DT), 0)
  assert.equal(stepsOf({}, DT), 0)
})

test('somebody who stops puts the feet beside each other', () => {
  const { clips } = woman
  const { duration } = clips.walk_a
  for (const share of [0.15, 0.3, 0.7]) {
    const motion = createMotion('walk_a', share * duration)
    play(motion, 'idle_a')
    times(0.38, () => advance(motion, clips, DT, 0))
    const phase = (motion.fromTime / duration) * 2
    assert.ok(Math.abs(phase - Math.round(phase)) < 0.1, `${share}: ${phase}`)
  }
})

test('people who stay at one place change their pose, without a jump', () => {
  for (const act of ['idle', 'talk', 'dine']) {
    const p = someone(woman, act)
    const seen = new Set()
    let last = null
    times(120, () => {
      linger(p, act, DT)
      advance(p.motion, woman.clips, DT, 0)
      const fade = rows(p.motion, woman.clips)[2]
      if (last?.clip === p.motion.clip) assert.ok(fade - last.fade < 0.08)
      last = { clip: p.motion.clip, fade }
      seen.add(p.motion.clip)
    })
    assert.ok(seen.size > 1, `${act}: ${[...seen]}`)
  }
})

test('somebody with a pose of their own keeps it', () => {
  const p = someone(woman, 'idle')
  p.acts.idle = 'idle-lantern'
  p.motion = createMotion('idle-lantern')
  times(60, () => linger(p, 'idle', DT))
  assert.equal(p.motion.clip, 'idle-lantern')
})

test('nobody goes up or down on a chair', () => {
  const p = someone(man, 'sit')
  times(90, () => {
    linger(p, 'dine', DT)
    advance(p.motion, man.clips, DT, 0)
    if (p.motion.fade === 1) assert.ok(Math.abs(man.clips[p.motion.clip].seat_height + p.lift - man.clips[p.acts.sit].seat_height) < 0.001)
  })
})

test('somebody who becomes another character plays only clips that the character has', () => {
  const cast = new Cast([man, woman], rng(1))
  for (const place of [0, 0, 0, 0]) {
    const p = { ...cast.choose({ x: place, z: 0 }), x: place, z: 0, y: 0 }
    // The cast keeps its own record of everybody, and the clip is one that only women have.
    Object.assign(cast.people.at(-1), p, { motion: createMotion('sit_c'), lingers: { act: 'sit', of: 'sit', clip: 'sit_c', left: 9 } })
  }
  cast.settle()
  const men = cast.people.filter(({ character }) => character === man)
  assert.ok(men.length > 0)
  for (const p of cast.people) {
    linger(p, 'sit', DT)
    advance(p.motion, p.character.clips, DT, 0)
    assert.ok(p.motion.clip in p.character.clips && p.motion.from in p.character.clips, `${p.character.id}: ${p.motion.clip}`)
  }
})

/** The largest turn of the head to a side while the player stands 3 m away on the left of 40 people. */
function looks(act, player, more) {
  const attention = new Attention()
  return Array.from({ length: 40 }, () => {
    const p = someone(woman, act, more)
    const all = times(4, () => (attention.update([p], player, DT), { ...p.gaze }))
    return { most: Math.max(...all.map(({ yaw }) => yaw)), jump: Math.max(...all.map(({ yaw }, i) => Math.abs(yaw - (all[i - 1]?.yaw ?? 0)))), end: all.at(-1).yaw }
  })
}

test('some of the people look at a player who comes near, for a moment and softly', () => {
  const all = looks('idle', { x: 2.5, y: 1.6, z: 1.5 })
  const share = all.filter(({ most }) => most > 0.6).length / all.length
  assert.ok(share > 0.25 && share < 0.95, `${share}`)
  assert.ok(all.every(({ jump }) => jump < 0.1))
})

test('a head that turns to the side stays upright, also when the recording bends it down', () => {
  const attention = new Attention()
  const head = woman.skeleton.names.indexOf('Head')
  let most = 0
  for (let k = 0; k < 40; k++) {
    const p = someone(woman, 'idle', { motion: createMotion('idle_b', (k / 40) * woman.clips.idle_b.duration) })
    const tilt = (m) => Math.abs(Math.asin(new THREE.Vector3(1, 0, 0).transformDirection(m).y))
    times(3, () => {
      attention.update([p], { x: 2.5, y: 1.6, z: 1 }, DT)
      const recorded = boneMatrix(p, head)
      most = Math.max(most, tilt(withGaze(p, 'Head', recorded.clone())) - tilt(recorded))
    })
  }
  assert.ok(most < 0.05, `${most}`)
})

test('nobody looks at a player behind them, or turns the head far away', () => {
  assert.ok(looks('idle', { x: 0.3, y: 1.6, z: -3 }).every(({ most }) => most < 0.9))
  const far = someone(woman, 'idle', { reach: 60 })
  new Attention().update([far], { x: 2, y: 1.6, z: 0 }, DT)
  assert.equal(far.gaze, null)
})

test('two people who talk look at each other', () => {
  const [a, b] = [someone(woman, 'talk', { heading: 0.6 }), someone(man, 'talk', { z: 1.2, heading: Math.PI })]
  Object.assign(a, { partner: b })
  b.partner = a
  const attention = new Attention()
  const all = times(30, () => (attention.update([a, b], { x: 50, y: 1.6, z: 50 }, DT), a.gaze.yaw))
  assert.ok(all.filter((yaw) => yaw < -0.25).length / all.length > 0.3)
})

test('people blink, but not when they are far away', () => {
  const blinks = (reach) => {
    const p = someone(man, 'idle', { reach })
    const attention = new Attention()
    return times(20, () => (attention.update([p], { x: 9, y: 1.6, z: -9 }, DT), p.gaze.blink)).filter((shut) => shut > 0.5).length
  }
  assert.ok(blinks(3) > 5)
  assert.equal(blinks(15), 0)
})
