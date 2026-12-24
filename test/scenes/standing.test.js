import test from 'node:test'
import assert from 'node:assert/strict'
import { Cast } from '../../src/people/cast.js'
import { Crowd, STANDERS } from '../../src/people/crowd.js'
import { KERB } from '../../src/people/network.js'
import { distanceToSegment } from '../../src/geo/polygon.js'
import { rng } from '../../src/random.js'
import { GROUPS, STANDING } from '../../src/scenes/groups/groups.js'
import { createMembers } from '../../src/scenes/members.js'
import { planRoute } from '../../src/scenes/planRoute.js'
import { StandingGroup, stay } from '../../src/scenes/StandingGroup.js'
import { clearOf } from '../../src/people/obstacles.js'
import { place } from '../../src/square/layout.js'
import { squareColliders } from '../support/square.js'
import { known } from './characters.js'
import { loadCentre } from './world.js'

const centre = loadCentre()
for (const c of known.values()) for (const clip of Object.values(c.clips)) Object.assign(clip, { row: 0, frames: 30 })
const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const { colliders, vendors, ice } = squareColliders(centre.city)
const onSquare = clearOf(colliders, 0.28)

const stand = (group, spot, options) => new (group.Actors ?? StandingGroup)({ ...group, members: createMembers(group, known, rng(3)) }, stay(spot, rng(4)), { walk: centre.walk, random: rng(5), ...options })
const everywhere = STANDING.flatMap((group) => group.spots.map((spot, i) => ({ group, spot, name: `${group.name} ${i}` })))

test('nobody of a standing scene is in an obstacle, on a street, or in another person', () => {
  const streets = centre.network.edges.filter(({ kind }) => KERB.has(kind))
  const others = [...STANDERS.map(({ u, v }) => place(u, v)), ...vendors.map(({ position: [x, , z] }) => [x, z])].map(([x, z]) => ({ x, z }))
  for (const { group, spot, name } of everywhere) {
    const { members } = stand(group, spot)
    for (const [i, p] of members.entries()) {
      const who = `${name}, person ${i} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`
      assert.ok(centre.free(p.x, p.z, p.y + 0.3) && onSquare(p.x, p.z, p.y + 0.3), `${who} is in an obstacle`)
      for (const q of members.slice(i + 1)) assert.ok(between(p, q) > 0.4, `${who} is ${between(p, q).toFixed(2)} m from another one`)
      for (const q of others) assert.ok(between(p, q) > 0.8, `${who} is ${between(p, q).toFixed(2)} m from the crowd`)
      for (const { line } of streets) for (const [k, b] of line.entries()) if (k) assert.ok(distanceToSegment(p.x, p.z, line[k - 1], b) > 4, `${who} is on a street`)
    }
  }
})

test('the walking groups have room beside the standing ones', () => {
  const lines = GROUPS.flatMap(({ id, ways }) => ways.map((way) => ({ id, points: planRoute(way, centre).points })))
  for (const { group, spot, name } of everywhere) for (const p of stand(group, spot).members) for (const { id, points } of lines) {
    const away = Math.min(...points.map((q) => between(p, q)))
    assert.ok(away > 1.5, `${name}: ${away.toFixed(2)} m from the way of ${id}`)
  }
})

test('the crowd of the square walks around a standing scene', () => {
  const crowd = new Crowd({ vendors, colliders, ground: centre.city.terrain.ground, walk: centre.walk, ice }, new Cast([...known.values()], rng(7)))
  for (const { group, spot, name } of everywhere) {
    const scene = stand(group, spot)
    const walkers = crowd.people.filter(({ kind }) => kind === 'walk')
    // Who walks there already leaves first.
    let touched = 0
    for (let t = 0; t < 70; t += 0.1) {
      crowd.update(t, 0.1, { x: 1e5, z: 1e5 }, scene.bodies)
      if (t < 10) continue
      for (const p of walkers) for (const q of scene.members) if (between(p, q) < 0.42) touched++
    }
    assert.equal(touched, 0, `${name}: people touch the scene ${touched} times`)
  }
})

test('a scene that stands keeps its people at their places and changes their poses', () => {
  const { group, spot } = everywhere[0]
  const scene = stand(group, spot)
  const before = scene.members.map(({ x, z }) => [x, z])
  const poses = new Set()
  while (!scene.isDone) {
    scene.update(0.1, { player: { x: 0, z: 0 } })
    for (const { motion } of scene.members) poses.add(motion.clip)
  }
  assert.deepEqual(scene.members.map(({ x, z }) => [x, z]), before)
  assert.ok(poses.size > 4, [...poses].join())
  assert.ok(scene.s >= 150)
})
