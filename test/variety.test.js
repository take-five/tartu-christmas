import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cityColliders } from '../src/city/paths.js'
import { APART, Cast } from '../src/people/cast.js'
import { describe } from '../src/people/characters.js'
import { Crowd } from '../src/people/crowd.js'
import { PathPool } from '../src/people/paths.js'
import { rng } from '../src/random.js'
import { VIEWS } from '../src/views.js'
import { centrePaths } from './town/paths.js'
import { loadTown } from './town/town.js'

const read = (file) => JSON.parse(readFileSync(new URL(`../public/${file}`, import.meta.url)))
const characters = read('people/manifest.json').characters.map(describe)
const city = loadTown()
const paths = centrePaths(city.terrain)
const colliders = cityColliders(city)
const HALF_VIEW = 0.8

/** The player stands at a view and slowly turns around. Counts pairs of neighbours once in every second. */
function watch(name, seconds, { turning = 0.15 } = {}) {
  const [x, , z] = VIEWS.find((v) => v.name === name).from
  const cast = new Cast(characters, rng(77))
  const { terrain } = city
  const visitors = new Crowd({ vendors: [], colliders, ground: terrain.ground }, cast)
  const pool = new PathPool({ paths, walk: terrain.walk, cast, random: rng(3) })
  const count = { pairs: 0, sameModel: 0, sameModelAndCoat: 0, people: 0, changedInView: 0 }
  let facing = 0
  const sees = (px, py, pz) => Math.hypot(px - x, pz - z) < 160 && Math.cos(Math.atan2(px - x, pz - z) - facing) > Math.cos(HALF_VIEW)
  for (let i = 0; i < seconds * 15; i++) {
    facing += turning / 15
    visitors.update(i / 15, 1 / 15, { x, z })
    pool.update(1 / 15, { x, z }, sees, visitors.people)
    cast.people = [...visitors.people, ...pool.people]
    const before = cast.people.map((p) => p.character)
    if (pool.jumped) cast.settle()
    else {
      cast.update({ x, z }, sees)
      count.changedInView += cast.people.filter((p, k) => p.character !== before[k] && sees(p.x, p.y, p.z)).length
    }
    if (i % 15) continue
    count.people = cast.people.length
    cast.people.forEach((p, a) => cast.people.slice(a + 1).forEach((q) => {
      if (Math.hypot(p.x - q.x, p.z - q.z) > APART) return
      count.pairs++
      if (p.character !== q.character) return
      count.sameModel++
      if (p.look.coat === q.look.coat) count.sameModelAndCoat++
    }))
  }
  return { ...count, share: count.sameModel / count.pairs }
}

test('copies of a character stay apart while people walk, and never wear the same coat close together', (t) => {
  for (const name of ['Market', 'Rüütli street']) {
    const { share, sameModelAndCoat, people, changedInView } = watch(name, 90)
    t.diagnostic(`${name}: ${people} people, ${(share * 100).toFixed(2)}% of the neighbours share a model`)
    assert.ok(people > 200, `${people} people`)
    assert.ok(share < 0.01, `${name}: ${share}`)
    assert.equal(sameModelAndCoat, 0)
    assert.equal(changedInView, 0, 'nobody changes in front of the player')
  }
})

test('a role keeps its limits when a person changes', () => {
  const cast = new Cast(characters, rng(4))
  const people = Array.from({ length: 80 }, (_, i) => ({ ...cast.choose({ x: 0, z: 0 }, { adult: true, carries: false }), x: i % 9, y: 0, z: i / 9 }))
  cast.people = people
  cast.settle()
  assert.ok(people.every((p) => p.character.age !== 'child' && p.look.carried === null))
  const [close] = people
  const { character } = close
  cast.update(close, () => false, 1000)
  assert.equal(close.character, character, 'somebody beside the player stays the same')
})
