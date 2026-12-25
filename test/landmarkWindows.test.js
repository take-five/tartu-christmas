import test from 'node:test'
import assert from 'node:assert/strict'
import { loadCity } from './centre.js'
import { SHOP_KINDS } from '../src/city/facade/shopKinds.js'
import { buildLandmark } from './support/landmark.js'
import { ROOMS } from '../src/rooms/list.js'

const city = loadCity()
const [DOOR, FIRST] = [32, 2]

/** Lit windows of a landmark that begin less than 2.6 m above the ground, with what is behind them. */
function streetWindows(id) {
  const { module, ...site } = city.landmarks.find((l) => l.id === id)
  const { ctx: { window: { win, position } } } = buildLandmark(module, site)
  const out = []
  for (let i = 0; i < win.length / 4; i += 4) {
    const [w, , seed, level] = win.slice(i * 4, i * 4 + 4)
    const corners = [0, 1, 2, 3].map((k) => position.slice((i + k) * 3, (i + k) * 3 + 3))
    const [x, z] = [0, 2].map((a) => corners.reduce((sum, p) => sum + p[a], 0) / 4)
    const above = Math.min(...corners.map((p) => p[1])) - site.ground(x, z)
    if (Math.abs(level) < 0.1 || above > 2.6) continue
    const kind = seed < 1 ? 'home' : seed < FIRST ? 'office' : SHOP_KINDS[Math.floor(seed % DOOR) - FIRST]
    out.push({ w, x, z, kind })
  }
  return out
}
const kinds = (id) => new Set(streetWindows(id).map(({ kind }) => kind))

const DELTA_BLACK = 771703016
const [KAUBAMAJA, DELTA, EEDEN, STATION, STATION_HIGH, KOLM_VENDA_45, HESBURGER, GREY_HOUSE] = [30235841, 771703015, 734874, 30241717, 104797993, 7147729, 30230146, 714661]

test('nobody lives behind the street windows of shops, halls and offices', () => {
  for (const id of [KAUBAMAJA, DELTA, DELTA_BLACK, EEDEN, STATION, STATION_HIGH]) {
    assert.ok(!kinds(id).has('home') && kinds(id).size, `${id}: ${[...kinds(id)]}`)
  }
})

test('the windows of Kaubamaja show the shops that the map has there', () => {
  const windows = streetWindows(KAUBAMAJA)
  const near = (x, z) => windows.toSorted((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0].kind
  assert.equal(near(273.2, 295.5), 'wok')
  assert.equal(near(312.1, 263.7), 'kebab')
  // The plan of the house has Springfield and Telia beside the doors to Küüni street.
  const { at } = ROOMS.find(({ house }) => house === KAUBAMAJA).frame
  assert.deepEqual([10, 18, 35, 60].map((u) => near(...at(u, 0))), ['cafe', 'phones', 'clothes', 'wok'])
  assert.equal(near(298.4, 271), 'pharmacy')
  assert.equal(near(228.3, 255.3), 'cafe')
  assert.ok(new Set(windows.map(({ kind }) => kind)).size >= 4)
})

test('the bus station has a waiting hall, a café and a kiosk', () => {
  assert.ok(kinds(STATION).has('hall'))
  assert.deepEqual(kinds(STATION_HIGH), new Set(['cafe', 'grocery']))
})

test('offices are behind the large windows of Kolm Venda, and flats behind the others', () => {
  const found = kinds(KOLM_VENDA_45)
  assert.ok(found.has('office') && found.has('home'))
  assert.equal(found.size, 2)
})

test('the Hesburger at the river shows a burger place, and the café below the round corner has no bar', () => {
  // The small window in the gable is the only one of a home.
  assert.deepEqual(streetWindows(HESBURGER).map(({ kind }) => kind).toSorted().slice(-2), ['fast', 'home'])
  assert.ok(kinds(GREY_HOUSE).has('cafe') && !kinds(GREY_HOUSE).has('restaurant'))
})
