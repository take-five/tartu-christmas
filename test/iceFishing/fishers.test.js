import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Fishers, WHO } from '../../src/iceFishing/Fishers.js'
import { RISE, SEATS } from '../../src/iceFishing/sheet.js'
import { SEAT } from '../../src/iceFishing/things.js'
import { rng } from '../../src/random.js'
import { loadPeople } from '../support/people.js'

const LEVEL = -7.7
const loaded = await loadPeople(...WHO.map(({ id }) => id), 'w1', 'c2')
const characters = new Map(loaded.map((c) => [c.id, c]))
const fishers = new Fishers(characters, new THREE.MeshBasicMaterial(), LEVEL, rng(3))
const ice = LEVEL + RISE

test('the fishers sit on their boxes with both feet on the ice', () => {
  for (let i = 0; i < 40; i++) {
    fishers.update(0.4)
    for (const wearer of fishers.outfit.wearers) {
      const at = (name) => wearer.joint(name).applyMatrix4(wearer.place)
      const hip = at('LThigh').y - ice - SEAT
      assert.ok(hip > 0.06 && hip < 0.13, `the hip is ${hip.toFixed(3)} m above the cushion`)
      for (const foot of ['LFoot', 'RFoot']) assert.ok(at(foot).y - ice > 0.05 && at(foot).y - ice < 0.14)
      for (const hand of ['LHand', 'RHand']) assert.ok(at(hand).y > at('LCalf').y, 'the hands are above the knees')
    }
  }
})

test('each rod ends above the hole of its person', () => {
  const tip = new THREE.Vector3()
  fishers.outfit.wearers.forEach((wearer, i) => {
    const [x, z] = SEATS[i].hole
    const grip = wearer.grip('R')
    tip.set(x, grip.y - 0.03, z).sub(grip).setLength(0.4).add(grip)
    assert.ok(Math.hypot(tip.x - x, tip.z - z) < 0.1, `the line of ${WHO[i].id} is ${Math.hypot(tip.x - x, tip.z - z).toFixed(2)} m beside the hole`)
  })
})

test('women and children do not get the clip, because nobody uses it', () => {
  assert.equal('fish' in characters.get('w1').clips, false)
  assert.equal('fish' in characters.get('c2').clips, false)
})
