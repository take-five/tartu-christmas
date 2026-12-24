import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { rng } from '../../src/random.js'
import { snowballFight } from '../../src/scenes/groups/snowballFight.js'
import { createMembers } from '../../src/scenes/members.js'
import { StandingGroup, stay } from '../../src/scenes/StandingGroup.js'
import { CRUMBS, Flight } from '../../src/scenes/stories/Flight.js'
import { known } from './characters.js'

for (const c of known.values()) for (const clip of Object.values(c.clips)) Object.assign(clip, { row: 0, frames: 30 })
const DT = 1 / 60
const EYE = 1.68
const flat = () => 0

/** The fight on flat ground that looks along +z, and a player who looks along -z. `snow` counts what the page would show. */
function setUp([x, z], seed = 5) {
  const walker = { x, z, y: EYE, yaw: 0, free: false, seat: null }
  const snow = { marks: [], sounds: [], mark: (side) => snow.marks.push(side), sound: (at) => snow.sounds.push({ ...at }) }
  const scene = new StandingGroup({ ...snowballFight, members: createMembers(snowballFight, known, rng(3)) }, stay({ at: [0, 0], heading: 0 }, rng(4)), { walk: flat, random: rng(seed), world: { walker, snow } })
  let time = 0
  const pass = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      time += DT
      scene.update(DT, { player: walker })
      each(time)
    }
  }
  return { scene, walker, snow, pass, children: scene.members, story: scene.story }
}

test('a snowball flies in an arc to its target and breaks there', () => {
  const [from, to] = [new THREE.Vector3(0, 1.2, 0), new THREE.Vector3(5, 0.9, 2)]
  const flight = new Flight(from, to, { floor: flat, hits: (p) => p.distanceTo(to) < 0.15 })
  let [high, breaks, last] = [0, 0, from.clone()]
  for (let t = 0; t < 3 && flight.state !== 'gone'; t += DT) {
    if (flight.update(DT)) breaks++
    high = Math.max(high, flight.at.y)
    assert.ok(flight.at.distanceTo(last) < 0.25)
    last = flight.at.clone()
  }
  assert.equal(breaks, 1)
  assert.equal(flight.state, 'gone')
  assert.ok(flight.at.distanceTo(to) < 0.2)
  assert.ok(high > 1.5 && high < 3, `${high}`)
})

test('a ball that meets nobody breaks on the snow, and its crumbs stay above it and melt away', () => {
  const flight = new Flight(new THREE.Vector3(0, 1.2, 0), new THREE.Vector3(4, 0.9, 0), { floor: flat })
  while (flight.state === 'flies') flight.update(DT)
  assert.ok(flight.at.x > 4 && flight.at.x < 8 && flight.at.y < 0.05)
  const p = new THREE.Vector3()
  let size = 1
  while (flight.state === 'breaks') {
    for (let i = 0; i < CRUMBS; i++) {
      const now = flight.crumb(i, p)
      assert.ok(p.y >= 0 && p.distanceTo(flight.at) < 1.2)
      if (!i) assert.ok(now <= size)
      if (!i) size = now
    }
    flight.update(DT)
  }
  assert.ok(size < 0.1)
})

test('the children throw at each other, scoop snow before each throw, and never more than two are busy', () => {
  const { children, pass, story, snow } = setUp([0, 200])
  let thrown = 0
  const before = children.map(() => null)
  const acts = new Set()
  pass(60, () => {
    assert.ok(children.filter(({ act }) => act === 'scoops' || act === 'throws').length <= 2)
    children.forEach((child, i) => {
      acts.add(child.motion.clip)
      if (child.ball && child.ball !== before[i]) {
        thrown++
        assert.equal(child.motion.clip, 'throw')
        assert.equal(children.indexOf(child) < 2, children.indexOf(child.target) >= 2, 'they throw at the other team')
        // The ball leaves the hand in front of the child and above the shoulder.
        assert.ok(Math.hypot(child.ball.from.x - child.x, child.ball.from.z - child.z) < 0.6)
      }
      before[i] = child.ball
    })
  })
  assert.ok(thrown > 12 && thrown < 50, `${thrown}`)
  for (const clip of ['scoop', 'throw', 'duck']) assert.ok(acts.has(clip), clip)
  assert.ok(snow.sounds.length >= thrown - 2)
  assert.equal(story.met, 0)
  assert.deepEqual(snow.marks, [])
})

