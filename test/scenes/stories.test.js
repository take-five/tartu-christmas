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
