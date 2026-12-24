import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rng } from '../../src/random.js'
import { SCENES } from '../../src/scenes/groups/groups.js'
import { createMembers } from '../../src/scenes/members.js'
import { StandingGroup, stay } from '../../src/scenes/StandingGroup.js'
import { known } from './characters.js'

for (const c of known.values()) for (const clip of Object.values(c.clips)) Object.assign(clip, { row: 0, frames: 30 })

/** A scene on flat ground that looks along +z, and a player at [x, z]. */
function setUp(id, [x, z], { quiet = () => Infinity, lasts } = {}) {
  const walker = { x, y: 1.68, z, yaw: 0, pitch: 0, floor: 0, free: false }
  const group = SCENES.find((g) => g.id === id)
  const scene = new StandingGroup({ ...group, members: createMembers(group, known, rng(3)) }, stay({ at: [0, 0], heading: 0 }, rng(4), lasts), { walk: () => 0, random: rng(5), world: { walker, quiet } })
  const pass = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      scene.update(1 / 30, { player: walker })
      each()
    }
  }
  return { scene, walker, pass, story: scene.story, concert: scene.story.concert }
}

test('the player drops a coin into the case, and the musician nods after it has fallen', () => {
  const { scene, pass, concert } = setUp('musician', [0.4, 2.6])
  const [musician] = scene.members
  pass(8)
  assert.ok(concert.at > 0)
  assert.equal(musician.motion.clip, 'pose-violin')
  const [offer] = scene.offers
  assert.match(offer.text, /coin/)
  offer.act()
  // The coin starts at the player and falls into the case, and nobody can drop a second one.
  assert.ok(Math.hypot(musician.coin.x - 0.4, musician.coin.z - 2.6) < 0.5 && musician.coin.y > 1)
  const heights = []
  pass(0.5, () => {
    assert.equal(scene.offers.length, 0)
    assert.equal(musician.coins, 0)
    assert.notEqual(musician.motion.clip, 'pose-violinNod')
    heights.push(musician.coin.y)
  })
  assert.ok(heights.at(-1) < heights[0])
  const clips = new Set()
  pass(1.2, () => clips.add(musician.motion.clip))
  assert.equal(musician.coin, null)
  assert.equal(musician.coins, 1)
  assert.ok(clips.has('pose-violinNod'))
  pass(4)
  assert.equal(musician.motion.clip, 'pose-violin')
  assert.equal(scene.offers.length, 1)
  assert.equal(musician.coins, 1)
})

test('two calls of the same offer drop one coin', () => {
  const { scene, pass } = setUp('musician', [0.4, 2.6])
  pass(1)
  const [offer] = scene.offers
  offer.act()
  pass(0.2)
  const { x, y, z } = scene.members[0].coin
  offer.act()
  assert.deepEqual([scene.members[0].coin.x, scene.members[0].coin.y, scene.members[0].coin.z], [x, y, z])
  pass(5)
  assert.equal(scene.members[0].coins, 1)
})

test('a coin of a player who leaves still falls into the case, and a scene that ends has no coin in the air', () => {
  const left = setUp('musician', [0.4, 2.6])
  left.pass(1)
  left.scene.offers[0].act()
  Object.assign(left.walker, { x: 40, z: 60 })
  left.pass(3)
  assert.deepEqual([left.scene.members[0].coin, left.scene.members[0].coins], [null, 1])

  const ended = setUp('musician', [0.4, 2.6])
  ended.pass(1)
  ended.scene.offers[0].act()
  ended.story.end()
  assert.deepEqual([ended.scene.members[0].coin, ended.scene.members[0].coins, ended.concert.at], [null, 0, null])
})

test('there is no offer behind the musician or far away', () => {
  for (const at of [[0, -2], [0, 9]]) {
    const { scene, pass, walker } = setUp('musician', at)
    pass(3)
    const near = scene.offers.filter(({ x, z, reach }) => Math.hypot(x - walker.x, z - walker.z) < reach)
    assert.equal(near.length, 0)
  }
})

test('the musician rests in the pauses, also when a coin falls then', () => {
  const { scene, pass, concert } = setUp('musician', [0.4, 2.6])
  const [musician] = scene.members
  pass(1)
  assert.equal(concert.at, null)
  assert.equal(musician.motion.clip, 'pose-violinRest')
  scene.offers[0].act()
  const clips = new Set()
  pass(2.2, () => clips.add(musician.motion.clip))
  assert.ok(clips.has('pose-violinRestNod') && !clips.has('pose-violinNod'))
})

test('each note moves the bow the other way', () => {
  const { scene, pass, concert } = setUp('musician', [0, 5])
  const [musician] = scene.members
  pass(8)
  const strokes = new Map()
  pass(10, () => {
    const { index, share, gap } = concert.note
    const { time, clip } = musician.motion
    assert.equal(clip, 'pose-violin')
    if (gap > 0.15 && share > 0.2 && share < 0.8) strokes.set(index, [...(strokes.get(index) ?? []), time])
  })
  const ways = [...strokes].filter(([, times]) => times.length > 1).map(([index, times]) => (index % 2 ? 1 : -1) * Math.sign(times.at(-1) - times[0]))
  assert.ok(ways.length > 15, `${ways.length}`)
  assert.equal(new Set(ways).size, 1)
})

test('the choir sings with the conductor, and rests after the song', () => {
  const { scene, pass, concert } = setUp('choir', [0, 8], { lasts: 400 })
  const [conductor, ...singers] = scene.members
  assert.ok(scene.members.length >= 10 && scene.members.length <= 14)
  while (concert.at === null) pass(0.1)
  pass(3)
  assert.equal(conductor.motion.clip, 'pose-conduct')
  assert.ok(Math.abs(Math.abs(conductor.heading) - Math.PI) < 0.1)
  const together = []
  pass(20, () => {
    for (const p of singers) assert.match(p.motion.clip, /^pose-sing(Up)?$/)
    together.push(new Set(singers.map(({ motion }) => `${motion.clip} ${motion.time.toFixed(1)}`)).size)
    assert.ok(singers.every(({ mouth }) => mouth >= 0 && mouth <= 1))
  })
  assert.ok(Math.min(...together) > singers.length / 2, 'too many singers move in the same way')
  pass(concert.seconds)
  assert.equal(concert.at, null)
  pass(1)
  for (const p of singers) assert.deepEqual([p.motion.clip, p.mouth], ['pose-singRest', 0])
  assert.notEqual(conductor.motion.clip, 'pose-conduct')
})

test('the bell does not ring over the first notes of the choir', () => {
  let left = 12
  const { scene, pass, concert } = setUp('choir', [0, 8], { quiet: () => Math.max(0, left), lasts: 400 })
  pass(60)
  assert.equal(concert.at, null)
  left = 200
  pass(0.2)
  assert.ok(concert.at !== null)
  assert.ok(scene.members.length)
})

test('a scene ends after its song and not in the middle of it, and begins no other one then', () => {
  for (const id of ['choir', 'musician']) {
    const { scene, pass, concert } = setUp(id, [0, 8], { lasts: 40 })
    pass(45)
    assert.ok(concert.at !== null && !scene.isDone, id)
    pass(concert.seconds)
    assert.equal(concert.at, null, id)
    assert.ok(scene.isDone, id)
    pass(120, () => assert.equal(concert.at, null))
  }
})
