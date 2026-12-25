import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../src/geo/polygon.js'
import { loadCity } from './centre.js'

const city = loadCity()
const ids = city.landmarks.map((l) => l.id)

test('each landmark is placed once and nothing generic is left at its place', () => {
  assert.equal(new Set(ids).size, ids.length)
  for (const kind of ['buildings', 'statues']) assert.deepEqual(city[kind].filter((i) => ids.includes(i.id)), [], kind)
  assert.deepEqual(city.barriers.filter((b) => b.kind === 'city_wall'), [])
  assert.deepEqual(city.courts.filter((c) => c.sport === 'tennis'), [])
  for (const [x, z] of city.trees) assert.ok(!city.footprints.some((f) => inside(f.ring, x, z)))
})

test('people walk on the deck that the landmark draws', () => {
  const bridges = city.landmarks.filter((l) => !l.outside && l.module.deck?.(l))
  // Nine bridges, the terrace of Hotel Tartu, the rotunda in the botanical garden and the gallery from Tasku to Hotel Dorpat.
  assert.equal(bridges.length, 12)
  for (const site of bridges) {
    const { ring, height } = site.module.deck(site)
    for (const t of [0.1, 0.35, 0.5, 0.8]) {
      const [x, z] = [0, 1].map((k) => ((ring[0][k] + ring[3][k]) * (1 - t) + (ring[1][k] + ring[2][k]) * t) / 2)
      assert.ok(Math.abs(city.terrain.walk(x, z, 99) - height(x, z)) < 0.05, `${site.id} at ${t}`)
    }
  }
})
