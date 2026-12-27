import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import * as THREE from 'three'
import { inside } from '../../src/geo/polygon.js'
import { ARRIVAL, BORDER, COLLIDERS, GLASS, HOUSES, LEANING_HOUSE, RINK, STALLS, TOWN_HALL, TREE, groundAt } from '../../src/globe/layout.js'

let Figurine
before(async () => {
  // The Walker listens to the page.
  Object.assign(globalThis, { addEventListener() {}, document: { addEventListener() {} } })
  ;({ Figurine } = await import('../../src/globe/Figurine.js'))
})

const visitor = () => {
  const walker = new Figurine(new THREE.PerspectiveCamera(), { addEventListener() {} })
  walker.show(ARRIVAL)
  return walker
}

/** Runs in one direction, away from the place at which the visitor looks when `yaw` is 0. */
function run(walker, yaw, seconds) {
  walker.yaw = yaw
  walker.held.add('KeyW').add('ShiftLeft')
  for (let k = 0; k < seconds * 60; k++) walker.update(1 / 60)
}

test('the visitor arrives on free ground', () => {
  const walker = visitor()
  const [x, z] = walker.pushed(walker.x, walker.z)
  assert.deepEqual([x, z], [walker.x, walker.z])
})

test('nobody can leave the island, in any direction', () => {
  for (let k = 0; k < 24; k++) {
    const walker = visitor()
    run(walker, (k / 24) * Math.PI * 2, 30)
    const r = Math.hypot(walker.x, walker.z)
    assert.ok(r <= BORDER + 1e-6, `${r} m from the middle`)
    assert.ok(Math.hypot(walker.x, walker.y - GLASS.y, walker.z) < GLASS.radius - 2, 'the eyes stay inside the glass')
  }
})

test('the page tells the visitor about the glass at the border only', () => {
  const walker = visitor()
  walker.update(1 / 60)
  assert.equal(walker.atEdge, false)
  run(walker, Math.PI, 10)
  assert.equal(walker.atEdge, true)
})

test('nobody walks through houses, stalls, the tree or the ice', () => {
  const rings = COLLIDERS.filter((c) => c.ring).map((c) => c.ring)
  assert.equal(rings.length, HOUSES.length + STALLS.length + 3)
  for (const goal of [TOWN_HALL, LEANING_HOUSE, TREE, RINK, ...HOUSES, ...STALLS]) {
    const walker = visitor()
    run(walker, Math.atan2(walker.x - goal.x, walker.z - goal.z), 25)
    assert.ok(!rings.some((ring) => inside(ring, walker.x, walker.z)), `inside the house at ${goal.x}, ${goal.z}`)
    assert.ok(Math.hypot(walker.x - RINK.x, walker.z - RINK.z) > RINK.radius)
    assert.ok(Math.hypot(walker.x - TREE.x, walker.z - TREE.z) > TREE.radius - 1.2)
  }
})

test('Space does not lift the visitor, because it shakes the globe', () => {
  const walker = visitor()
  walker.held.add('Space')
  for (let k = 0; k < 60; k++) walker.update(1 / 60)
  assert.equal(walker.free, false)
  assert.ok(Math.abs(walker.y - 1.68 - groundAt(walker.x, walker.z)) < 0.01)
})
