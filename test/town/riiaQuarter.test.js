import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import { riiaQuarter } from '../../src/landmarks/index.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { loadTown, outsideSite } from './town.js'

const city = loadTown([-1, 1], [-1, 0])
/** Number of the house, its top above the survey base, a place on its lowest terrace and one at the round end. */
const TERRACED = [
  { name: 'Riia 20a', id: 8130511, top: 26.8, low: [-191.5, 899.5], high: [-203, 920], first: 10 },
  { name: 'Riia 22', id: 8130510, top: 26.7, low: [-253.35, 897.6], high: [-238, 917], first: 10 },
  { name: 'Riia 20b', id: 7783081, top: 24.1, low: [-153.5, 940], high: [-173, 940], first: 4 },
  { name: 'Riia 22a', id: 7658545, top: 27.9, low: [-245, 950], high: [-213, 947], first: 10.8 },
  { name: 'Riia 22b', id: 7293118, top: 25.1, low: [-166, 984], high: [-196, 966], first: 4.9 },
]
const LONG = 8201890

/** Highest surface that looks up at a place. */
function heightAt({ ctx }, [x, z]) {
  let best = -Infinity
  for (const b of Object.values(ctx.builders)) {
    for (let i = 0; i < b.index.length; i += 3) {
      const p = [0, 1, 2].map((k) => b.position.slice(b.index[i + k] * 3, b.index[i + k] * 3 + 3))
      if (b.normal[b.index[i] * 3 + 1] > 0.7 && inside(p.map(([a, , c]) => [a, c]), x, z)) best = Math.max(best, ...p.map((q) => q[1]))
    }
  }
  return best
}

for (const { name, id, top, low, high, first } of TERRACED) {
  test(`${name} falls in terraces from its round end`, () => {
    const { module, site } = outsideSite(city, id)
    assert.equal(module, riiaQuarter)
    const { near, far } = checkLandmark(module, site, { top: site.house.base + top, within: 0.4, outside: 2, rings: module.keepOut(site), budget: 12500, farBudget: 3000 })
    for (const view of [near, far]) {
      const above = heightAt(view, high) - site.house.base
      assert.ok(above > top - 2.5, `round end ${above}`)
      const terrace = heightAt(view, low) - site.house.base
      assert.ok(terrace >= first - 0.1 && terrace < first + 2.8, `lowest terrace ${terrace}`)
    }
    assert.ok(near.ctx.colliders.some(({ ring }) => ring && inside(ring, ...high)), 'a wall stops the player')
    for (const size of holesIn({ module, site })) assert.ok(size < 0.5, `hole of ${size} m²`)
  })
}

test('Riia 20 is a long house with a flat roof', () => {
  const { module, site } = outsideSite(city, LONG)
  checkLandmark(module, site, { top: site.house.base + 16, within: 0.3, outside: 2, rings: module.keepOut(site), budget: 5000, farBudget: 1200 })
  for (const size of holesIn({ module, site })) assert.ok(size < 0.5, `hole of ${size} m²`)
})

test('the quarter replaces its generic houses and adds no mesh to its tiles', () => {
  const ids = [...TERRACED.map((h) => h.id), LONG]
  const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
  assert.deepEqual(houses.filter((h) => ids.includes(h.id)), [])
  const names = (list, x, z) => Object.keys(buildTile(...tileOf(x, z), true, Object.create(city, { landmarks: { value: list } })).parts).sort()
  for (const [x, z] of [[-220, 880], [-200, 910], [-240, 910]]) {
    assert.deepEqual(names(city.landmarks, x, z), names(city.landmarks.filter((l) => !ids.includes(l.id)), x, z))
  }
})

test('the brick paving lies between the houses', () => {
  const sites = [...TERRACED.map((h) => h.id), LONG].map((id) => outsideSite(city, id).site)
  const yards = sites.flatMap((site) => riiaQuarter.keepOut(site))
  assert.equal(yards.length, 4)
  for (const [x, z] of yards.flat()) assert.ok(!sites.some(({ ring }) => inside(ring, x, z)), `paving in a house at ${x}, ${z}`)
})
