import test from 'node:test'
import assert from 'node:assert/strict'
import { neighbours } from '../../src/people/strollers.js'
import { gapTo } from '../../src/people/crossings.js'
import { rng } from '../../src/random.js'
import { GROUPS } from '../../src/scenes/groups/groups.js'
import { KUUNI, KUUNI_NORTH, RUUTLI_TO_KUUNI } from '../../src/scenes/groups/places.js'
import { createMembers } from '../../src/scenes/members.js'
import { planRoute, reversed } from '../../src/scenes/planRoute.js'
import { WalkingGroup, stopsOf } from '../../src/scenes/WalkingGroup.js'
import { known } from './characters.js'
import { loadCentre } from './world.js'

const NOBODY = { x: 1e5, z: 1e5 }
const centre = loadCentre()
const { walk, free, covered, road, signals, traffic } = centre
for (const c of known.values()) for (const clip of Object.values(c.clips)) Object.assign(clip, { row: 0, frames: 30 })

const start = (group, ways, options) => new WalkingGroup({ ...group, members: createMembers(group, known, rng(9)) }, planRoute(ways, centre), { walk, random: rng(4), ...options })
const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

test('every way of every group is free of walls, stalls, benches and water, in both directions', () => {
  for (const group of GROUPS) for (const [i, way] of group.ways.entries()) for (const legs of group.isOneWay ? [way] : [way, reversed(way)]) {
    const walkers = start(group, legs)
    const dt = 0.1
    let steps = 0
    while (!walkers.isDone) {
      const before = walkers.members.map(({ x, z }) => ({ x, z }))
      walkers.update(dt, { player: NOBODY })
      const name = `${group.name} ${i}, ${walkers.s.toFixed(0)} m`
      assert.ok(++steps < 12000, `${name}: the group does not arrive`)
      walkers.members.forEach((p, k) => {
        assert.ok(between(p, before[k]) < 0.2, `${name}: person ${k} jumps`)
        if (steps % 4 === 0) assert.ok(free(p.x, p.z, p.y + 0.3), `${name}: person ${k} is in an obstacle at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`)
        for (const q of walkers.members.slice(k + 1)) assert.ok(between(p, q) > 0.38, `${name}: two people are ${between(p, q).toFixed(2)} m apart`)
        assert.ok(p.s > walkers.s - walkers.size - 5, `${name}: person ${k} is ${(walkers.s - p.s).toFixed(1)} m behind`)
      })
    }
  }
})

test('the carriers keep the length of the tree between them, also at corners', () => {
  const group = GROUPS.find(({ id }) => id === 'treeCarriers')
  for (const way of group.ways) {
    const walkers = start(group, way)
    let [low, high] = [9, 0]
    while (!walkers.isDone) {
      walkers.update(0.1, { player: NOBODY })
      const gap = between(...walkers.members)
      low = Math.min(low, gap)
      high = Math.max(high, gap)
    }
    assert.ok(low > 1.65 && high < 2.25, `${low} to ${high}`)
  }
})

test('the tree beside the carriers does not touch a wall, a stall or a rail', () => {
  const group = GROUPS.find(({ id }) => id === 'treeCarriers')
  for (const way of group.ways) for (const legs of [way, reversed(way)]) {
    const walkers = start(group, legs)
    while (!walkers.isDone) {
      walkers.update(0.1, { player: NOBODY })
      const [a, b] = walkers.members
      const size = between(a, b)
      const [dx, dz] = [(a.x - b.x) / size, (a.z - b.z) / size]
      // The outer side of the branches is half a metre to the right of the two people.
      for (const t of [0, 0.5, 1]) {
        const [x, z] = [b.x + dx * size * t - dz * 0.5, b.z + dz * size * t + dx * 0.5]
        assert.ok(centre.narrow(x, z, a.y + 0.7), `the tree is in an obstacle at ${x.toFixed(1)}, ${z.toFixed(1)}, ${walkers.s.toFixed()} m`)
      }
    }
  }
})

test('nobody stands on a street, and no car touches the group', () => {
  const group = GROUPS.find(({ id }) => id === 'treeCarriers')
  for (const seed of [0, 60, 130]) {
    const walkers = start(group, group.ways[0], { s: 120 })
    signals.clock = seed
    let still = 0
    for (let t = 0; t < 240 && !walkers.isDone; t += 0.1) {
      signals.clock += 0.1
      traffic.obstacles = walkers.members.map((p) => ({ x: p.x, z: p.z, r: 0.2, yields: !p.street }))
      traffic.claims = road.claimsOf(walkers.members)
      traffic.update(0.1, walkers.members[0].x, walkers.members[0].z)
      road.vehicles = traffic.cars
      walkers.update(0.1, { player: NOBODY, road, covered })
      for (const p of walkers.members) {
        assert.ok(!covered(p.x, p.z), `a car touches a person at ${t.toFixed(0)} s`)
        const isOn = walkers.line.crossings.some(({ crossing }) => gapTo(crossing, p.x, p.z) < -0.4)
        still = isOn && p.speed < 0.1 ? still + 0.1 : isOn ? still : 0
        assert.ok(still < 4, `a person stands on the street for ${still.toFixed(1)} s`)
      }
    }
    assert.ok(walkers.s > 175, `the group crossed the street, ${walkers.s}`)
  }
})

