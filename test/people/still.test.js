import test from 'node:test'
import assert from 'node:assert/strict'
import { PathPool } from '../../src/people/paths.js'
import { walkable } from '../../src/people/network.js'
import { rng } from '../../src/random.js'

const acts = { walk: 'walk', idle: 'idle', talk: 'idle' }
const cast = { choose: () => ({ character: { clips: { walk: { duration: 1, speed: 1.3, travel: 1.3 }, idle: { duration: 2, speed: 0 } } }, acts, scale: 1, width: 1, look: {} }) }
const paths = walkable({ kind: 'footway', width: 4, line: [[-60, 0], [60, 0]] }, { free: () => true, walk: () => 0 }).map((path) => ({ ...path, crowd: 4 }))
const poolWith = (isStill) => new PathPool({ paths, walk: () => 0, cast, limit: 12, random: rng(4), isStill })
const run = (pool, steps) => { for (let i = 0; i < steps; i++) pool.update(1 / 20, { x: 0, z: 30 }, () => false) }
const at = ({ x, z, motion }) => ({ x, z, time: motion.time })

test('nobody moves where the town is still', () => {
  const pool = poolWith(() => true)
  run(pool, 12)
  const before = pool.people.map(at)
  assert.ok(before.length > 3)
  run(pool, 60)
  assert.deepEqual(pool.people.slice(0, before.length).map(at), before)
})

test('people walk in the part that is awake and turn round at its border', () => {
  const isStill = (x) => x > 5
  const pool = poolWith(isStill)
  run(pool, 12)
  const [asleep, awake] = [true, false].map((still) => pool.people.filter((p) => isStill(p.x) === still))
  assert.ok(asleep.length && awake.length)
  const before = asleep.map(at)
  for (let i = 0; i < 1500; i++) {
    run(pool, 1)
    for (const p of awake) assert.equal(isStill(p.x), false)
  }
  assert.deepEqual(asleep.map(at), before)
  assert.ok(awake.some((p) => p.speed > 0.3))
})
