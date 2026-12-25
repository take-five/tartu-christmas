import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceToSegment, inside } from '../../src/geo/polygon.js'
import { FONT } from '../../src/landmarks/lounakeskus/letters.js'
import { EAST, WEST, at, inPlan } from '../../src/landmarks/lounakeskus/plan.js'
import { EAST_RING, WEST_RING } from '../../src/landmarks/lounakeskus/shell.js'
import { buildTile, createContext } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import { VIEWS } from '../../src/views.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { samePlane } from '../support/samePlane.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const [WEST_ID, EAST_ID] = [734876, 712317]
const city = loadTown([-4, 3], [-4, 2])
const walker = walkerIn(city)
const area = (blocks) => blocks.reduce((sum, { s0, s1, d0, d1 }) => sum + (s1 - s0) * (d1 - d0), 0)
const areaOf = (ring) => Math.abs(ring.reduce((sum, [x, z], i) => sum + x * ring[(i + 1) % ring.length][1] - z * ring[(i + 1) % ring.length][0], 0)) / 2
const box = (s0, s1, d0, d1) => [[s0, d0], [s0, d1], [s1, d1], [s1, d0]].map((p) => at(...p))

test('the blocks cover the outline of the map', () => {
  const outline = areaOf(outsideSite(city, WEST_ID).site.ring) + areaOf(outsideSite(city, EAST_ID).site.ring)
  assert.ok(Math.abs(area([...WEST, ...EAST]) / outline - 1) < 0.03, `${area([...WEST, ...EAST])} of ${outline}`)
})

test('the font has every letter of the names', () => {
  assert.deepEqual([...'Lõunakeskus TERE TULEMAST! HOTELL SOPHIA Rimi HYPER coop Maksimarket JYSK EURONICS euronics kliimakaubamaja.ee apotheka myfitness my sushi Denim Dream rademar sinsay ecco elisa Telia iDeal Drinks TAKKO TAASKASUTUSPOOD KARUPOEG PUHH GUESS CROPP RESERVED JACK & JONES KINO-CINEMA Lihapood shu 2356'].filter((c) => c !== ' ' && !FONT[c]), [])
})

test('the generator draws no second house, kiosk or road deck', () => {
  const { module } = outsideSite(city, WEST_ID)
  const drawn = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat().map((h) => h.id).concat(c.decks.map((d) => d.id)))
  assert.ok(drawn.length > 100)
  assert.deepEqual([...module.ids, ...module.replaces].filter((id) => drawn.includes(id)), [])
})

for (const [id, top, budget] of [[WEST_ID, 50.5, 30000], [EAST_ID, 64.3, 32000]]) test(`part ${id} follows the rules of all landmarks`, () => {
  const { module, site } = outsideSite(city, id)
  checkLandmark(module, site, { top, budget, farBudget: 9000, rings: [box(-116, 300, -216, 82)] })
})

test('both parts together have no hole', () => {
  const sites = [WEST_ID, EAST_ID].map((id) => outsideSite(city, id))
  const build = (ctx, { far }) => sites.forEach(({ module, site }) => module.build(ctx, { ...site, far }))
  const holes = holesIn({ module: { build }, site: sites[0].site })
  assert.ok(Math.max(...holes) < 2, `${holes}`)
})

for (const near of [true, false]) test(`no large surfaces of different looks share a plane from ${near ? 'near' : 'afar'}`, () => {
  const ctx = createContext({ merged: !near })
  for (const id of [WEST_ID, EAST_ID]) {
    const { module, site } = outsideSite(city, id)
    module.build(ctx, { ...site, far: !near })
  }
  const pairs = samePlane(Object.entries(ctx.builders).map(([name, b]) => [name, b.arrays()]), { gap: 0.0005, least: 0.05 })
  assert.deepEqual(pairs.slice(0, 12).map(({ a, b, area, at: [x, y, z] }) => [a.name, b.name, +area.toFixed(1), ...inPlan(x, z).map(Math.round), Math.round(y)].join(' ')), [])
})