test('a group walks around the player and around other people, and does not push through them', () => {
  for (const id of ['folkDress', 'kindergarten', 'treeCarriers']) {
    const group = GROUPS.find((g) => g.id === id)
    const walkers = start(group, group.ways[0])
    walkers.s = 20
    walkers.place()
    const at = walkers.line.at(26)
    const player = { x: at.x + 0.2, z: at.z }
    const { x, z } = walkers.line.at(31)
    const others = [{ x, z, heading: 0 }]
    let nearest = 9
    for (let t = 0; t < 90 && walkers.s < 50; t += 1 / 30) {
      walkers.update(1 / 30, { player, near: neighbours([...others, ...walkers.bodies]) })
      nearest = Math.min(nearest, ...walkers.members.flatMap((p) => [between(p, player), between(p, others[0])]))
    }
    assert.ok(walkers.s >= 50, `${id} got only to ${walkers.s.toFixed(1)} m`)
    assert.ok(nearest > 0.42, `${id}: ${nearest.toFixed(2)} m`)
  }
})

test('two groups pass each other at the narrow way between the square and Küüni', () => {
  const legs = [RUUTLI_TO_KUUNI, { through: [KUUNI_NORTH, KUUNI] }]
  for (const [ids, x, z] of [[['folkDress', 'dogWalker'], 16, 9], [['folkDress', 'dogWalker'], 18, 16], [['folkDress', 'treeCarriers'], 14, -7], [['dogWalker', 'folkDress'], 16, 11], [['dogWalker', 'treeCarriers'], 16, 9]]) {
    const groups = ids.map((id, i) => {
      const walkers = start(GROUPS.find((g) => g.id === id), i ? reversed(legs) : legs)
      const away = (s) => between(walkers.line.at(s), { x, z })
      const steps = Array.from({ length: Math.floor(walkers.line.length * 2) }, (_, k) => k / 2)
      const meets = steps.reduce((a, b) => (away(b) < away(a) ? b : a))
      walkers.s = meets - 6
      walkers.place()
      return { walkers, goal: meets + 5 }
    })
    let nearest = 9
    let t = 0
    for (; t < 60 && groups.some(({ walkers, goal }) => walkers.s < goal); t += 0.1) {
      const near = neighbours(groups.flatMap(({ walkers }) => walkers.bodies))
      for (const { walkers } of groups) walkers.update(0.1, { player: NOBODY, near })
      const [one, other] = groups.map(({ walkers }) => walkers.members)
      nearest = Math.min(nearest, ...one.flatMap((p) => other.map((q) => between(p, q))))
      for (const p of [...one, ...other]) assert.ok(free(p.x, p.z, p.y + 0.3), `${ids}: a person is in an obstacle at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`)
    }
    assert.ok(t < 45, `${ids} at ${x}, ${z} block each other`)
    assert.ok(nearest > 0.38, `${ids}: ${nearest.toFixed(2)} m`)
  }
})

test('a group walks around a person who stands on the right side of the way', () => {
  const folkDress = GROUPS.find(({ id }) => id === 'folkDress')
  const walkers = start(folkDress, folkDress.ways[0])
  const at = walkers.line.at(50)
  const player = { x: at.x - at.dz * 0.8, z: at.z + at.dx * 0.8 }
  walkers.s = 45
  walkers.place()
  for (let t = 0; t < 40; t += 0.1) walkers.update(0.1, { player })
  assert.ok(walkers.s > 60, `the group is at ${walkers.s.toFixed(1)} m`)
})

test('a group passes a player who stands still at a narrow place', () => {
  // The middle of the way is 0.8 m wide for the first group, and the player stands in it.
  for (const [id, way, isBack, at, aside] of [['folkDress', 0, false, 66, 0], ['folkDress', 0, false, 86, 0.5], ['folkDress', 0, true, 442, -0.5], ['dogWalker', 2, false, 280, 0], ['dogWalker', 2, true, 84, 0]]) {
    const group = GROUPS.find((g) => g.id === id)
    const legs = group.ways[way]
    const walkers = start(group, isBack ? reversed(legs) : legs)
    const { x, z, dx, dz } = walkers.line.at(at)
    const player = { x: x - dz * aside, z: z + dx * aside }
    const name = `${id} at ${x.toFixed()}, ${z.toFixed()}`
    assert.ok(free(player.x, player.z, walkers.line.at(at).y + 0.3), `${name}: the player can not stand there`)
    walkers.s = at - 5
    walkers.place()
    let t = 0
    for (; t < 60 && walkers.s < at + walkers.size + 3; t += 0.1) {
      walkers.update(0.1, { player })
      for (const p of walkers.members) {
        assert.ok(between(p, player) > 0.37, `${name}: ${between(p, player).toFixed(2)} m from the player`)
        assert.ok(free(p.x, p.z, p.y + 0.3), `${name}: a person is in an obstacle`)
      }
    }
    assert.ok(t < 40, `${name}: the group is blocked`)
  }
})

test('people do not slide: the clip moves by the distance on the ground', () => {
  const group = GROUPS.find(({ id }) => id === 'students')
  const walkers = start(group, group.ways[0])
  for (let i = 0; i < 200; i++) walkers.update(1 / 30, { player: NOBODY })
  for (const p of walkers.members) {
    const from = { x: p.x, z: p.z, time: p.motion.time }
    walkers.update(1 / 30, { player: NOBODY })
    const { speed, duration } = p.character.clips[p.motion.clip]
    assert.ok(Math.abs(((p.motion.time - from.time + duration) % duration) * speed * p.scale - between(p, from)) < 1e-6)
    assert.ok(p.speed > 0.6, `${p.speed}`)
  }
})

test('streets that are nearer together than the length of the group are crossed at once', () => {
  const crossings = [{ from: 10, to: 14 }, { from: 17, to: 20 }, { from: 40, to: 44 }]
  assert.deepEqual(stopsOf(crossings, 3).map(({ from, to }) => [from, to]), [[10, 20], [40, 44]])
})
