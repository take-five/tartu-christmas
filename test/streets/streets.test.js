import test from 'node:test'
import assert from 'node:assert/strict'
import { addBarrier } from '../../src/city/barriers.js'
import { inside } from '../../src/geo/polygon.js'
import { ACROSS, CELLS, Markings } from '../../src/city/markings/Markings.js'
import { PAVING_NAMES } from '../../src/city/streets/kinds.js'
import { cornerPiece, pavingOf, stripPieces } from '../../src/city/streets/paving.js'
import { addThing } from '../../src/city/streets/things.js'
import { ASPHALT, SLAB, surfaceOf } from '../../src/city/surfaces.js'
import { buildTile, createContext } from '../../src/tiles/buildTile.js'
import { loadCity } from '../centre.js'
import { go, walkerIn } from '../support/walk.js'

const city = loadCity()
const plain = loadCity({ streets: [] })
const NONE = { lines: [], stops: [], crossings: [], arrows: [] }

/** A context that writes down the meshes that get something, and the lights. */
function recorder() {
  const [drawn, lights] = [new Set(), []]
  const mesh = (name) => new Proxy({}, { get: () => () => { drawn.add(name) } })
  const ctx = { ...Object.fromEntries(['metal', 'glow', 'snow', 'plaster', 'fabric'].map((name) => [name, mesh(name)])), field: { add: (...a) => lights.push(a) }, colliders: [] }
  return { ctx, lights, drawn }
}

/** The kind of the described paving at a place, read from the map as the shader does it. */
function kindAt(x, z) {
  const [tx, tz] = [x, z].map((v) => Math.floor(v / 128))
  const map = new Markings(NONE, pavingOf(city.streets)).map(tx, tz)
  if (!map) return undefined
  const texel = (i) => map.subarray(i * 4, i * 4 + 4)
  const [px, pz] = [x - tx * 128, z - tz * 128]
  const [, , first, count] = texel(Math.floor(pz / 4) * CELLS + Math.floor(px / 4))
  let kind
  for (let i = 0; i < count; i++) {
    const [[ax, az, bx, bz], [w0, w1, k]] = [texel(first + i * 2), texel(first + i * 2 + 1)]
    const length = Math.hypot(bx - ax, bz - az)
    const [dx, dz] = [(bx - ax) / length, (bz - az) / length]
    const [s, d] = [(px - ax) * dx + (pz - az) * dz, (pz - az) * dx - (px - ax) * dz]
    if (s >= 0 && s <= length && Math.abs(d) <= w0 + ((w1 - w0) * s) / length) kind = PAVING_NAMES[k]
  }
  return kind
}

test('a strip lies to the right of its line, and has no gap in a bend', () => {
  // The way goes north, and the right side is east.
  assert.deepEqual(stripPieces([[0, 0], [0, -10]], 1, 3), [{ a: [2, 0], b: [2, -10], w0: 1, w1: 1 }])
  const [first, second] = stripPieces([[0, 0], [0, -10], [10, -20]], -3, -1)
  assert.ok(first.b[1] < -10 && Math.hypot(second.a[0] - 0, second.a[1] + 10) > 2)
})

test('four corners give a piece with a width at each end', () => {
  assert.deepEqual(cornerPiece([[0, 0], [10, 1], [10, 3], [0, 4]]), { a: [0, 2], b: [10, 2], w0: 2, w1: 1 })
})

test('each street has the paving that photos show', () => {
  const found = [[-29, -95], [-33.3, -95], [-24.9, -97], [60, -19], [60, -24.8], [64, -13.3], [166, 205], [160, 208], [76, 103.3], [38, 60]].map(([x, z]) => kindAt(x, z))
  assert.deepEqual(found, ['brown', 'grey', 'red', 'setts', undefined, 'slabs', 'rose', 'herringbone', 'rose', 'grey'])
  // Gildi has asphalt between its pavements, and the park has no description.
  assert.deepEqual([[40, -164], [-20, -186.7]].map(([x, z]) => kindAt(x, z)), ['grey', 'red'])
  assert.deepEqual([kindAt(-20, -182.6), kindAt(150, 100)], [undefined, undefined])
})

test('a tile without paving has no more data than before', () => {
  assert.equal(new Markings(NONE, pavingOf(city.streets)).map(9, 9), null)
  assert.equal(new Markings(NONE, pavingOf(city.streets)).map(0, 0).length % (ACROSS * 4), 0)
})

