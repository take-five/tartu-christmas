import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rng } from '../../src/random.js'
import { SCENES } from '../../src/scenes/groups/groups.js'
import { Scenes } from '../../src/scenes/Scenes.js'
import { hear } from '../../src/sound/ear.js'
import { place } from '../../src/square/layout.js'
import { TRACTOR } from '../../src/tractor/size.js'
import { LENGTH, pointAt } from '../../src/tractor/route.js'
import { go, walkerIn } from '../support/walk.js'
import { known } from './characters.js'
import { loadCentre } from './world.js'

const centre = loadCentre()
for (const c of known.values()) for (const clip of Object.values(c.clips)) Object.assign(clip, { row: 0, frames: 30 })
const wardrobe = { start: () => ({ step: () => true, draw() {}, remove() {} }) }
const start = (id, at) => {
  const scenes = new Scenes({ groups: SCENES, paths: centre, characters: known, wardrobe, random: rng(3) })
  return { scenes, group: scenes.start(id, at).walkers }
}
const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const spotsOf = (id) => SCENES.find((group) => group.id === id).spots

test('the quartet stands on different steps and leaves both sides free for the way to the door', () => {
  const [{ at }] = spotsOf('brassQuartet')
  const { scenes, group } = start('brassQuartet', at)
  const heights = group.members.map(({ y }) => y - centre.city.terrain.walk(group.spot.x, group.spot.z, 1e3))
  assert.ok(Math.max(...heights) > 0.75 && Math.min(...heights) > 0.2 && new Set(heights.map((y) => y.toFixed(1))).size === 2, heights.map((y) => y.toFixed(2)).join())
  const walker = walkerIn(centre.city)
  const world = (right, ahead) => {
    const { x, z } = group.place([right, ahead])
    return [x, z]
  }
  for (const side of [-1, 1]) {
    const player = walker(...world(side * 5, -2.5), { collidersAround: () => scenes.colliders })
    const low = player.y
    assert.ok(go(player, ...world(side * 1.95, -3.05), 12), `the player does not get to the landing from side ${side}`)
    player.held.clear()
    for (let k = 0; k < 90; k++) player.update(1 / 60)
    assert.ok(player.y - low > 0.7, `${player.y - low} m up`)
  }
})

test('the player does not walk through the quartet', () => {
  const [{ at }] = spotsOf('brassQuartet')
  const { scenes, group } = start('brassQuartet', at)
  const from = group.place([0.35, 2])
  const player = walkerIn(centre.city)(from.x, from.z, { collidersAround: () => scenes.colliders })
  const to = group.place([0.35, -4])
  assert.ok(!go(player, to.x, to.z, 6))
})

test('the tractor passes the musician and the open case', () => {
  const way = Array.from({ length: Math.floor(LENGTH / 0.5) }, (_, i) => pointAt(i * 0.5))
  for (const { at } of spotsOf('musician')) {
    const { group } = start('musician', at)
    for (const thing of group.bodies) {
      const away = Math.min(...way.map((p) => between(p, thing)))
      assert.ok(away > TRACTOR.width / 2 + 0.6, `${away.toFixed(2)} m from the way of the tractor`)
    }
  }
})

test('nobody hears a scene in the market or two scenes at one place', () => {
  const market = place(63, 0)
  const concerts = ['brassQuartet', 'musician'].flatMap((id) => spotsOf(id).map(({ at }) => ({ id, concert: start(id, at).group.story.concert })))
  for (const { concert } of concerts) assert.equal(hear({ x: market[0], y: 1.7, z: market[1], yaw: 0 }, concert).gain, 0)
  const [{ concert: brass }, ...violins] = concerts
  for (const { concert } of violins) assert.ok(between(brass, concert) > brass.reach + concert.reach)
})
