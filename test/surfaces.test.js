import test from 'node:test'
import assert from 'node:assert/strict'
import { ASPHALT, KERB, SLAB, SOFT, STONE, surfaceLayers, surfaceOf } from '../src/city/surfaces.js'
import { distanceToSegment, inside } from '../src/geo/polygon.js'
import { place } from '../src/square/layout.js'
import { loadCity } from './centre.js'

const city = loadCity()
const NAMES = new Map([[SOFT, 'soft'], [ASPHALT, 'asphalt'], [SLAB, 'slab'], [STONE, 'stone'], [KERB, 'kerb']])
const covers = ({ ring, holes = [], line, width }, x, z) => (ring
  ? inside(ring, x, z) && !holes.some((h) => inside(h, x, z))
  : line.some((p, i) => i && distanceToSegment(x, z, line[i - 1], p) < width / 2))
const groundAt = (x, z) => NAMES.get(surfaceLayers(city, [x - 1, x + 1, z - 1, z + 1]).findLast((l) => covers(l, x, z))?.kind ?? SOFT)

test('each street has the surface that photos show', () => {
  const found = {
    kompanii: groundAt(63, -115.4), gildi: groundAt(-20, -182.6), munga: groundAt(-29.5, -238.3), jaani: groundAt(-162.5, -243.9),
    vabaduse: groundAt(128.1, -124.9), riia: groundAt(216.8, 382.3), baeri: groundAt(-580, 83.8), narva: groundAt(366.9, -142.4),
    ruutli: groundAt(-51.5, -164.6), kyyni: groundAt(70.2, 98.8), university: groundAt(-121.5, -119.6),
    lossi: groundAt(-159.1, 10.4), vallikraavi: groundAt(-83.6, 234.8), lutsuEast: groundAt(-141.9, -300.4),
  }
  assert.deepEqual(found, {
    kompanii: 'asphalt', gildi: 'asphalt', munga: 'asphalt', jaani: 'asphalt', vabaduse: 'asphalt', riia: 'asphalt', baeri: 'asphalt', narva: 'asphalt',
    ruutli: 'slab', kyyni: 'slab', university: 'slab',
    lossi: 'stone', vallikraavi: 'stone', lutsuEast: 'stone',
  })
})

test('the market is cobblestone from facade to facade', () => {
  for (let u = -20; u < 110; u += 5) for (const v of [-18, -9, 0, 9, 18]) assert.equal(groundAt(...place(u, v)), 'stone', `at ${u}, ${v}`)
})

test('a street without a tag is asphalt, and a path is not', () => {
  const line = [[-700, -200], [-690, -200]]
  assert.equal(surfaceOf({ kind: 'residential', line }), ASPHALT)
  assert.equal(surfaceOf({ kind: 'footway', line }), ASPHALT)
  assert.equal(surfaceOf({ kind: 'footway', line: [[-100, -100], [-90, -100]] }), SLAB)
  assert.equal(surfaceOf({ kind: 'path', line }), SOFT)
  assert.equal(surfaceOf({ kind: 'path', surface: 'asphalt', line }), ASPHALT)
})

test('every surface tag of the map is known', () => {
  const unknown = city.roads.filter((r) => r.surface && !r.steps && surfaceOf({ kind: 'path', surface: r.surface, line: r.line }) === SOFT)
  assert.deepEqual([...new Set(unknown.map((r) => r.surface))].sort(), ['compacted', 'dirt', 'fine_gravel', 'grass', 'grass_paver', 'gravel', 'ground', 'pebblestone', 'unpaved'])
})

test('a kerb is beside a street and not across a crossing', () => {
  const [x, z, dx, dz] = [63, -115.4, 0.786, -0.614]
  const across = Array.from({ length: 160 }, (_, i) => groundAt(x + (i - 80) * 0.05 * dx, z + (i - 80) * 0.05 * dz))
  assert.ok(across.includes('kerb'))
  assert.equal(groundAt(32.1, -191.2), 'asphalt', 'Kompanii and Gildi')
})

test('a cobbled path in a park has no kerb', () => {
  const path = city.roads.find((r) => r.kind === 'footway' && surfaceOf(r) === STONE && city.parks.some((p) => r.line.every(([x, z]) => inside(p.ring, x, z))))
  const layers = surfaceLayers(city, [path.line[0][0] - 9, path.line[0][0] + 9, path.line[0][1] - 9, path.line[0][1] + 9]).filter((l) => l.line === path.line)
  assert.deepEqual(layers.map((l) => NAMES.get(l.kind)), ['slab', 'stone'])
})
