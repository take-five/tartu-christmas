import test from 'node:test'
import assert from 'node:assert/strict'
import { rng } from '../../src/random.js'
import { liftCover } from '../../src/render/loading.js'
import { MOST, Scenes } from '../../src/scenes/Scenes.js'
import { SCENES } from '../../src/scenes/groups/groups.js'
import { known } from './characters.js'
import { loadCentre } from './world.js'

const centre = loadCentre()
for (const c of known.values()) for (const clip of Object.values(c.clips)) Object.assign(clip, { row: 0, frames: 30 })
const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

/** Counts the clothes that are in use. They need three steps. */
function createWardrobe() {
  const used = new Set()
  return { used, start(group) {
    let steps = 0
    const own = { step: () => ++steps >= 3, draw() {}, remove: () => used.delete(own), group }
    used.add(own)
    return own
  } }
}

const create = (seed, options) => {
  const wardrobe = createWardrobe()
  return { wardrobe, scenes: new Scenes({ groups: SCENES, paths: centre, characters: known, wardrobe, random: rng(seed), ...options }) }
}
/** A player who looks along +x sees 62 degrees and a little more. */
const looks = (player) => (x, y, z) => Math.abs(Math.atan2(z - player.z, x - player.x)) < 0.75

const history = (seed) => {
  const { scenes } = create(seed)
  const seen = []
  const player = { x: 30, z: -10 }
  for (let t = 0; t < 1500; t += 0.25) {
    scenes.update(0.25, player, { sees: looks(player) })
    for (const { group, route } of scenes.active) if (!seen.some((s) => s.route === route)) seen.push({ id: group.id, route, from: `${route.points[0].x.toFixed()},${route.points[0].z.toFixed()}` })
  }
  return seen.map(({ id, from }) => `${id} ${from}`)
}

test('three or four different scenes take place at a time, and all of them come during a walk', () => {
  const { scenes } = create(3)
  const player = { x: 30, z: -10 }
  const met = new Set()
  let most = 0
  for (let t = 0; t < 1800; t += 0.25) {
    scenes.update(0.25, player, { sees: looks(player) })
    scenes.active.forEach(({ group }) => met.add(group.id))
    const ids = scenes.active.filter(({ group }) => !group.isAlways).map(({ group }) => group.id)
    most = Math.max(most, ids.length)
    assert.ok(ids.length <= MOST && new Set(ids).size === ids.length, ids.join())
    const spots = scenes.active.flatMap(({ route }) => route.spot ?? [])
    for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) assert.ok(between(a, b) > 10, 'two scenes stand at one place')
    if (t === 5) assert.ok(ids.length >= 3, ids.join())
  }
  assert.equal(met.size, SCENES.filter(({ isCalled }) => !isCalled).length)
  assert.equal(most, MOST)
})

test('Santa stands at the same place of the square during the whole visit', () => {
  const [spot] = SCENES.find(({ id }) => id === 'santa').spots
  for (const seed of [1, 2, 3, 4, 5]) {
    const { scenes } = create(seed)
    const player = { x: 113, z: -45 }
    let first = null
    for (let t = 0; t < 1200; t += 0.25) {
      scenes.update(0.25, player, { sees: () => true, isNew: t === 0 })
      if (t < 1) continue
      const at = scenes.active.filter(({ group }) => group.id === 'santa')
      assert.equal(at.length, 1)
      const [santa] = at[0].walkers?.members ?? []
      assert.ok(santa, `nobody at ${t} s`)
      first ??= santa
      assert.equal(santa, first)
      assert.ok(between(santa, { x: spot.at[0], z: spot.at[1] }) < 0.01)
    }
  }
})

test('a second walk differs from the first one', () => {
  assert.notDeepEqual(history(1).slice(0, 5), history(2).slice(0, 5))
})

