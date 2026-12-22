import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../src/geo/polygon.js'
import * as atlantis from '../src/landmarks/atlantis.js'
import * as dorpat from '../src/landmarks/dorpat.js'
import * as plasku from '../src/landmarks/plasku.js'
import * as tasku from '../src/landmarks/tasku.js'
import * as tigutorn from '../src/landmarks/tigutorn.js'
import * as turuhoone from '../src/landmarks/turuhoone.js'
import * as vanemuine from '../src/landmarks/vanemuine.js'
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

test('Atlantis has the round pavilion on columns towards the river', () => {
  const site = siteOf(atlantis.ids[0])
  // The 3D model is 2 m wider than the map at one corner.
  const { near } = checkLandmark(atlantis, site, { top: 11.7, outside: 2.3, rings: [atlantis.pavilion(site)] })
  assert.ok(near.ctx.colliders.length >= 4)
  checkSlope(atlantis)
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
  const { near } = checkLandmark(vanemuine, siteOf(vanemuine.ids[0]), { top: 32.2, outside: 10.5, rings: [...vanemuine.keepOut(), ...vanemuine.lawnPosts()] })
  assert.ok(litShare(near) > 0.2 && litShare(near) < 0.75, `lit ${litShare(near)}`)
  checkSlope(vanemuine)
})

test('people walk below the glass box of the concert hall up to its doors', () => {
  const site = siteOf(vanemuine.ids[0])
  const { near } = checkLandmark(vanemuine, site, { top: 32.2, outside: 10.5, rings: [...vanemuine.keepOut(), ...vanemuine.lawnPosts()] })
  const solid = (x, z) => near.ctx.colliders.some((c) => c.ring && inside(c.ring, x, z))
  // Between the columns, then inside the foyer above the street, the hall and the theatre.
  assert.ok(!solid(78.3, 376))
  for (const place of [[62, 385], [75, 395], [100, 420], [113, 402]]) assert.ok(solid(...place), String(place))
})

test('Tigutorn is a cheap shape for the skyline', () => {
  checkLandmark(tigutorn, siteOf(tigutorn.ids[0]), { top: 89.9, budget: 6000 })
  checkSlope(tigutorn)
})
