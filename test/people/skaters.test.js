import test from 'node:test'
import assert from 'node:assert/strict'
import { Skaters } from '../../src/people/skaters.js'
import { createMotion } from '../../src/people/playback.js'
import { rng } from '../../src/random.js'
import { FOUNTAIN, RINK, locate, place } from '../../src/square/layout.js'

const clips = Object.fromEntries(['skate', 'glide', 'idle', 'talk', 'cling'].map((name) => [name, { row: 0, frames: 30, duration: 2, speed: 0 }]))
const acts = Object.fromEntries(Object.keys(clips).map((name) => [name, name]))
const far = { x: 1e6, z: 1e6 }
const [FPS, BOARDS] = [30, 0.6]

function create(seed = 5) {
  const random = rng(seed)
  const spawn = (extra) => ({ character: { clips }, acts, motion: createMotion('idle'), scale: 1, heading: 0, ...extra })
  return new Skaters({ spawn, random, ice: 0.5 })
}

function run(skaters, seconds, player, check) {
  for (let i = 0; i < seconds * FPS; i++) {
    for (const p of skaters.moving) skaters.skate(p, 1 / FPS, player(i / FPS))
    if (i > FPS) check(i / FPS)
  }
}
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

test('skaters keep clear of each other, the boards and the fountain for five minutes', () => {
  for (const seed of [1, 2, 3]) {
    const skaters = create(seed)
    let nearest = Infinity
    run(skaters, 300, () => far, () => {
      const { people } = skaters
      people.forEach((p, i) => {
        for (const q of people.slice(i + 1)) if (!(p.act === 'talk' && q.act === 'talk')) nearest = Math.min(nearest, gap(p, q))
        const [u, v] = locate(p.x, p.z)
        if (p.kind === 'skate') assert.ok(Math.hypot((u - RINK.u) / (RINK.ru - BOARDS), (v - RINK.v) / (RINK.rv - BOARDS)) < 1, 'a skater touches the boards')
        assert.ok(Math.hypot(u - FOUNTAIN.u, v - FOUNTAIN.v) > FOUNTAIN.radius + 0.5)
      })
    })
    assert.ok(nearest > 0.95, `two skaters are ${nearest.toFixed(2)} m apart with seed ${seed}`)
  }
})

test('they use the whole ice, at different speeds, and nobody stays behind another', () => {
  const skaters = create()
  const seen = new Set()
  const quarter = new Map()
  const way = new Map(skaters.moving.map((p) => [p, 0]))
  let [crowded, moments, neighbour, full] = [0, 0, 0, 0]
  run(skaters, 300, () => far, () => {
    moments++
    for (const p of skaters.moving) {
      way.set(p, way.get(p) + p.speed / FPS)
      quarter.set(p, Math.floor(((p.a + 7) % (Math.PI * 2)) / (Math.PI / 2)))
      seen.add(`${Math.floor(((p.a + 7) % (Math.PI * 2)) / (Math.PI / 4))} ${Math.min(2, Math.floor(p.lane * 3))}`)
      const others = skaters.people.filter((q) => q !== p).map((q) => gap(p, q))
      neighbour += Math.min(...others)
      if (others.filter((d) => d < 3).length > 3) crowded++
    }
    if ([0, 1, 2, 3].some((k) => [...quarter.values()].filter((q) => q === k).length > 6)) full++
  })
  assert.ok(full / moments < 0.05, `more than half of the skaters are in one quarter of the ice in ${((100 * full) / moments).toFixed(1)}% of the time`)
  const count = moments * skaters.moving.length
  assert.equal(seen.size, 24, 'each part of the ice has skaters at some time')
  assert.ok(neighbour / count > 2.2, `the nearest neighbour is ${(neighbour / count).toFixed(2)} m away on average`)
  assert.ok(crowded / count < 0.03, `${((100 * crowded) / count).toFixed(1)}% of the time is in a crowd`)
  const speeds = [...way.values()].map((d) => d / 299).sort((a, b) => a - b)
  assert.ok(speeds[0] > 0.7 && speeds.at(-1) > 2 && speeds.at(-1) / speeds[0] > 1.6, `average speeds from ${speeds[0].toFixed(2)} to ${speeds.at(-1).toFixed(2)} m/s`)
})

test('they skate around a player who stands or walks on the ice', () => {
  for (const [u, v, r] of [[-24, 3, 0], [-13, -8, 0], [-13, 0, 8]]) {
    const player = (t) => Object.fromEntries(place(u + r * Math.cos(t / 12), v + r * Math.sin(t / 12)).map((n, i) => ['xz'[i], n]))
    const skaters = create(8)
    // The player can come close at the start, before the skaters had time to react.
    run(skaters, 120, player, (t) => { if (t > 6) for (const p of skaters.moving) assert.ok(gap(p, player(t)) > 0.75, `${gap(p, player(t)).toFixed(2)} m from the player after ${t.toFixed(1)} s`) })
  }
})