test('Rüütli has no lamp posts, because its lamps hang on walls and cables', () => {
  const rings = city.streets.filter((s) => !s.lamps).flatMap((s) => s.lampsKnown ?? []).map(({ ring }) => ring)
  const posts = (c) => c.lamps.filter(({ x, z }) => rings.some((ring) => inside(ring, x, z)))
  assert.ok(posts(plain).length > 10)
  assert.equal(posts(city).length, 0)
  // Lamps elsewhere stay where they were.
  const described = city.streets.flatMap((s) => s.lamps ?? []).filter(({ at }) => Math.hypot(...at) > 700).length
  const away = (c) => c.lamps.filter(({ x, z }) => Math.hypot(x, z) > 700).length
  assert.equal(away(city), away(plain) + described)
  const lights = buildTile(-1, -1, true, city).lights
  assert.ok(city.things.filter((t) => t.kind === 'cableLamp').length > 8 && lights.length)
})

test('the things add no draw call except one for a hedge, and little to draw', () => {
  for (const [tx, tz] of [[-1, -1], [0, 0], [1, 1], [0, -1]]) {
    const [now, before] = [city, plain].map((c) => buildTile(tx, tz, true, c).parts)
    const hedge = city.of('barriers', tx, tz).some((b) => b.kind === 'hedge') ? ['hedge'] : []
    assert.deepEqual(Object.keys(now).sort(), [...new Set([...Object.keys(before), ...hedge])].sort())
    const size = (parts) => Object.values(parts).reduce((sum, { arrays }) => sum + arrays.index.length / 3, 0)
    assert.ok(size(now) < size(before) * 1.1, `${tx}, ${tz}: ${size(before)} to ${size(now)}`)
  }
})

test('Ülikooli has the lamps, posts and signs of the photos, and asphalt beside the university', () => {
  const street = city.streets.find(({ name }) => name === 'Ülikooli')
  const count = (kind) => street.things.filter((t) => t.kind === kind).length
  assert.ok(count('globeLamp') > 5 && count('hookLantern') === 1 && count('pylon') === 5 && count('chainPost') > 15 && count('roadSign') > 1)
  const roads = city.roads.filter((r) => r.name === 'Ülikooli')
  const kindOf = (z) => surfaceOf(roads.find((r) => r.line.some((p, i) => i && Math.min(p[1], r.line[i - 1][1]) <= z && z <= Math.max(p[1], r.line[i - 1][1]) && Math.abs(p[0] + 115) < 25)))
  assert.deepEqual([kindOf(-120), kindOf(-50)], [ASPHALT, SLAB])
})

test('a lamp of each new kind gives light, and far away it is still there', () => {
  for (const kind of ['globeLamp', 'hookLantern', 'pylon']) for (const near of [true, false]) {
    const { ctx, lights, drawn } = recorder()
    addThing(ctx, { kind, at: [0, 0], facing: 90 }, () => 0, near)
    assert.equal(lights.length, 1, kind)
    assert.ok(drawn.has('metal') && drawn.has('glow'), `${kind}, near ${near}`)
  }
})

test('the museum women stand there once', () => {
  assert.ok(plain.statues.some(({ x, z }) => Math.hypot(x - 112.7, z + 57.7) < 4))
  assert.ok(!city.statues.some(({ x, z }) => Math.hypot(x - 112.7, z + 57.7) < 4))
})

test('the player can walk along each street', () => {
  for (const line of [[[-6, -26], [-32, -105], [-53.4, -177], [-69, -227], [-87, -281]], [[20, 16], [57, 83], [100, 130], [108, 138], [158, 197.5], [189, 234.5]], [[-26, -20.5], [0, -25]], [[-15, 23], [2, 18.5]],
    // Ülikooli in the middle of the road, from Munga to Vanemuise.
    [[-141, -197], [-126.6, -164.6], [-128, -155.4], [-118, -85.9], [-93.8, -28.8], [-86.7, -9.5], [-44.5, 42], [2.8, 116.5], [42, 182.7], [95.5, 248.4], [138, 297]],
    // Both sides of Kompanii.
    [[13.2, -240], [28.5, -190], [40, -152]], [[62, -108], [80, -80]],
    // Both sides of Gildi.
    [[-112, -164], [-60, -172.5]], [[-45, -182.8], [25, -194]],
    // Between the town hall and the hill.
    [[-70.5, 12], [-57, -4.5], [-31, -19], [-6, -22]]]) {
    const w = walkerIn(city)(...line[0])
    for (const p of line.slice(1)) assert.equal(go(w, ...p, 60), true, `to ${p}, stopped at ${w.x}, ${w.z}`)
  }
})