test('the player walks from the road to the main entrance, and not through the doors', () => {
  const w = walker(...at(121.5, 40))
  assert.ok(go(w, ...at(121.5, 1)))
  assert.ok(go(w, ...at(122.5, -3)))
  assert.ok(!go(w, ...at(122.5, -14), 6))
  assert.ok(inPlan(w.x, w.z)[1] > -5.5)
})

for (const [name, way] of [
  ['along the shops in the north-east', [[134, -7.5], [244, -7.5]]],
  ['along the shops in the north-west', [[92, -2.6], [20, -2.6]]],
  ['below the west deck', [[-4, 4], [-4, -84]]],
  ['to the corner of Rimi', [[-40, -98], [-29, -98]]],
  ['along Euronics', [[-34, -116], [-84, -116]]],
  ['along the east side', [[296.5, -24], [296.5, -126]]],
]) test(`the player walks ${name}`, () => {
  const [from, to] = way.map((p) => at(...p))
  assert.ok(go(walker(...from), ...to, 90))
})

test('walls stop the player on each side', () => {
  for (const [from, to] of [[[60, 3], [60, -12]], [[200, -2], [200, -14]], [[-4, -40], [6, -40]], [[-60, -112], [-60, -126]], [[298, -80], [288, -80]], [[80, -218], [80, -200]]]) {
    assert.ok(!go(walker(...at(...from)), ...at(...to), 8), `${from}`)
  }
})

test('the deck in the south is a floor, and the ground below it is free', () => {
  const [x, z] = at(200, -165)
  assert.ok(Math.abs(city.terrain.walk(x, z, 60) - 41.05) < 0.1)
  assert.ok(city.terrain.walk(x, z, 37) < 36.5)
})

const colliders = [[at(20, -110)], [at(200, -70)]].flatMap(([p]) => p && buildTile(...tileOf(...outsideCentre(p)), true, city).colliders)
function outsideCentre([x, z]) {
  const id = inPlan(x, z)[0] < 111 ? WEST_ID : EAST_ID
  const { ring } = outsideSite(city, id).site
  return [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
}
const blocks = (x, z, room) => colliders.filter((c) => (c.ring ? inside(c.ring, x, z) || c.ring.some((p, i) => distanceToSegment(x, z, p, c.ring[(i + 1) % c.ring.length]) < room) : c.from ? distanceToSegment(x, z, c.from, c.to) < c.r + room : Math.hypot(c.x - x, c.z - z) < c.r + room) && (c.y0 ?? -100) < 0)

test('no parked car stands in a thing of the car park', () => {
  const [[x0, z0], [x1, z1]] = [[-2900, 2150], [-2450, 2500]]
  const cars = city.standing(x0, x1, z0, z1)
  assert.ok(cars.length > 100)
  assert.deepEqual(cars.filter(({ x, z }) => blocks(x, z, 0.8).length).map(({ x, z }) => inPlan(x, z).map(Math.round)), [])
})

test('the place in the menu is free ground that looks at the front', () => {
  const view = VIEWS.find((v) => v.name === 'Lõunakeskus')
  const [x, y, z] = view.from
  assert.ok(Math.abs(y - 1.68 - city.terrain.ground(x, z)) < 0.12, `${city.terrain.ground(x, z) + 1.68}`)
  assert.deepEqual(blocks(x, z, 1), [])
  assert.equal(city.buildingLookup.at(x, z, 1).filter((b) => inside(b.ring, x, z)).length, 0)
  const [[, d], [, target]] = [inPlan(x, z), inPlan(view.to[0], view.to[2])]
  assert.ok(d > 10 && target < 5)
  assert.ok([EAST_RING, WEST_RING].every((ring) => !inside(ring.map((p) => at(...p)), x, z)))
})