test('a child waves to a player who comes near, and only later throws a ball that leaves a mark', () => {
  const { pass, snow, children } = setUp([1, 7])
  let [waved, first] = [null, null]
  pass(30, (t) => {
    if (children.some(({ motion }) => motion.clip === 'pose-wave')) waved ??= t
    if (snow.marks.length) first ??= t
  })
  assert.ok(waved !== null && waved < 1.5)
  assert.ok(first > 4 && first < 20, `${first}`)
  assert.ok(snow.marks.every((side) => ['left', 'right'].includes(side)))
})

test('there is a long pause between two balls at the player', () => {
  for (const seed of [1, 2, 3]) {
    const { pass, walker, children } = setUp([1, 7], seed)
    const times = []
    let before = new Set()
    pass(240, (t) => {
      const now = new Set(children.filter(({ ball, target }) => ball && target === walker).map(({ ball }) => ball))
      for (const ball of now) if (!before.has(ball)) times.push(t)
      before = now
    })
    assert.ok(times.length >= 5 && times.length <= 13, `${times.length}`)
    times.slice(1).forEach((t, i) => assert.ok(t - times[i] > 14, `${(t - times[i]).toFixed(1)} s`))
  }
})

test('a player who walks aside is not met, and a player who has left or flies gets no ball', () => {
  const { pass, walker, snow, story, children } = setUp([1, 7])
  let isAside = false
  pass(60, () => {
    const isComing = children.some(({ ball, target }) => ball?.state === 'flies' && target === walker)
    if (isComing && !isAside) walker.x += 2.2 * (walker.x > 0 ? -1 : 1)
    isAside = isComing
  })
  assert.equal(story.met, 0)
  assert.deepEqual(snow.marks, [])
  for (const change of [{ free: true }, { seat: {} }, { z: 40 }]) {
    const other = setUp([1, 7])
    Object.assign(other.walker, change)
    other.pass(60, () => assert.ok(!other.children.some(({ target }) => target === other.walker)))
    assert.deepEqual(other.snow.marks, [])
  }
})

test('the player who leaves while a child scoops snow for them is not followed by the ball', () => {
  const { pass, walker, snow, children } = setUp([1, 7])
  let hasLeft = false
  pass(60, () => {
    if (hasLeft || !children.some(({ act, target }) => act === 'scoops' && target === walker)) return
    hasLeft = true
    walker.z = 60
  })
  assert.ok(hasLeft)
  assert.deepEqual(snow.marks, [])
  // The fight goes on.
  assert.ok(children.some(({ act }) => act !== 'rests') || snow.sounds.length > 5)
})

test('the player throws a ball at a child, who ducks, and has to wait a moment for the next one', () => {
  const { scene, walker, snow, pass, children } = setUp([1, 6])
  pass(0.1)
  assert.equal(scene.offers.length, 4)
  const [offer] = scene.offers
  assert.equal(offer.text, 'throw a snowball')
  const child = children.find(({ x, z }) => x === offer.x && z === offer.z)
  offer.act()
  assert.ok(child.got.from.distanceTo(new THREE.Vector3(walker.x, walker.y, walker.z)) < 0.8)
  assert.deepEqual(scene.offers, [])
  let ducks = false
  pass(1.3, () => { ducks ||= child.act === 'ducks' || child.act !== 'rests' })
  assert.ok(ducks)
  assert.ok(snow.sounds.some(({ x, z }) => Math.hypot(x - child.x, z - child.z) < 0.35))
  pass(1)
  assert.equal(scene.offers.length, 4)
})

test('the end of the scene takes away all balls', () => {
  const { pass, story, children } = setUp([1, 7])
  pass(12)
  story.end()
  for (const { ball, got, holds } of children) assert.ok(!ball && !got && !holds)
})
