import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { mealOf, seatTogether } from '../../src/people/dining.js'
import { boneMatrix } from '../../src/people/gear/bone.js'
import { linger } from '../../src/people/linger.js'
import { BITE, SIP } from '../../src/people/moves/dining.js'
import { advance, createMotion } from '../../src/people/playback.js'
import { rng } from '../../src/random.js'
import { Cast } from '../../src/people/cast.js'
import { PLACES, TABLE, VESSEL } from '../../src/people/tableware/holding.js'
import { CUP, FORK, thingAt } from '../../src/people/tableware/Tableware.js'
import { ROOMS } from '../../src/rooms/list.js'
import { movePeople, peopleOf } from '../../src/rooms/guests.js'
import { loadPeople, loadTwins, wardrobeOf } from '../support/people.js'

const adults = await loadTwins('w1', 'm1')
const DT = 1 / 30
/** The nearest and the farthest edge of a table from the middle of the chair in front of it. */
const [NEAR, EDGE] = [0.26, 0.35]

/** Somebody on a chair at the origin, in a clip at one moment. */
function seated(character, clip, time) {
  const seat = character.clips.dine_a.seat_height
  return { character, x: 0, y: 0, z: 0, heading: 0, scale: 1, width: 1, motion: createMotion(clip, time), meal: { top: seat + TABLE } }
}
/** A joint, with the height above the table. */
function joint(p, name) {
  const bone = p.character.skeleton.names.indexOf(name)
  const at = new THREE.Vector3().setFromMatrixPosition(p.character.skeleton.rest[bone]).applyMatrix4(boneMatrix(p, bone))
  at.y -= p.meal.top
  return at
}

test('the hands of people at a table lie on it, and do not go through it or hang before it', () => {
  for (const c of adults) for (const clip of c.acts.dine) for (let k = 0; k < 24; k++) {
    const p = seated(c, clip, (k / 24) * c.clips[clip].duration)
    for (const side of ['L', 'R']) {
      const [wrist, knuckle] = [`${side}Hand`, `${side}Finger3`].map((name) => joint(p, name))
      const at = `${c.id} ${clip} ${side}: ${wrist.toArray().map((v) => v.toFixed(3))}`
      assert.ok(wrist.y > 0.025 && knuckle.y > 0.004, at)
      for (const tip of ['Finger12', 'Finger22', 'Finger32', 'Finger42', 'Finger02']) assert.ok(joint(p, side + tip).y > 0.004, `${at} ${tip} ${joint(p, side + tip).y.toFixed(3)}`)
      assert.ok(knuckle.z > EDGE && wrist.y < 0.07, at)
    }
  }
})

test('no arm goes through the edge of a table', () => {
  for (const c of adults) for (const clip of [...c.acts.dine, 'sip', 'bite', 'dine-explain']) for (let k = 0; k < 40; k++) {
    const p = seated(c, clip, (k / 40) * c.clips[clip].duration)
    for (const side of ['L', 'R']) {
      const [elbow, wrist] = [`${side}Forearm`, `${side}Hand`].map((name) => joint(p, name))
      for (const edge of [NEAR, 0.3, EDGE]) if (elbow.z < edge && wrist.z > edge) assert.ok(elbow.lerp(wrist, (edge - elbow.z) / (wrist.z - elbow.z)).y > 0.015, `${c.id} ${clip} ${side} ${k}: ${elbow.y.toFixed(3)}`)
    }
  }
})

test('the arm goes past the cup on its way to the fork', () => {
  for (const c of adults) for (let t = 0; t < BITE.duration - 0.05; t += 0.1) {
    const p = seated(c, 'bite', t)
    const [elbow, wrist] = ['RForearm', 'RHand'].map((name) => joint(p, name))
    for (let k = 0; k <= 10; k++) {
      const { x, y, z } = elbow.clone().lerp(wrist, k / 10)
      assert.ok(y > VESSEL.high + 0.05 || Math.hypot(x - PLACES.vessel[0], z - PLACES.vessel[1]) > VESSEL.wide + 0.035, `${c.id} at ${t.toFixed(1)}: ${[x, y, z].map((v) => v.toFixed(3))}`)
    }
  }
})

test('the hand reaches the cup and the fork on the table', () => {
  for (const c of adults) for (const [name, move, rest] of [['sip', SIP, CUP], ['bite', BITE, FORK]]) {
    const [there, held] = [seated(c, name, 0), seated(c, name, move.held[0] + 0.25)].map((p) => new THREE.Vector3().setFromMatrixPosition(thingAt(p, name, move, rest, new THREE.Matrix4())))
    assert.ok(there.distanceTo(held) < 0.02, `${c.id} ${name}: ${there.distanceTo(held)}`)
  }
})

