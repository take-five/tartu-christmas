import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { rng } from '../../src/random.js'
import { dogWalker } from '../../src/scenes/groups/dogWalker.js'
import { WAYS } from '../../src/scenes/groups/ways.js'
import { createMembers } from '../../src/scenes/members.js'
import { planRoute, reversed } from '../../src/scenes/planRoute.js'
import { WalkingGroup } from '../../src/scenes/WalkingGroup.js'
import { known } from './characters.js'
import { loadCentre } from './world.js'

for (const c of known.values()) for (const clip of Object.values(c.clips)) Object.assign(clip, { row: 0, frames: 30 })
const centre = loadCentre()
const NOBODY = { x: 1e5, z: 1e5 }
const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const EYE = 1.68

/** The walk has begun on the first way, and the player stands `[right, ahead]` metres from the dog. */
function setUp([right, ahead] = [-1, 2], options = {}) {
  const members = createMembers(dogWalker, known, rng(3))
  const walker = { x: 1e5, z: 1e5, y: EYE, yaw: 0, pitch: 0, floor: 0, crouch: 0, free: false, seat: null, speed: { x: 0, z: 0 }, pushed: (x, z) => [x, z], world: { city: { terrain: { walk: centre.walk } } }, ...options }
  const group = new WalkingGroup({ ...dogWalker, members }, planRoute(WAYS.dogWalker[0], centre), { walk: centre.walk, random: rng(5), s: 12, world: { walker } })
  const [owner, dog] = members
  const pass = (seconds, each = () => {}) => { for (let t = 0; t < seconds; t += 1 / 30) { group.update(1 / 30, { player: walker }); each() } }
  pass(2)
  const [sin, cos] = [Math.sin(dog.heading), Math.cos(dog.heading)]
  Object.assign(walker, { x: dog.x + ahead * sin - right * cos, z: dog.z + ahead * cos + right * sin, floor: dog.y, y: dog.y + EYE })
  pass(1 / 30)
  return { group, owner, dog, walker, pass }
}

test('the nose and the tail of the dog do not go through walls, stalls, trees or the owner', () => {
  for (const way of WAYS.dogWalker) for (const legs of [way, reversed(way)]) {
    const members = createMembers(dogWalker, known, rng(3))
    const group = new WalkingGroup({ ...dogWalker, members }, planRoute(legs, centre), { walk: centre.walk, random: rng(5) })
    const [owner, dog] = members
    while (!group.isDone) {
      group.update(0.1, { player: NOBODY })
      for (const along of [0.25, 0, -0.25, -0.5, -0.65]) {
        const [x, z] = [dog.x + Math.sin(dog.heading) * along, dog.z + Math.cos(dog.heading) * along]
        assert.ok(centre.narrow(x, z, dog.y + 0.3), `${along} m from the fore feet: ${x.toFixed(1)}, ${z.toFixed(1)}`)
        assert.ok(between({ x, z }, owner) > 0.2, `the owner stands on the dog at ${group.s.toFixed()} m, ${between({ x, z }, owner).toFixed(2)} m`)
      }
    }
  }
})

test('the lead is long enough on the whole walk, also in corners', () => {
  const members = createMembers(dogWalker, known, rng(3))
  const group = new WalkingGroup({ ...dogWalker, members }, planRoute(WAYS.dogWalker[1], centre), { walk: centre.walk, random: rng(5) })
  let far = 0
  while (!group.isDone) {
    group.update(0.1, { player: NOBODY })
    far = Math.max(far, between(...members))
  }
  assert.ok(far < 1.75, `${far.toFixed(2)} m`)
})

test('the player pets the dog: both stop, the dog is happy, and then they walk on', () => {
  const { group, owner, dog, walker, pass } = setUp()
  const [offer] = group.offers
  assert.equal(offer.text, 'pet the dog')
  assert.ok(between(offer, walker) < offer.reach)
  const { x, z } = dog
  offer.act()
  assert.deepEqual(group.offers, [])
  pass(1.5)
  assert.ok(dog.animal.isPetted && walker.crouch > 0.4)
  assert.ok(between(walker, dog) > 0.5 && between(walker, dog) < 1.1)
  assert.equal(owner.motion.clip, 'idle-lead')
  // The view of the player goes to the dog.
  const [dx, dz] = [dog.x - walker.x, dog.z - walker.z]
  assert.ok(Math.abs(Math.atan2(-dx, -dz) - walker.yaw) < 0.4 && walker.pitch < -0.2)
  let nearest = 9
  pass(0.5, () => dog.animal.pose())
  pass(3, () => {
    dog.animal.pose()
    nearest = Math.min(nearest, dog.hand.at.distanceTo(dog.animal.point('head', [0, 0.66, -0.105], new THREE.Vector3())))
    assert.ok(dog.hand.at.y > dog.y + 0.45 && dog.hand.at.y < dog.y + 0.9, `${dog.hand.at.y - dog.y}`)
  })
  assert.ok(nearest < 0.03)
  assert.ok(between(dog, { x, z }) < 0.05)
  pass(4)
  assert.ok(!dog.animal.isPetted && !dog.hand)
  assert.equal(walker.crouch, 0)
  pass(3)
  assert.ok(between(dog, { x, z }) > 1.2, 'they walk on')
  assert.deepEqual(group.offers, [])
  pass(26)
  assert.equal(group.offers.length, 1)
})

test('a player who leaves in the middle gets the view back, and the walk goes on', () => {
  const ways = [({ walker }) => { walker.speed.x = 1.5 }, ({ walker }) => { walker.free = true }, ({ walker }) => { walker.x += 60 }, ({ group }) => { group.story.end() }]
  for (const [i, leave] of ways.entries()) for (const after of [0.4, 3]) {
    const made = setUp()
    const { group, dog, walker, pass } = made
    group.offers[0].act()
    pass(after)
    if (i === 0 && after < 1) continue
    const { x, z } = dog
    leave(made)
    pass(1)
    assert.equal(walker.crouch, 0)
    assert.ok(!dog.animal.isPetted && !dog.hand && !group.isHeld, `way ${i}`)
    pass(3)
    assert.ok(between(dog, { x, z }) > 1.5)
  }
})

test('there is no offer on a street, and nothing begins where the player has no room', () => {
  const { group, walker } = setUp()
  Object.defineProperty(group, 'isOnStreet', { get: () => true })
  assert.deepEqual(group.offers, [])
  const other = setUp([-1, 2], { pushed: (x, z) => [x + 1, z] })
  other.group.offers[0].act()
  other.pass(1)
  assert.ok(!other.group.isHeld && other.walker.crouch === 0)
  assert.equal(walker.crouch, 0)
})

test('the dog looks at a player who is near, and at nobody else', () => {
  const { dog, walker, pass } = setUp()
  assert.ok(dog.animal.watched)
  Object.assign(walker, NOBODY)
  pass(0.1)
  assert.equal(dog.animal.watched, null)
})
