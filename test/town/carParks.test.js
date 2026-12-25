import test from 'node:test'
import assert from 'node:assert/strict'
import { clearedWidth, isAisle, isCarPark } from '../../src/city/carParks.js'
import { ASPHALT, SLAB, SOFT, surfaceLayers } from '../../src/city/surfaces.js'
import { BAY } from '../../src/city/markings/sizes.js'
import { Markings } from '../../src/city/markings/Markings.js'
import { distanceToSegment, inside } from '../../src/geo/polygon.js'
import { at } from '../../src/landmarks/lounakeskus/plan.js'
import { loadTown, read } from './town.js'

const city = loadTown([-4, 3], [-4, 2], [3, 1], [3, 0], [1, -3], [1, -2])
const roads = [...city.town.chunks.values()].flatMap((c) => c.roads)
const aisles = roads.filter((r) => isAisle(r, city))
const file = read('markings')

test('the lanes of a car park are wide enough for two cars, and other small roads stay narrow', () => {
  const services = roads.filter((r) => r.kind === 'service' && !r.area)
  assert.ok(aisles.length > 40 && aisles.length < services.length * 0.8, `${aisles.length} of ${services.length}`)
  assert.ok(aisles.every((r) => clearedWidth(r, city) >= 6))
  assert.ok(services.filter((r) => !aisles.includes(r)).every((r) => clearedWidth(r, city) < 6 || r.width || r.lanes))
})

test('the lanes at Lõunakeskus and the square before its doors are cleared', () => {
  const near = (x, z) => aisles.some(({ line }) => line.some((p, i) => i && distanceToSegment(x, z, line[i - 1], p) < 3))
  for (const [s, d] of [[126, 75], [120, 42], [165, 30], [-79, 0]]) assert.ok(near(...at(s, d)), `${s}, ${d}`)
  const [x, z] = at(121, 10)
  assert.ok(city.roadLookup.at(x, z).some((r) => r.cleared && inside(r.line, x, z)))
  const kinds = surfaceLayers(city, [x - 1, x + 1, z - 1, z + 1]).filter((l) => l.ring && inside(l.ring, x, z)).map((l) => l.kind)
  assert.deepEqual(kinds.at(-1), SLAB)
})

test('a car park of grass or gravel is not cleared', () => {
  const soft = roads.filter((r) => r.area && r.kind === 'service' && !isCarPark(r))
  assert.ok(soft.every((r) => /gravel|unpaved|grass|dirt|compacted|ground/.test(r.surface)))
  assert.ok(roads.some(isCarPark) && ASPHALT !== SOFT)
})

test('spaces have lines, and no line crosses the middle of a lane or a house', () => {
  const rows = file.bays.map(([x, z, angle, count]) => ({ a: [x / 10, z / 10], b: [x / 10 + Math.cos(angle / 1000) * count * BAY.period, z / 10 + Math.sin(angle / 1000) * count * BAY.period], count })).filter(({ a }) => city.town.at(...a))
  assert.ok(rows.length > 100, `${rows.length}`)
  for (const { a, b, count } of rows) {
    assert.ok(count >= 3 && Number.isInteger(count))
    const middle = [0, 1].map((k) => (a[k] + b[k]) / 2)
    assert.ok(!city.buildingLookup.at(...middle).some((h) => inside(h.ring, ...middle)))
    assert.ok(!aisles.some(({ line }) => line.some((p, i) => i && distanceToSegment(...middle, line[i - 1], p) < 2)), `${middle}`)
  }
  const strokes = new Markings({ lines: [], stops: [], crossings: [], arrows: [], bays: [[10, 100, 0, 2]] }).ground.get('0,0')
  assert.equal(strokes.length, 1)
  assert.ok(Math.abs(strokes[0].b[0] - strokes[0].a[0] - 5.3) < 1e-9, 'two spaces and the last line')
  assert.equal(strokes[0].w0 * 2, BAY.deep)
})