test('nobody appears or disappears in view of the player', () => {
  let changes = 0
  for (const seed of [1, 2, 3, 4]) {
    const { scenes } = create(seed)
    const player = { x: 30, z: -10 }
    let before = new Map()
    for (let t = 0; t < 1200; t += 0.1) {
      // The player walks up and down the square, and later to Küüni.
      player.x = 30 + 50 * Math.sin(t / 50)
      player.z = -10 + (t > 500 ? Math.min(150, (t - 500) * 0.8) : 0)
      scenes.update(0.1, player, { sees: looks(player) })
      const now = new Map(scenes.people.map((p) => [p, { x: p.x, y: p.y, z: p.z }]))
      const check = (p, what) => {
        changes++
        assert.ok(between(p, player) > 152 || (between(p, player) > 27 && !looks(player)(p.x, p.y, p.z)), `somebody ${what} ${between(p, player).toFixed()} m away at ${t.toFixed()} s`)
      }
      for (const [p, at] of now) if (!before.has(p)) check(at, 'appears')
      for (const [p, at] of before) if (!now.has(p)) check(at, 'disappears')
      before = now
    }
  }
  assert.ok(changes > 40, `${changes}`)
})

test('the children go home early, so their scene does not start in the evening', () => {
  const { scenes } = create(5, { hour: () => 18 })
  const player = { x: 30, z: -10 }
  for (let t = 0; t < 900; t += 0.5) {
    scenes.update(0.5, player, { sees: looks(player) })
    assert.ok(!scenes.active.some(({ group }) => group.id === 'kindergarten'))
  }
  assert.ok(scenes.active.length >= 2)
})

test('scenes far from the player have no people and no clothes, and nothing happens outside the centre', () => {
  const { scenes, wardrobe } = create(6)
  const player = { x: 30, z: -10 }
  const all = { sees: () => false }
  for (let t = 0; t < 120; t += 0.25) scenes.update(0.25, player, all)
  assert.ok(scenes.people.length > 0)
  for (const { walkers, clothes } of scenes.active) if (walkers) assert.ok(clothes)
  Object.assign(player, { x: 3000, z: 0 })
  scenes.update(0.25, player, all)
  assert.equal(scenes.people.length, 0)
  Object.assign(player, { x: 500, z: 500 })
  for (let t = 0; t < 10; t += 0.25) scenes.update(0.25, player, all)
  assert.equal(scenes.people.length, 0)
  assert.equal(wardrobe.used.size, 0)
})

test('a named scene starts at a place at once', () => {
  const { scenes } = create(7)
  const { walkers } = scenes.start('students', [-120, -100])
  assert.ok(between(walkers.members[0], { x: -120, z: -100 }) < 12)
  assert.equal(scenes.people.length, 5)
  scenes.start('students', [-120, -100])
  assert.equal(scenes.active.length, 1)
  assert.throws(() => scenes.start('carnival'), /There is no scene "carnival"/)
})

test('people appear in sight only at the moment when the player has come to a place at once', () => {
  for (const isNew of [false, true]) {
    const { scenes } = create(7)
    const player = { x: 107, z: -45 }
    for (let t = 0; t < 1; t += 1 / 30) scenes.update(1 / 30, player, { sees: () => true, isNew: isNew && t === 0 })
    const near = scenes.people.filter((p) => between(p, player) < 150)
    assert.equal(near.length > 0, isNew)
  }
})

test('a player on Toome hill meets the snowball fight there, and not more scenes than in other places', () => {
  let shown = 0
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { scenes } = create(seed)
    const player = { x: 30, z: -10 }
    const pass = (seconds, sees) => { for (let t = 0; t < seconds; t += 0.25) scenes.update(0.25, player, { sees }) }
    pass(60, looks(player))
    Object.assign(player, { x: -340, z: 30 })
    pass(150, () => false)
    if (scenes.active.some(({ group, walkers }) => group.id === 'snowballFight' && walkers)) shown++
    assert.ok(scenes.active.filter(({ group }) => !group.isAlways).length <= MOST)
  }
  assert.ok(shown >= 5, `${shown} of 6 visits`)
})

test('a player who stands on a spot of the fight sees it begin at another spot', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { scenes } = create(seed)
    const player = { x: -340, z: 200 }
    for (let t = 0; t < 60; t += 0.25) scenes.update(0.25, player, { sees: () => false })
    scenes.clear()
    Object.assign(player, { x: -342, z: -11 })
    for (let t = 0; t < 150; t += 0.25) scenes.update(0.25, player, { sees: () => false })
    const fight = scenes.active.find(({ group }) => group.id === 'snowballFight')
    assert.ok(fight?.walkers, `visit ${seed}: ${scenes.active.map(({ group }) => group.id)}`)
  }
})

