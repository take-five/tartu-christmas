import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rng } from '../../src/random.js'
import { SCENES } from '../../src/scenes/groups/groups.js'
import { createMembers } from '../../src/scenes/members.js'
import { StandingGroup, stay } from '../../src/scenes/StandingGroup.js'
import { known } from './characters.js'

for (const c of known.values()) for (const clip of Object.values(c.clips)) Object.assign(clip, { row: 0, frames: 30 })

/** A scene on flat ground that looks along +z, with a player in front of it. The camera of the page only counts. */
function setUp(id, [x, z]) {
  const walker = { x, z, yaw: 0, pitch: 0, floor: 0, free: false, world: { city: { terrain: { walk: () => 0 } } } }
  const photos = { taken: [], held: false, hold: (isHeld) => { photos.held = isHeld }, take(options) {
    photos.held = false
    photos.taken.push(options)
    return new Promise((done) => { photos.close = done })
  } }
  const group = SCENES.find((g) => g.id === id)
  const scene = new StandingGroup({ ...group, members: createMembers(group, known, rng(3)) }, stay({ at: [0, 0], heading: 0 }, rng(4)), { walk: () => 0, random: rng(5), world: { walker, photos } })
  const pass = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) scene.update(1 / 30, { player: walker }) }
  return { scene, walker, photos, pass, group }
}
const settled = () => new Promise((done) => setTimeout(done))

test('Santa and the children look at the player, who steps beside the parent and gets one picture', async () => {
  const { scene, walker, photos, pass } = setUp('santa', [-2, 5])
  const [santa, child] = scene.members
  const [offer] = scene.offers
  assert.match(offer.text, /Santa/)
  offer.act()
  assert.equal(scene.offers.length, 0)
  pass(1)
  assert.equal(photos.taken.length, 0)
  pass(2)
  assert.equal(photos.taken.length, 1)
  assert.ok(Math.hypot(walker.x - santa.x, walker.z - santa.z) < 3)
  for (const p of [santa, child]) assert.ok(Math.abs(p.heading - Math.atan2(walker.x - p.x, walker.z - p.z)) < 0.05)
  assert.equal(santa.motion.clip, 'pose-sackWave')
  pass(5)
  assert.equal(photos.taken.length, 1)
  photos.close()
  await settled()
  pass(1)
  assert.equal(scene.offers.length, 1)
  assert.ok(Math.abs(santa.heading) < 0.01)
})

test('there is no offer behind the back of Santa', () => {
  assert.equal(setUp('santa', [0, -2]).scene.offers.length, 0)
})

test('the couple gives the phone to a player in front of them, looks at the picture and waves', async () => {
  const { scene, photos, pass } = setUp('couple', [0, 3])
  const [man, woman] = scene.members
  pass(1)
  assert.equal(man.motion.clip, 'pose-pairGive')
  assert.equal(woman.motion.clip, 'pose-paired')
  scene.offers[0].act()
  assert.ok(photos.held && man.isPhoneAway)
  assert.equal(photos.taken.length, 0)
  pass(1)
  assert.match(scene.offers[0].text, /take the picture/)
  scene.offers[0].act()
  assert.equal(photos.taken.length, 1)
  assert.equal(scene.offers.length, 0)
  photos.close()
  await settled()
  pass(1)
  assert.equal(man.motion.clip, 'pose-pairLook')
  assert.equal(woman.motion.clip, 'pose-pairedLook')
  assert.ok(!man.isPhoneAway)
  pass(6)
  assert.equal(man.motion.clip, 'pose-pairWave')
  assert.equal(woman.motion.clip, 'pose-paired')
  assert.equal(scene.offers.length, 0)
  pass(35)
  assert.equal(scene.offers.length, 1)
})

test('the couple gets the phone back without a picture when the player leaves', () => {
  for (const leave of [({ walker }) => { walker.z = 14 }, ({ walker }) => { walker.free = true }]) {
    const made = setUp('couple', [0, 3])
    made.pass(0.5)
    made.scene.offers[0].act()
    leave(made)
    made.pass(0.5)
    assert.equal(made.photos.held, false)
    assert.equal(made.photos.taken.length, 0)
    assert.equal(made.scene.members[0].isPhoneAway, false)
  }
})

test('the couple does not ask a player behind them or far away', () => {
  for (const at of [[0, -3], [0, 12]]) {
    const { scene, pass } = setUp('couple', at)
    pass(2)
    assert.equal(scene.offers.length, 0)
  }
})
