import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceToSegment } from '../src/geo/polygon.js'
import { connect, pointOn, roomAt, sideFor, splitAtJunctions, walkable } from '../src/people/network.js'
import { FADE_RANGE, PathPool } from '../src/people/paths.js'
import { rng } from '../src/random.js'

// Streets every 40 m that cross in shared points.
const at = Array.from({ length: 13 }, (_, i) => (i - 6) * 40)
const roads = at.flatMap((c) => [
  { kind: 'footway', width: 3, line: at.map((x) => [x, c]) },
  { kind: 'footway', width: 3, line: at.map((z) => [c, z]) },
])
const character = { id: 'a', age: 'adult', clips: { walk: { row: 0, frames: 30, duration: 1, speed: 1.2 }, idle: { row: 31, frames: 60, duration: 2 }, talk: { row: 92, frames: 60, duration: 2 } } }
const cast = { choose: () => ({ character, acts: { walk: 'walk', idle: 'idle', talk: 'talk' }, scale: 1 }) }
const slope = (x, z) => x * 0.1 + z * 0.01
const open = { free: () => true, walk: slope }
const pieces = splitAtJunctions(roads).flatMap((road) => walkable(road, open))
const create = (options) => new PathPool({ paths: pieces, walk: slope, cast, random: rng(5), limit: 60, ...options })
const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
/** The player looks along +x with a wide field of view. */
const seenFrom = (player) => (x, z) => x - player.x > Math.abs(z - player.z) * 0.6

/** Runs the pool for some seconds and calls `check` after every step. */
function run(pool, player, seconds, check, move = () => {}) {
  for (let i = 0; i < seconds * 30; i++) {
    const before = new Map(pool.people.map((p) => [p, { x: p.x, z: p.z }]))
    move(player, i / 30)
    pool.update(1 / 30, player, seenFrom(player))
    check(before, i)
  }
}

test('roads are joined where they share a point', () => {
  const net = connect(pieces)
  assert.equal(net.exits('0,0').length, 4)
})

test('blocked and steep parts are cut out, and the room beside a path is known', () => {
  const free = (x, z) => !(x > 40 && x < 60) && z < 0.5
  const walk = (x) => (x > 80 ? 5 : 0)
  const net = connect(walkable({ kind: 'footway', width: 3, line: [[0, 0], [100, 0]] }, { free, walk }))
  assert.deepEqual(net.edges.map((e) => [e.line[0][0], e.line.at(-1)[0]].map(Math.round)), [[0, 40], [60, 80], [81, 100]])
  const [left, right] = roomAt(net.edges[0], 20, 1)
  assert.ok(left > 1.1 && right > 0.3 && right < 0.5, `${left} m on the left, ${right} m on the right`)
  assert.deepEqual(roomAt(net.edges[0], 20, -1), [right, left])
})

test('a path on a bridge starts on the bridge', () => {
  const walk = (x, z, fromY) => (fromY > 4 ? 5 : 0)
  const road = { kind: 'footway', width: 3, line: [[0, 0], [20, 0]] }
  assert.equal(walkable({ ...road, bridge: true }, { free: () => true, walk })[0].y, 5)
  assert.equal(walkable(road, { free: () => true, walk })[0].y, 0)
})

test('people walk near the kerb of streets and near the middle of footways', () => {
  assert.ok(sideFor({ kind: 'residential' }, 0.5, 1.8) > 1.4)
  assert.ok(sideFor({ kind: 'footway' }, 0, 1.8) < 0.5)
})

test('the pool fills up to its limit and not above it', () => {
  for (const limit of [0, 10, 60]) {
    const pool = create({ limit })
    run(pool, { x: 0, z: 0 }, 5, () => assert.ok(pool.people.length <= limit))
    assert.equal(pool.people.length, limit)
  }
})

test('people stay on their paths and on the ground', () => {
  const pool = create()
  run(pool, { x: 0, z: 20 }, 90, () => {
    for (const p of pool.people) {
      const off = Math.min(...roads.map(({ line }) => distanceToSegment(p.x, p.z, line[0], line.at(-1))))
      assert.ok(off < 1.5 + 0.5, `${off} m from the middle of a 3 m path`)
      assert.ok(Math.abs(p.y - (p.x * 0.1 + p.z * 0.01)) < 0.05)
    }
  })
})

test('people do not walk through each other or through the player', () => {
  const pool = create({ limit: 150 })
  const other = { x: 40, z: 0 }
  const player = { x: 0, z: 0 }
  for (let i = 0; i < 30 * 90; i++) {
    pool.update(1 / 30, player, seenFrom(player), [other])
    pool.people.forEach((p, k) => {
      assert.ok(between(p, player) > 0.6 && between(p, other) > 0.45)
      for (const q of pool.people.slice(k + 1)) assert.ok(between(p, q) > 0.4, `${between(p, q)} m apart`)
    })
  }
})

test('people come and go out of sight or far away, while the player walks', () => {
  const pool = create()
  let changes = 0
  run(pool, { x: -60, z: 0 }, 120, (before, i) => {
    // The place fills in the first 8 frames.
    if (i < 8) return
    const player = { x: -60 + (i / 30) * 1.9, z: 0 }
    const hidden = (p) => between(p, player) > 119 || !seenFrom(player)(p.x, p.z)
    const now = new Set(pool.people)
    for (const p of pool.people) if (!before.has(p)) { changes++; assert.ok(hidden(p)) }
    for (const [p, was] of before) if (!now.has(p)) { changes++; assert.ok(between(was, player) > FADE_RANGE - 1) }
  }, (player, t) => { player.x = -60 + t * 1.9 })
  assert.ok(changes > 5)
})

test('people move without jumps, stop sometimes and walk again', () => {
  const pool = create({ limit: 150 })
  const seen = new Set()
  const resumed = new Set()
  run(pool, { x: 0, z: 0 }, 120, (before) => {
    for (const p of pool.people) {
      const was = before.get(p)
      if (was) assert.ok(between(p, was) < 0.12, `${between(p, was)} m in one step`)
      if (p.motion.clip !== 'walk') seen.add(p.motion.clip)
      if (p.stopped && p.motion.clip === 'walk') resumed.add(p)
      if (p.motion.clip !== 'walk') p.stopped = true
    }
  })
  assert.deepEqual([...seen].sort(), ['idle', 'talk'])
  assert.ok(resumed.size > 5)
})

test('busy paths get more people than quiet ones', () => {
  const paths = pieces.map((p) => ({ ...p, crowd: p.line[0][1] > 0 && p.line[1][1] > 0 ? 4 : 0.25 }))
  const pool = create({ paths })
  run(pool, { x: 0, z: 0 }, 60, () => {})
  const busy = pool.people.filter((p) => p.z > 1).length
  assert.ok(busy > pool.people.length * 0.75, `${busy} of ${pool.people.length}`)
})

test('a jump of the player to another place fills that place within some frames, and then nobody appears in sight', () => {
  const pool = create()
  const player = { x: -200, z: -200 }
  pool.update(1 / 30, player, () => true)
  Object.assign(player, { x: 200, z: 200 })
  const counts = Array.from({ length: 9 }, () => {
    pool.update(1 / 30, player, () => true)
    return pool.people.length
  })
  assert.ok(counts[0] < counts[7] / 4, `${counts}`)
  assert.ok(counts[7] > 40)
  assert.equal(counts[8], counts[7])
  assert.ok(pool.people.every((p) => between(p, player) <= FADE_RANGE))
})
