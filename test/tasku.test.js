import test from 'node:test'
import assert from 'node:assert/strict'
import { wallOf } from '../src/city/facade.js'
import { MeshBuilder } from '../src/geo/MeshBuilder.js'
import { area, distanceToSegment, inside } from '../src/geo/polygon.js'
import { widthOf } from '../src/landmarks/parts/lettering.js'
import * as tasku from '../src/landmarks/tasku.js'
import { NAMES } from '../src/landmarks/tasku/letters.js'
import { SIGNS, WINDOW_SIGNS, shopNames, windowNames } from '../src/landmarks/tasku/names.js'
import { BEYOND, CANOPY, PANELS_END, SOOLA, TERRACE, TURU, masses } from '../src/landmarks/tasku/plan.js'
import { loadCity } from './centre.js'
import { checkLandmark } from './support/landmark.js'

const city = loadCity()
const { module, ...site } = city.landmarks.find((l) => l.id === tasku.ids[0])
const base = Math.max(...site.ring.map(([x, z]) => city.terrain.ground(x, z)))
const turu = wallOf(site.ring, TURU)

/** Distance along the wall, height above the ground and distance in front of the wall. */
const inWall = (wall, [x, y, z]) => {
  const [ox, , oz] = wall.at(0, 0)
  const [u, v] = [x - ox, z - oz]
  return [u * wall.r[0] + v * wall.r[1], y - base, u * wall.n[0] + v * wall.n[1]]
}
const points = (values) => Array.from({ length: values.length / 3 }, (_, i) => values.slice(i * 3, i * 3 + 3))
const streets = (name) => city.roads.filter((r) => r.name === name).flatMap((r) => r.line.slice(1).map((b, i) => [r.line[i], b]))
const toStreet = (name, wall) => {
  const [x, , z] = wall.at(wall.length / 2, 0)
  return Math.min(...streets(name).map(([a, b]) => distanceToSegment(x, z, a, b)))
}

test('the panel wall faces Turu street and the other front faces Soola street', () => {
  assert.ok(toStreet('Turu', turu) < 40 && toStreet('Turu', turu) < toStreet('Riia', turu))
  const [x, , z] = turu.at(turu.length / 2, 0, 20)
  assert.ok(Math.min(...streets('Turu').map(([a, b]) => distanceToSegment(x, z, a, b))) < toStreet('Turu', turu), 'it looks towards the street')
  const soola = wallOf(site.ring, SOOLA)
  assert.ok(toStreet('Soola', soola) < 25 && toStreet('Soola', soola) < toStreet('Turu', soola))
})

test('Tasku stays inside its triangle share and below the measured roof', () => {
  const { near } = checkLandmark(tasku, site, { top: base + 29.6, outside: 3.75, budget: 45000 })
  assert.ok(near.ctx.bulbs.position.length / 3 < 6500, `${near.ctx.bulbs.position.length / 3} lamps`)
  assert.deepEqual(near.ctx.colliders.map(({ ring }) => ring), [site.ring], 'people walk below the canopy')
})

test('the obstacle of all houses of the mall follows their outlines', () => {
  const [low, tall] = [1526348504, 30237695].map((id) => city.landmarks.find((l) => l.id === id).ring)
  const isIn = (ring, [x, z]) => ring.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.02)
  for (const p of BEYOND) assert.ok(isIn(low, p) || isIn(tall, p), `${p}`)
  // The corners inside the mall and three corners of the round wall are missing.
  assert.equal(BEYOND.filter((p) => isIn(low, p)).length, low.length - 4)
  assert.equal(BEYOND.filter((p) => isIn(tall, p)).length, tall.length - 5)
})

test('the roofs of different heights cover the outline', () => {
  const all = masses(site.ring)
  for (const [name, ring] of Object.entries(all)) assert.ok(area(ring) > 0, name)
  const sum = area(all.main) + area(all.podium) + area(all.strip)
  assert.ok(Math.abs(sum - area(site.ring)) < 15, `${sum} and ${area(site.ring)}`)
  // The terrace above the panels is low, and the block beside the frame has the full height.
  const at = (s, depth) => turu.at(s, 0, -depth).filter((_, i) => i !== 1)
  assert.ok(inside(all.podium, ...at(25, 3)) && !inside(all.main, ...at(25, 3)))
  assert.ok(inside(all.main, ...at(25, 6)) && inside(all.main, ...at(50, 1)))
})

test('the names stand on the panels, and no name covers another one', () => {
  const builders = { glow: new MeshBuilder(), metal: new MeshBuilder() }
  shopNames(builders, turu, { base, d: 0.22 })
  for (const p of points(builders.glow.position)) {
    const [s, y, d] = inWall(turu, p)
    assert.ok(s > 11.8 && s < PANELS_END - 0.1, `along the wall ${s}`)
    assert.ok(y > CANOPY.top + 0.5 && y < TERRACE - 0.6, `height ${y}`)
    assert.ok(d >= 0.21 && d < 0.4, `distance from the wall ${d}`)
  }
  const box = ({ s, y, width, height }) => [s - width / 2, s + width / 2, y, y + height]
  for (const [i, a] of SIGNS.entries()) for (const b of SIGNS.slice(i + 1)) {
    const [p, q] = [box(a), box(b)]
    assert.ok(p[1] <= q[0] || q[1] <= p[0] || p[3] <= q[2] || q[3] <= p[2], `${a.text} and ${b.text}`)
  }
})

test('the names on the shop windows are on the glass', () => {
  const builders = { glow: new MeshBuilder() }
  windowNames(builders, turu, { base, d: -0.12 })
  for (const p of points(builders.glow.position)) {
    const [s, y, d] = inWall(turu, p)
    assert.ok(s > 0 && s < PANELS_END && y > 0.4 && y < 2.7 && Math.abs(d) < 0.15, `${s} ${y} ${d}`)
  }
  for (const { text } of [...SIGNS, ...WINDOW_SIGNS]) assert.ok(widthOf(text, NAMES) > 0, text)
})

test('strings of white lamps hang on the canopy and on the top of the panels', () => {
  const { near } = checkLandmark(tasku, site, { top: base + 29.6, outside: 3.75, budget: 45000 })
  const lamps = points(near.ctx.bulbs.position).map((p) => inWall(turu, p)).filter(([s, , d]) => s > 0 && s < turu.length && d > 0 && d < 2.2)
  for (const [y0, y1, d0, d1, end] of [[CANOPY.top - 0.5, CANOPY.top + 0.1, CANOPY.reach, CANOPY.reach + 0.2, 63], [TERRACE - 0.5, TERRACE + 0.2, 0.2, 0.5, 42]]) {
    const row = lamps.filter(([, y, d]) => y > y0 && y < y1 && d > d0 && d < d1).map(([s]) => s).sort((a, b) => a - b)
    assert.ok(row.length > end * 8, `${row.length} lamps`)
    assert.ok(row[0] < 1 && row.at(-1) > end - 1)
    row.slice(1).forEach((s, i) => assert.ok(s - row[i] < 0.6, `no lamp from ${row[i]} to ${s}`))
  }
})
