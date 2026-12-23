import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import { paju2 } from '../../src/landmarks/index.js'
import { NAMES } from '../../src/landmarks/paju2/plan.js'
import { LIMIT } from '../support/holes.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { loadTown, outsideSite } from './town.js'

const city = loadTown([1, 0], [1, -1], [0, 0])
const [OFFICES, WHITE_HOUSE] = [7658525, 7658526]
/** Top of the name on the roof above the survey base. The parapet is at 56.4. */
const TOP = 59.6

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

test('only a part of the outline of Paju 2 is a tower, and the rest is a low parking deck', () => {
  const { module, site } = outsideSite(city, OFFICES)
  assert.equal(module, paju2)
  const { base } = site.house
  const { near, far } = checkLandmark(module, site, { top: base + TOP, within: 0.5, outside: 1.5, rings: module.keepOut(site), budget: 45000, farBudget: 7000 })
  for (const view of [near, far]) {
    assert.ok(heightAt(view, [969, 134]) - base > 55, 'tower')
    // Places and heights of the decks are from the 3D building model.
    for (const [place, height] of [[[970, 85], 8.6], [[960, 103], 5.5], [[1000, 122], 7.1]]) {
      assert.ok(Math.abs(heightAt(view, place) - base - height) < 0.4, `deck at ${place}: ${heightAt(view, place) - base}`)
    }
  }
})

test('some of the offices are lit in the evening, and most are dark', () => {
  const { module, site } = outsideSite(city, OFFICES)
  const { near } = checkLandmark(module, site, { top: site.house.base + TOP, within: 0.5, outside: 1.5, rings: module.keepOut(site), budget: 45000, farBudget: 7000 })
  const levels = near.ctx.window.win.filter((_, i) => i % 16 === 3)
  const share = levels.filter((v) => v > 0.2).length / levels.length
  assert.ok(levels.length > 450, `${levels.length} windows`)
  assert.ok(share > 0.12 && share < 0.45, `${share} are lit`)
})

test('the names are those that photos show', () => {
  assert.deepEqual(NAMES, ['pipedrive', 'AB TARMO PILV', 'JA PARTNERID', 'CLICK & GROW', 'RAND &', 'TUULBERG', 'EHITUSTRUST', 'Paju', '2'])
})

test('Paju 1a is a white house with three storeys', () => {
  const { module, site } = outsideSite(city, WHITE_HOUSE)
  assert.equal(module, paju2)
  checkLandmark(module, site, { top: site.house.base + 13.4, within: 0.6, outside: 1, rings: module.keepOut(site), budget: 9000, farBudget: 1500 })
})

test('nobody sees through the walls', () => {
  for (const id of [OFFICES, WHITE_HOUSE]) {
    const [near, far] = holesIn(outsideSite(city, id))
    assert.ok(near < 0.5, `${id}: ${near} m²`)
    assert.ok(far < LIMIT, `${id} far away: ${far} m²`)
  }
})

test('no tree or lamp of the map stands in the houses or on the paving', () => {
  const plots = [OFFICES, WHITE_HOUSE].flatMap((id) => paju2.keepOut({ id }))
  const chunk = city.town.at(970, 135)
  for (const [tx, tz] of [[7, 0], [7, 1], [6, 1]]) {
    for (const [x, z] of [...chunk.of('trees', tx, tz), ...chunk.of('lamps', tx, tz).map((l) => [l.x, l.z])]) assert.ok(!plots.some((ring) => inside(ring, x, z)), `${x},${z}`)
    assert.ok(!chunk.of('houses', tx, tz).some(({ id }) => id === OFFICES || id === WHITE_HOUSE))
  }
})

test('a person cannot walk into the houses, and the paving before the doors is free', () => {
  const { module, site } = outsideSite(city, OFFICES)
  const { near } = checkLandmark(module, site, { top: site.house.base + TOP, within: 0.5, outside: 1.5, rings: module.keepOut(site), budget: 45000, farBudget: 7000 })
  const rings = near.ctx.colliders.filter((c) => c.ring).map((c) => c.ring)
  const blocked = (x, z) => rings.some((ring) => inside(ring, x, z))
  assert.ok(blocked(969, 134) && blocked(985, 100) && blocked(1012, 128))
  for (const [x, z] of [[983.5, 151.5], [946, 141], [958, 145.5], [971.2, 150.5]]) assert.ok(!blocked(x, z), `${x},${z}`)
})
