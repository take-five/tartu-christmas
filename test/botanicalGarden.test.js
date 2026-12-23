import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceToSegment, inside } from '../src/geo/polygon.js'
import { roadWidth } from '../src/city/roads.js'
import * as garden from '../src/landmarks/botanicalGarden.js'
import { inGarden } from '../src/landmarks/garden/outline.js'
import { Streets } from '../src/traffic/Streets.js'
import { unpack } from '../src/vehicles/parked/look.js'
import { loadCity } from './centre.js'
import { buildLandmark } from './support/landmark.js'
import { go, walkerIn } from './support/walk.js'
import { readPaths } from './town/paths.js'
import { loadTown, read } from './town/town.js'

const city = loadCity()
const pond = city.water.find((w) => w.name === 'Botaanikaaia tiik')
const inPond = (x, z) => inside(pond.ring, x, z) && !pond.holes.some((h) => inside(h, x, z))
const site = (id) => city.landmarks.find((l) => l.id === id)
const [BRIDGE, ROTUNDA, GATE] = garden.ids

test('no car stands or drives in the garden, because its ways are footpaths', () => {
  const parked = Object.entries(read('parked')).flatMap(([key, list]) => unpack(key, list))
  assert.deepEqual(parked.filter(({ x, z }) => inGarden(x, z)).map(({ x, z }) => [x, z]), [])
  const streets = new Streets(read('traffic'))
  const lanes = streets.list.flatMap(({ id, back }) => (back ? [id, -id] : [id]).flatMap((way) => streets.lanes(way)))
  assert.deepEqual(lanes.filter(({ line }) => Array.from(line.x).some((x, i) => inGarden(x, line.z[i]))), [])
  assert.deepEqual(city.roads.filter((r) => r.kind === 'service' && r.line.every(([x, z]) => inGarden(x, z))), [])
})

test('the garden has more trees than the map, and none stands on a path, on the ice or at a statue', () => {
  const trees = city.trees.filter(([x, z]) => inGarden(x, z))
  const plain = loadCity({ streets: [] }).trees.filter(([x, z]) => inGarden(x, z))
  assert.ok(trees.length >= plain.length + 15, `${plain.length} to ${trees.length}`)
  const plants = [...trees, ...city.things.filter(({ kind, at }) => ['bush', 'thuja', 'willow', 'boulder'].includes(kind) && inGarden(...at)).map(({ at }) => at)]
  assert.ok(plants.length > trees.length + 80, `${plants.length}`)
  for (const [x, z] of plants) {
    assert.ok(!inPond(x, z), `${x}, ${z} is on the ice`)
    for (const r of city.roadLookup.at(x, z, 4)) if (!r.area && !r.bridge) r.line.slice(1).forEach((b, i) => assert.ok(distanceToSegment(x, z, r.line[i], b) > roadWidth(r) / 2 + 0.15, `${x}, ${z} is on a path`))
  }
  for (const s of city.statues.filter((s) => inGarden(s.x, s.z))) assert.ok(!plants.some(([x, z]) => Math.hypot(x - s.x, z - s.z) < 0.9), `${s.x}, ${s.z}`)
})

test('each hand-made part is small, and has less detail from far away', () => {
  for (const [id, most] of [[BRIDGE, 2600], [ROTUNDA, 2600], [GATE, 6000]]) {
    const [near, far] = [false, true].map((isFar) => buildLandmark(garden, { ...site(id), far: isFar }))
    assert.ok(near.numbers.every(Number.isFinite) && far.numbers.every(Number.isFinite), `${id}`)
    assert.ok(near.triangles < most && far.triangles < near.triangles / 2, `${id}: ${near.triangles} and ${far.triangles}`)
    assert.deepEqual(far.ctx.colliders, near.ctx.colliders)
    assert.deepEqual(far.ctx.field.lights, near.ctx.field.lights)
  }
})

test('the bridge is an arch above the ice', () => {
  const { terrain } = city
  const [middle, west, east] = [[-42.4, -574.4], [-45.7, -573], [-39.2, -575.8]].map(([x, z]) => terrain.walk(x, z, 60))
  assert.ok(middle > pond.level + 1 && middle > west + 0.3 && middle > east + 0.3, `${west}, ${middle}, ${east}`)
})

test('the player can walk from the gate on Lai to the pond, over the bridge and into the rotunda', () => {
  const w = walkerIn(city)(-54.2, -426.6)
  for (const p of [[-56.3, -431.1], [-59.1, -444.9], [-62.9, -460.5], [-24.6, -467.2], [-20.2, -476.5], [-23.2, -488.8], [-39, -499], [-45.6, -518], [-44.4, -540], [-42.6, -556], [-47.8, -572], [-37.5, -576.5], [-33.1, -578.6]]) {
    assert.equal(go(w, ...p, 90), true, `to ${p}, stopped at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`)
  }
})

test('the feet of the player stay on the planks of the bridge in both directions', () => {
  const ends = [[-50.1, -571.2], [-35.4, -577.4]]
  for (const [start, end] of [ends, ends.toReversed()]) for (const side of [-0.4, 0, 0.4]) {
    const w = walkerIn(city)(start[0], start[1] + side)
    let lowest = Infinity
    const move = w.move.bind(w)
    w.move = (dx, dz) => {
      move(dx, dz)
      if (w.x > -46.4 && w.x < -38.7) lowest = Math.min(lowest, w.floor)
    }
    assert.equal(go(w, end[0], end[1] + side), true, `stopped at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`)
    assert.ok(lowest > pond.level + 0.7, `from ${start}: the feet were at ${lowest.toFixed(2)}`)
  }
})

test('the player cannot walk on the ice through the low bridge', () => {
  const w = walkerIn(city)(-40.9, -570.5)
  assert.ok(Math.abs(w.floor - pond.level) < 0.1, `${w.floor}`)
  assert.equal(go(w, -44.1, -578.2, 12), false)
})

test('people walk in the garden', () => {
  const paths = [[0, 0], [-1, 0], [0, -1], [-1, -1]].flatMap(([i, k]) => readPaths(i, k, loadTown([i, k]).terrain))
  const length = paths.flatMap(({ line }) => line.slice(1).map((b, i) => (inGarden(b[0], b[1]) ? Math.hypot(b[0] - line[i][0], b[1] - line[i][1]) : 0))).reduce((a, b) => a + b, 0)
  assert.ok(length > 600, `${length}`)
})
