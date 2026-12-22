import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cityColliders, cityPaths, onSquare } from '../src/city/paths.js'
import { inside } from '../src/geo/polygon.js'
import { connect } from '../src/people/network.js'
import { clearInCity } from '../src/people/obstacles.js'
import { PathPool } from '../src/people/paths.js'
import { rng } from '../src/random.js'
import { VIEWS } from '../src/views.js'
import { loadCity } from './centre.js'

const city = loadCity()
const colliders = cityColliders(city)
const paths = JSON.parse(readFileSync(new URL('../public/paths.json', import.meta.url)))
const clips = { walk: { row: 0, frames: 30, duration: 1, speed: 1.2 }, idle: { row: 31, frames: 60, duration: 2, speed: 0 } }
const cast = { choose: () => ({ character: { clips }, acts: { walk: 'walk', idle: 'idle', talk: 'idle' }, scale: 1 }) }

/** People in the streets around a view after some seconds. */
function around(name, seconds, check = () => {}) {
  const [x, , z] = VIEWS.find((v) => v.name === name).from
  const pool = new PathPool({ paths, walk: city.terrain.walk, cast, random: rng(3) })
  for (let i = 0; i < seconds * 30; i++) {
    pool.update(1 / 30, { x, z }, () => true)
    check(pool.people)
  }
  return pool.people
}

test('the stored paths belong to the present map and landmarks', () => {
  const built = cityPaths(city, colliders)
  assert.equal(paths.length, built.length)
  assert.ok(paths.every((p, i) => p.left === built[i].left && p.right === built[i].right), 'run node tools/build-paths.mjs')
})

test('people stay out of buildings, trees, fences, landmarks and the river, and on the floor', () => {
  // The centre of a body must not come nearer than this to an obstacle.
  const clear = clearInCity(city, colliders, 0.12)
  const { walk } = city.terrain
  for (const name of ['Rüütli street', 'University', 'Cathedral ruins', "Angel's Bridge", 'Kaarsild', 'Ülejõe park']) {
    const wrong = new Map()
    const people = around(name, 60, (list) => {
      for (const p of list) if (!clear(p.x, p.z, p.floor)) wrong.set(p, [p.x, p.z, p.floor].map((v) => v.toFixed(2)).join(' '))
    })
    assert.ok(people.length > 5, `${name}: ${people.length} people`)
    assert.deepEqual([...wrong.values()], [], name)
    for (const p of people) {
      assert.ok(Math.abs(p.y - walk(p.x, p.z, p.floor)) < 0.35, `${name}: ${p.y} on a floor at ${walk(p.x, p.z, p.floor)}`)
      assert.ok(!onSquare(p.x, p.z))
    }
  }
})

test('the centre is busy, and the hill and the river banks are quiet', () => {
  const close = (name) => {
    const [x, , z] = VIEWS.find((v) => v.name === name).from
    return around(name, 1).filter((p) => Math.hypot(p.x - x, p.z - z) < 80).length
  }
  const [street, university, hill, park] = ['Rüütli street', 'University', 'Cathedral ruins', 'Ülejõe park'].map(close)
  assert.ok(street > 30 && university > 30, `${street} and ${university}`)
  assert.ok(hill > 1 && hill < 20 && park > 1 && park < 20, `${hill} and ${park}`)
})

test('people can cross the river on Kaarsild and go up the stairs of the hill', () => {
  const { edges } = connect(paths)
  const kaarsild = city.decks.find((d) => d.landmark && inside(d.ring, 196, -75.7))
  assert.ok(edges.some((e) => e.line.some(([x, z]) => inside(kaarsild.ring, x, z)) && e.length > 60), 'a path over the whole bridge')
  assert.ok(edges.some((e) => e.kind === 'steps'))
})