test('a wall that photos no longer show is gone, and a described fence stands and is an obstacle', () => {
  const lot = [48.5, -127.6]
  const touches = (c, [x, z]) => c.barriers.some(({ line }) => line.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.1))
  const changed = loadCity({ streets: [{ name: 'Kompanii', gone: [{ at: lot }], fences: [{ line: [[50, -126], [55, -118]], height: 1.8 }] }] })
  assert.ok(touches(plain, lot))
  assert.ok(!touches(changed, lot))
  assert.equal(changed.barriers.length, plain.barriers.length)
  assert.deepEqual(changed.barriers.find(({ line }) => line[0][0] === 50 && line[0][1] === -126), { kind: 'fence', line: [[50, -126], [55, -118]], height: 1.8 })
})

test('a closed fence is one wall near and far, and takes its colour from the file', () => {
  for (const near of [true, false]) {
    const drawn = {}
    const box = (name) => ({ box: (frame, s0, s1, y0, y1, d0, d1, colour) => { (drawn[name] ??= []).push(colour) } })
    const ctx = { ...Object.fromEntries(['plaster', 'wood', 'metal', 'snow', 'fabric'].map((name) => [name, box(name)])), colliders: [] }
    addBarrier(ctx, { kind: 'fence', line: [[700, -100], [702, -100]], height: 2, material: 'panel', colour: '#ffffff' }, { terrain: { ground: () => 0 }, roadLookup: { near: () => [] } }, near)
    assert.deepEqual(drawn, { plaster: [[1, 1, 1]] })
    assert.equal(ctx.colliders.length, 1)
  }
})

test('the page has each lamp post of a street file, also inside an outline of known lamps', () => {
  const described = city.streets.flatMap((s) => s.lamps ?? [])
  assert.deepEqual(described.filter(({ at: [x, z] }) => !city.lamps.some((l) => l.x === x && l.z === z)), [])
})

test('a gate with an arch has the wall above its round top', () => {
  const plasterAbove = (gate) => {
    const ctx = createContext()
    addBarrier(ctx, { kind: 'gardenWall', line: [[0, 0], [0, -5]], height: 4.5, colour: '#ffffff', gate: { x: 2.5, w: 2, h: 2, ...gate } }, { terrain: { ground: () => 0 } }, true)
    const { position } = ctx.builders.plaster
    const inGate = Array.from({ length: position.length / 3 }, (_, i) => position.slice(i * 3, i * 3 + 3)).filter(([, , z]) => z < -1.6 && z > -3.4)
    return inGate.length ? Math.min(...inGate.map(([, y]) => y)) : null
  }
  assert.equal(plasterAbove({}), null)
  // The curve starts at 2 m at its sides, and the test looks 0.1 m inside them.
  const lowest = plasterAbove({ arch: true })
  assert.ok(lowest > 2 && lowest < 3, `the wall above the gate starts at ${lowest} m`)
})

test('a garden wall has open arches with bars near the player, and is an obstacle everywhere', () => {
  // The face looks to the west, and the arch is in the middle.
  const wall = { kind: 'gardenWall', line: [[0, 0], [0, -10]], height: 3, colour: '#ffffff', arches: [{ x: 5, y: 1, w: 1.2, h: 0.4 }], piers: [{ x: 0.5, w: 1, h: 3.2 }], gate: { x: 8.5, w: 2, h: 2 } }
  const flat = { terrain: { ground: () => 0 } }
  /** The plaster triangles that a line of sight along x meets at a place of the wall. */
  const met = ({ builders: { plaster: { position, index } } }, y, z) => {
    let hits = 0
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = index.slice(t, t + 3).map((i) => [position[i * 3 + 1], position[i * 3 + 2]])
      const side = ([py, pz], [qy, qz]) => (qy - py) * (z - pz) - (qz - pz) * (y - py)
      const s = [side(a, b), side(b, c), side(c, a)]
      if (s.every((v) => v > 1e-9) || s.every((v) => v < -1e-9)) hits++
    }
    return hits
  }
  for (const near of [true, false]) {
    const ctx = createContext()
    addBarrier(ctx, wall, flat, near)
    assert.deepEqual(ctx.colliders, [{ from: [0, 0], to: [0, -10], r: 0.2 }])
    assert.equal(met(ctx, 1.51, -5.03), near ? 0 : 2)
    assert.equal(met(ctx, 0.51, -5.03), 2)
    assert.equal(met(ctx, 1.51, -8.53), 0)
    assert.equal(ctx.builders.metal.index.length > 0, near)
  }
})
