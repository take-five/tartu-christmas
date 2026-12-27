import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { LightField } from '../../../src/light/LightField.js'
import { Pair, roomAhead, wayAt } from '../../../src/globe/felt/heroes/Pair.js'
import { Snowman } from '../../../src/globe/felt/heroes/Snowman.js'
import { GREETING, Manners, NECK, isClear, lookAt } from '../../../src/globe/felt/heroes/watch.js'
import { SNOWMAN } from '../../../src/globe/square/plan.js'
import { FOUNTAIN, RINK, place } from '../../../src/square/layout.js'

const open = () => true
/** A wall across the way at x = 2 that is 1 m high. */
const wall = (x, z, y) => Math.abs(x - 2) > 0.2 || y > 1
const snowman = { at: [0, 0.5, 0], heading: Math.PI / 2 }

test('a snowman sees a player only if nothing is between them', () => {
  assert.ok(isClear([0, 0.5, 0], [6, 0.5, 0], open))
  assert.ok(!isClear([0, 0.5, 0], [6, 0.5, 0], wall))
  assert.ok(isClear([0, 1.5, 0], [6, 1.7, 0], wall), 'he can look over a low wall')
  assert.equal(lookAt(snowman, [6, 0.5, 0], wall), null)
  assert.ok(Math.abs(lookAt(snowman, [6, 0.5, 0], open)) < 1e-9)
})

test('his head turns to both sides, but not to the back and not to somebody far away', () => {
  assert.ok(lookAt(snowman, [3, 0.5, 3], open) < 0)
  assert.ok(lookAt(snowman, [3, 0.5, -3], open) > 0)
  assert.equal(lookAt(snowman, [-5, 0.5, 0.5], open), null)
  assert.equal(lookAt(snowman, [40, 0.5, 0], open), null)
})

test('he tips his hat once for a visit, and only for somebody he sees', () => {
  const manners = new Manners()
  const greetings = (seconds, far, sees) => {
    let count = 0
    for (let t = 0; t < seconds; t += 0.05) {
      const before = manners.age
      manners.update(0.05, far, sees)
      if (manners.age < before) count++
    }
    return count
  }
  assert.equal(greetings(5, 2, false), 0)
  assert.equal(greetings(5, 5, true), 0)
  assert.equal(greetings(20, 2, true), 1)
  assert.deepEqual(manners.pose, { hand: 0, lift: 0, bow: 0 })
  assert.equal(greetings(1, 9, true), 0)
  assert.equal(greetings(GREETING / 2, 2, true), 1)
  assert.ok(manners.pose.lift > 0.9 && manners.pose.hand > 0.9)
})

test('the snowman of the square turns his head to the player and lifts his hat', () => {
  const [x, z] = place(SNOWMAN.u, SNOWMAN.v)
  const city = { terrain: { ground: () => 0, water: () => false, bed: () => 0, level: -5 }, buildingLookup: { near: () => [] } }
  const him = new Snowman({ scene: new THREE.Scene(), field: new LightField(), city, lists: () => [] })
  him.isOpen = open
  const hat = () => new THREE.Vector3().setFromMatrixPosition(him.puppet.bones.Hat.matrixWorld).y
  const before = hat()
  const a = him.heading + 0.9
  let highest = 0
  for (let t = 0; t < 2; t += 1 / 30) {
    him.update(1 / 30, { x: x + Math.sin(a) * 2.5, y: 1.6, z: z + Math.cos(a) * 2.5 })
    highest = Math.max(highest, hat())
  }
  assert.ok(Math.abs(him.turn - 0.9) < 0.05 && him.turn < NECK)
  assert.ok(highest > before + 0.15)
})

test('the pair stays on the ice between the fountain and the boards, with all joints in reach', () => {
  for (let a = 0; a < 7; a += 0.1) assert.ok(wayAt(a) > FOUNTAIN.radius + 1.4 && wayAt(a) < RINK.rv, `${a}`)
  const pair = new Pair({ scene: new THREE.Scene(), field: new LightField(), ice: 0 })
  const at = (name) => new THREE.Vector3().setFromMatrixPosition(pair.puppet.bones[name].matrixWorld)
  const player = pair.at.clone()
  const start = pair.angle
  for (let i = 0; i < 60 * 30; i++) {
    pair.update(1 / 30, player)
    for (const { u, v } of pair.bodies) {
      assert.ok(Math.hypot(u, v) > FOUNTAIN.radius + 0.4)
      assert.ok(Math.hypot(u / (RINK.ru - 0.4), v / (RINK.rv - 0.4)) < 1)
    }
    if (i % 10) continue
    for (const { elements } of Object.values(pair.puppet.bones).map((b) => b.matrixWorld)) assert.ok(elements.every(Number.isFinite))
    // The two hold hands or are near enough to do so, and the blades are not in the ice.
    assert.ok(at('hisPelvis').distanceTo(at('herPelvis')) < 1.4)
    for (const foot of ['hisLFoot', 'hisRFoot', 'herLFoot', 'herRFoot']) assert.ok(at(foot).y > 0.08, `${foot} at ${i}`)
  }
  assert.ok(pair.angle > start + 1)
})

test('the pair slows down behind somebody and not for people beside it', () => {
  const ahead = { x: 1, z: 0 }
  assert.equal(roomAhead(0, 0, ahead, [{ u: 1.2, v: 0 }]), 0)
  assert.equal(roomAhead(0, 0, ahead, [{ u: 1.2, v: 2 }, { u: -1, v: 0 }, { u: 9, v: 0 }]), 1)
  const some = roomAhead(0, 0, ahead, [{ u: 2.4, v: 0.3 }])
  assert.ok(some > 0 && some < 1)
})