test('a scene that stands starts at the nearest of its spots, or at a place without one', () => {
  const { scenes } = create(7)
  const { spots } = SCENES.find(({ id }) => id === 'santa')
  const [x, z] = spots[0].at
  const { walkers } = scenes.start('santa', [x + 9, z])
  assert.ok(between(walkers.members[0], { x, z }) < 0.01)
  assert.equal(scenes.colliders.length, walkers.members.length)
  assert.ok(between(scenes.start('santa', [-120, -100]).walkers.members[0], { x: -120, z: -100 }) < 0.01)
})

test('a group that others block for a long time leaves when the player does not see it', () => {
  for (const isSeen of [true, false]) {
    const { scenes } = create(7)
    const player = { x: 30, z: -10 }
    scenes.update(0.1, player, { sees: () => false })
    const { walkers, route } = scenes.start('students', [-36, -100])
    // A row of people that leaves no room.
    const [p] = walkers.members
    const others = Array.from({ length: 41 }, (_, i) => ({ x: p.x + Math.sin(p.heading) * 2 + Math.cos(p.heading) * (i - 20) * 0.4, z: p.z + Math.cos(p.heading) * 2 - Math.sin(p.heading) * (i - 20) * 0.4, heading: 0 }))
    player.x = p.x - Math.sin(p.heading) * 40
    player.z = p.z - Math.cos(p.heading) * 40
    let left = null
    for (let t = 0; t < 90 && left === null; t += 0.1) {
      scenes.update(0.1, player, { sees: () => isSeen, others })
      if (!scenes.active.some((scene) => scene.route === route)) left = t
    }
    if (isSeen) assert.equal(left, null)
    else assert.ok(left > 40, `left after ${left} s`)
  }
})

// The last test, because the cover does not come back.
test('all clothes near the player are ready before the cover goes, and later a frame at a new place makes none', () => {
  const player = { x: 30, z: -10 }
  const all = { sees: () => true, isNew: true }
  const near = (scenes) => scenes.active.filter(({ clothes }) => clothes)
  const { scenes } = create(6)
  scenes.update(0.016, player, all)
  assert.ok(near(scenes).length > 0 && near(scenes).every(({ isDressed }) => isDressed))
  liftCover()
  const later = create(6).scenes
  later.update(0.016, { x: 400, z: -10 }, all)
  later.update(0.016, player, all)
  assert.ok(near(later).length > 0 && near(later).every(({ isDressed }) => !isDressed))
})

test('the clothes at a new place wait for its people and cars, and nobody misses the moment to appear', () => {
  const player = { x: 30, z: -10 }
  const { scenes } = create(6)
  const around = { sees: () => true }
  const near = () => scenes.active.filter(({ clothes }) => clothes)
  scenes.update(0.016, { x: 400, z: -10 }, around)
  for (let i = 0; i < 120; i++) scenes.update(0.016, player, { ...around, isNew: i === 0, isBusy: true })
  assert.ok(near().length > 0 && near().every(({ isDressed, walkers }) => !isDressed && !walkers))
  for (let i = 0; i < 40; i++) scenes.update(0.016, player, around)
  assert.ok(scenes.active.some(({ group, walkers }) => group.isAlways && walkers))
})

test('no scene begins where the town is still, and those that are there do not move', () => {
  let isStill = true
  const { scenes } = create(3, { isStill: () => isStill })
  const player = { x: 30, z: -10 }
  const run = (seconds) => { for (let t = 0; t < seconds; t += 0.25) scenes.update(0.25, player, { sees: () => false, isNew: true }) }
  run(120)
  assert.deepEqual(scenes.active, [])
  isStill = false
  run(60)
  assert.ok(scenes.people.length)
  isStill = true
  const places = () => scenes.people.map(({ x, z, motion }) => [x, z, motion.time])
  const before = places()
  run(30)
  assert.deepEqual(places(), before)
})
