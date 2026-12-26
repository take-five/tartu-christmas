import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { TREE } from '../src/square/layout.js'
import { boughsOf } from '../src/square/tree.js'
import { twigsOn } from '../src/square/twigs.js'

const [x, foot, z] = [10, 2, -5]
const boughs = boughsOf(x, foot, z)
const twigs = twigsOn(boughs, foot)
const places = twigs.map((m) => new THREE.Vector3().setFromMatrixPosition(m))

test('twigs grow on the boughs that a person can reach, on all sides of the tree', () => {
  assert.ok(twigs.length > 3000 && twigs.length < 13000, `${twigs.length}`)
  assert.ok(places.every(({ y }) => y > foot + 0.25 && y < foot + 4.6))
  const sides = new Set(places.map((p) => Math.floor(((Math.atan2(p.z - z, p.x - x) + Math.PI) / Math.PI) * 8)))
  assert.ok(sides.size >= 16)
})

test('no twig reaches the eyes of a player who stands at the tree', () => {
  // The obstacle of the tree ends 0.4 m outside its radius, and the player has a radius of 0.28 m.
  const m = new THREE.Vector3()
  for (const twig of twigs) {
    m.set(0, -0.22, 1).applyMatrix4(twig)
    if (m.y > foot + 1.3 && m.y < foot + 2) assert.ok(Math.hypot(m.x - x, m.z - z) < TREE.radius + 0.4 + 0.28, `${Math.hypot(m.x - x, m.z - z)}`)
  }
})
