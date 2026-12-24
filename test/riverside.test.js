import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceToSegment, inside } from '../src/geo/polygon.js'
import * as atlantis from '../src/landmarks/atlantis.js'
import * as dorpat from '../src/landmarks/dorpat.js'
import * as loore from '../src/landmarks/loore.js'
import * as plasku from '../src/landmarks/plasku.js'
import * as riverPavilion from '../src/landmarks/riverPavilion.js'
import * as tasku from '../src/landmarks/tasku.js'
import * as tigutorn from '../src/landmarks/tigutorn.js'
import * as toko from '../src/landmarks/toko.js'
import * as turuhoone from '../src/landmarks/turuhoone.js'
import * as vaikeKuuba from '../src/landmarks/vaikeKuuba.js'
import * as vanemuine from '../src/landmarks/vanemuine.js'
import { loadCity } from './centre.js'
import { buildLandmark, checkLandmark, siteOf } from './support/landmark.js'

/** A building on a slope keeps its walls down to the lowest ground. */
function checkSlope(landmark) {
  const { position } = buildLandmark(landmark, siteOf(landmark.ids[0], { ground: (x) => x * 0.03 }))
  const low = Math.min(...siteOf(landmark.ids[0]).ring.map(([x]) => x * 0.03))
  assert.ok(position.some((v, i) => i % 3 === 1 && v < low), 'reaches the low side')
}

test('the market hall has its sign, its hall and the pig in front', () => {
  // The pig stands 8 m in front of the hall.
  const { near } = checkLandmark(turuhoone, siteOf(turuhoone.ids[0]), { top: 15.2, outside: 8 })
  assert.equal(near.ctx.colliders.filter((c) => c.r).length, 1)
  checkSlope(turuhoone)
})

test('Atlantis has the round pavilion on columns towards the river, in blue light', () => {
  const site = siteOf(atlantis.ids[0])
  // The 3D model is 2 m wider than the map at one corner, and the mast on the sign tower is the highest point.
  const { near } = checkLandmark(atlantis, site, { top: 15.2, outside: 2.3, rings: atlantis.keepOut(site) })
  assert.ok(near.ctx.colliders.length >= 5)
  const blue = near.ctx.glow.color.filter((v, i, all) => i % 3 === 2 && v > 0.6 && all[i - 2] < 0.1)
  assert.ok(blue.length > 100)
  checkSlope(atlantis)
})

// Heights above the ground: the railing, the slats or the steel frame of the roof terrace.
for (const [name, cafe, top, open] of [['Loore', loore, 4.3], ['Väike Kuuba', vaikeKuuba, 4.4], ['The middle pavilion', riverPavilion, 4.2], ['TOKO', toko, 6.1, true]]) {
  test(`${name} is ${open ? 'open' : 'closed'} in winter`, () => {
    const site = siteOf(cafe.ids[0])
    const { near } = checkLandmark(cafe, site, { top, within: 0.4, outside: 4.8, budget: 12000, farBudget: 4000 })
    const levels = near.ctx.window.win.filter((_, i) => i % 16 === 3)
    assert.ok(levels.length && levels.every((v) => (open ? v > 0.5 : v < 0.2)))
    checkSlope(cafe)
  })
}

test('the summer cafes leave the promenade and the park path open', () => {
  const cafes = [loore, vaikeKuuba, riverPavilion, toko].map((cafe) => buildLandmark(cafe, siteOf(cafe.ids[0])).ctx.colliders)
  const { roads } = loadCity()
  const through = (x, z) => roads.filter((road) => road.kind === 'footway' && road.line.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.1)).map((road) => road.line)
  const ways = [...through(249.3, 42.8), ...through(245.8, -98.5)]
  assert.ok(ways.length >= 2)
  for (const way of ways) {
    for (let i = 1; i < way.length; i++) {
      for (let t = 0; t <= 1; t += 0.02) {
        const [x, z] = [0, 1].map((k) => way[i - 1][k] + (way[i][k] - way[i - 1][k]) * t)
        const hit = cafes.flat().find((c) => (c.ring ? inside(c.ring, x, z) || c.ring.some((p, k) => distanceToSegment(x, z, p, c.ring[(k + 1) % c.ring.length]) < 0.4) : Math.hypot(x - c.x, z - c.z) < c.r + 0.4))
        assert.equal(hit, undefined, `${x}, ${z}`)
      }
    }
  }
})

/** Share of lit panes. An office at five in the evening is neither dark nor full. */
const litShare = ({ ctx }) => {
  const levels = ctx.window.win.filter((_, i) => i % 16 === 3)
  return levels.filter((v) => v > 0.1).length / levels.length
}

// The canopy of Tasku reaches 3.6 m out from the doors, and its steel truss stands higher than the roof sign.
for (const [name, landmark, top, outside = 1.2] of [['Plasku', plasku, 52], ['Tasku', tasku, 29.6, 3.75], ['Hotel Dorpat', dorpat, 22.3]]) {
  test(`${name} has a natural pattern of lit rooms`, () => {
    const { near } = checkLandmark(landmark, siteOf(landmark.ids[0]), { top, outside, rings: landmark.stairTower ? [landmark.stairTower()] : [] })
    assert.ok(litShare(near) > 0.2 && litShare(near) < 0.75, `lit ${litShare(near)}`)
    checkSlope(landmark)
  })
}

test('Vanemuine has its stage tower and a canopy in front', () => {
  // The canopy is longer than the front and covers the stairs on both sides.
  const { near } = checkLandmark(vanemuine, siteOf(vanemuine.ids[0]), { top: 32.2, outside: 10.5, rings: [...vanemuine.keepOut(), ...vanemuine.lawnPosts(), vanemuine.stairsArea()] })
  assert.ok(litShare(near) > 0.2 && litShare(near) < 0.75, `lit ${litShare(near)}`)
  checkSlope(vanemuine)
})

test('people walk below the glass box of the concert hall up to its doors', () => {
  const site = siteOf(vanemuine.ids[0])
  const { near } = checkLandmark(vanemuine, site, { top: 32.2, outside: 10.5, rings: [...vanemuine.keepOut(), ...vanemuine.lawnPosts(), vanemuine.stairsArea()] })
  const solid = (x, z) => near.ctx.colliders.some((c) => c.ring && inside(c.ring, x, z))
  // Between the columns, then inside the foyer above the street, the hall and the theatre.
  assert.ok(!solid(78.3, 376))
  for (const place of [[62, 385], [75, 395], [100, 420], [113, 402]]) assert.ok(solid(...place), String(place))
})

test('Tigutorn is a cheap shape for the skyline', () => {
  checkLandmark(tigutorn, siteOf(tigutorn.ids[0]), { top: 89.9, budget: 6000 })
  checkSlope(tigutorn)
})
