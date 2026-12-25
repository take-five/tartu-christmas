import test from 'node:test'
import assert from 'node:assert/strict'
import { karlovaManor, karlovaSchool } from '../../src/landmarks/index.js'
import { VIEWS } from '../../src/views.js'
import { LIMIT } from '../support/holes.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { samePlane } from '../support/samePlane.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const city = loadTown([0, 0], [0, 1])
const PLACES = [
  // The wall with the gate stands along the street outside the outline of the house.
  { name: 'Karlova manor', module: karlovaManor, limits: { top: 26.92, within: 0.4, outside: 26, budget: 30000 }, way: [[546.8, 1062]], door: [551, 1047] },
  { name: 'Karlova school', module: karlovaSchool, limits: { top: 22.74, within: 0.8, outside: 4, budget: 30000 }, way: [[668, 961.5]], door: [661.5, 955] },
].map((place) => ({ ...place, ...outsideSite(city, place.module.ids[0]) }))

for (const { name, module, site, limits, way, door } of PLACES) {
  const { near, far } = checkLandmark(module, site, limits)

  test(`${name} replaces the house of the map`, () => {
    const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
    assert.deepEqual(houses.filter(({ id }) => id === module.ids[0]), [])
  })

  test(`nobody sees through the walls of ${name}`, () => {
    for (const size of holesIn({ module, site })) assert.ok(size < LIMIT, `${size} m²`)
  })

  test(`no two surfaces of a different look lie in one plane in ${name}, because they would flicker`, () => {
    for (const { ctx } of [near, far]) {
      const pairs = samePlane(Object.entries(ctx.builders).map(([key, b]) => [key, b.arrays()]), { gap: 0.0005, least: 0.05 })
      assert.deepEqual(pairs.slice(0, 12).map(({ a, b, area, at }) => [a.name, b.name, +area.toFixed(1), ...at.map(Math.round)].join(' ')), [])
    }
  })

  test(`the menu leads to ${name}, and the player walks near it and not through its wall`, () => {
    const { from: [x, y, z] } = VIEWS.find((view) => view.name === name)
    assert.ok(Math.abs(y - 1.68 - city.terrain.ground(x, z)) < 0.1, `ground ${city.terrain.ground(x, z)}`)
    const w = walkerIn(city)(x, z)
    for (const place of way) assert.ok(go(w, ...place), `stopped on the way to ${place}`)
    assert.ok(!go(w, ...door, 4))
  })
}