test('the cup goes with the hand from the table to the mouth and back', () => {
  for (const c of adults) {
    const cupAt = (time) => {
      const p = seated(c, 'sip', time)
      const cup = thingAt(p, 'sip', SIP, CUP, new THREE.Matrix4())
      return { p, cup, foot: new THREE.Vector3().setFromMatrixPosition(cup), rim: new THREE.Vector3(0, VESSEL.high, 0).applyMatrix4(cup) }
    }
    const rest = cupAt(0).foot
    let last = rest
    for (let t = 0; t < SIP.duration - 0.05; t += 0.05) {
      const { p, foot } = cupAt(t)
      assert.ok(foot.distanceTo(last) < 0.09, `${c.id} jumps at ${t.toFixed(2)}: ${foot.distanceTo(last)}`)
      last = foot
      const isHeld = t > SIP.held[0] && t < SIP.held[1]
      if (!isHeld) assert.ok(foot.distanceTo(rest) < 1e-6)
      else {
        const knuckle = joint(p, 'RFinger3')
        knuckle.y += p.meal.top
        assert.ok(knuckle.distanceTo(foot) < 0.12, `${c.id} at ${t.toFixed(2)}: the hand is ${knuckle.distanceTo(foot)} away`)
      }
    }
    assert.ok(last.distanceTo(rest) < 1e-6)
    // The lips are 7 cm below the eyes.
    const { p, rim } = cupAt(2.8)
    const head = c.skeleton.names.indexOf('Head')
    const lips = new THREE.Vector3(0, c.eye - 0.07, c.skeleton.rest[head].elements[14] + 0.12).applyMatrix4(boneMatrix(p, head))
    assert.ok(Math.abs(rim.distanceTo(lips) - VESSEL.wide) < 0.015, `${c.id}: the rim is ${rim.distanceTo(lips)} from the lips`)
  }
})

test('people at a table mostly sit and talk, and take a sip or a bite every 15 to 40 s', () => {
  for (const c of adults) {
    const p = { ...seated(c, 'dine_a', 0), acts: { sit: 'sit', dine: 'dine_a' }, meal: mealOf(['cup', 'cake'], 0.8), company: null }
    const starts = []
    for (let t = 0; t < 1200; t += DT) {
      const { clip } = p.motion
      linger(p, 'dine', DT)
      advance(p.motion, c.clips, DT, 0)
      if (p.motion.clip !== clip && /^(sip|bite)$/.test(p.motion.clip)) starts.push([t, p.motion.clip])
      assert.notEqual(p.motion.clip, 'dine-explain')
      // The hand lets go before the next pose begins.
      if (/^(sip|bite)$/.test(p.motion.from) && p.motion.fade < 1) assert.ok(p.motion.fromTime >= { sip: SIP, bite: BITE }[p.motion.from].held[1] - DT)
    }
    const gaps = starts.slice(1).map(([t], i) => t - starts[i][0])
    assert.ok(gaps.every((gap) => gap > 14.5 && gap < 42), `${gaps.map((v) => v.toFixed(0))}`)
    assert.equal(new Set(starts.map(([, move]) => move)).size, 2)
  }
})

test('the guests of the cafes have their own things, which do not stand in each other', async () => {
  const people = await loadPeople()
  for (const room of ROOMS.filter(({ guests }) => guests.some(({ meal }) => meal))) {
    const cast = new Cast(people, rng(5))
    const all = peopleOf(room, 2, cast, wardrobeOf(people)).filter(({ meal }) => meal)
    assert.equal(all.length, room.guests.filter(({ meal }) => meal).length, room.name)
    const spots = all.flatMap((p) => p.meal.things.map(({ dish }) => {
      const [x, z] = dish ? PLACES.plate : PLACES.vessel
      const [s, c] = [Math.sin(p.heading), Math.cos(p.heading)]
      return { r: dish ? 0.095 : 0.074, at: [p.x + (x * p.width * c + z * s) * p.scale, p.z + (z * c - x * p.width * s) * p.scale] }
    }))
    for (const [i, a] of spots.entries()) for (const b of spots.slice(0, i)) assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > a.r + b.r, `${room.name} ${i}`)
    for (const { at, r } of spots) {
      const place = room.frame.local(...at)
      const table = room.furniture.find((piece) => /table/i.test(piece.kind) && Math.hypot(piece.at[0] - place[0], piece.at[1] - place[1]) < 0.6)
      const [u, v] = [place[0] - table.at[0], place[1] - table.at[1]]
      if (table.kind === 'table') assert.ok(Math.hypot(u, v) + r < (table.r ?? 0.36) + 0.01, `${room.name} ${place}`)
      else assert.ok(Math.max(Math.abs(u), Math.abs(v)) + r < (table.side ?? 0.66) / 2 + 0.01, `${room.name} ${place}`)
    }
    for (let k = 0; k < 60; k++) movePeople(all, DT, room.frame, { x: 0, z: 0, floor: 0 })
  }
})

test('two people at one table have each other as company', () => {
  const at = (x, heading) => ({ act: 'dine', x, y: 0, z: 0, heading })
  const [a, b, c] = [at(0, Math.PI / 2), at(1.3, -Math.PI / 2), at(2.2, Math.PI / 2)]
  seatTogether([a, b, c])
  assert.equal(a.company, b)
  assert.equal(b.company, a)
  assert.equal(c.company, null)
})
