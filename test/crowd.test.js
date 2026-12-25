import test from 'node:test'
import assert from 'node:assert/strict'
import { Cast } from '../src/people/cast.js'
import { Crowd } from '../src/people/crowd.js'
import { FOUNTAIN, RINK, locate, place } from '../src/square/layout.js'
import { rng } from '../src/random.js'

const at = (u, v) => Object.fromEntries(place(u, v).map((n, i) => ['xz'[i], n]))
const clips = { walk: { row: 0, frames: 30, duration: 1, speed: 1.2 }, idle: { row: 31, frames: 60, duration: 2, speed: 0 }, skate: { row: 92, frames: 60, duration: 2, speed: 2.4 } }
const character = (age) => ({ id: age, age, clips, acts: { walk: ['walk'], idle: ['idle'], skate: ['skate'] } })
const colliders = [{ ...at(70.5, -1), r: 4.7 }, { ...at(46.3, 7.3), r: 2 }]
const vendors = [{ position: [20, 0.1, -10], angle: 1 }]
const create = () => new Crowd({ vendors, colliders }, new Cast([character('adult'), character('child')], rng(1)))

test('everyone has a place, and vendors are adults behind their counters', () => {
  const { people } = create()
  const kinds = Object.groupBy(people, (p) => p.kind)
  assert.ok(kinds.walk.length > 30, `${kinds.walk.length} walkers`)
  assert.ok(kinds.skate.length >= 10 && kinds.rest.length >= 4)
  const vendor = people.find((p) => p.act === 'serve')
  assert.deepEqual([vendor.x, vendor.y, vendor.z, vendor.character.age], [20, 0.1, -10, 'adult'])
  assert.equal(vendor.motion.clip, 'idle', 'an act without a clip falls back to standing')
})

test('nobody walks or skates through anybody, or through the tree, a glass house or the player', () => {
  const crowd = create()
  const player = at(60, -0.6)
  const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const moving = crowd.people.filter((p) => p.kind === 'walk' || p.kind === 'skate')
  const stopped = new Map()
  for (let i = 0; i < 30 * 180; i++) {
    const before = new Map(moving.map((p) => [p, { x: p.x, z: p.z }]))
    crowd.update(i / 30, 1 / 30, player)
    if (i < 30) continue
    for (const p of moving) {
      const step = between(p, before.get(p))
      assert.ok(step < 0.15, `${step} m in one step`)
      stopped.set(p, step < 0.005 ? (stopped.get(p) ?? 0) + 1 : 0)
      assert.ok(stopped.get(p) < 30 * 40, 'nobody is stuck')
      assert.ok(between(p, player) > 0.6)
      for (const c of colliders) assert.ok(between(p, c) > c.r + 0.1, `${between(p, c) - c.r} m from an obstacle`)
      for (const q of crowd.people) if (q !== p) assert.ok(between(p, q) > 0.35, `${p.kind} and ${q.kind} are ${between(p, q)} m apart`)
    }
  }
})

test('skaters stay on the ice', () => {
  const crowd = create()
  for (let i = 0; i < 30 * 60; i++) {
    crowd.update(i / 30, 1 / 30, { x: 1e6, z: 0 })
    for (const p of crowd.people) if (p.kind === 'skate' || p.kind === 'rest') {
      const [u, v] = locate(p.x, p.z)
      assert.ok(((u - RINK.u) / RINK.ru) ** 2 + ((v - RINK.v) / RINK.rv) ** 2 < 1)
      assert.ok(Math.hypot(u - FOUNTAIN.u, v - FOUNTAIN.v) > FOUNTAIN.radius)
    }
  }
})

test('vendors stand half upright behind the counter', () => {
  const adult = character('adult')
  const serving = { ...adult, clips: { ...clips, serve: { row: 155, frames: 60, duration: 2, speed: 0 } }, acts: { ...adult.acts, serve: ['serve'] } }
  const crowd = new Crowd({ vendors, colliders }, new Cast([serving], rng(1)))
  for (let i = 0; i < 60; i++) crowd.update(i / 30, 1 / 30, { x: 1e6, z: 0 })
  const { motion } = crowd.people.find((p) => p.act === 'serve')
  assert.deepEqual([motion.clip, motion.from, motion.fade], ['serve', 'idle', 0.5])
})
