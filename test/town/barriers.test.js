import test from 'node:test'
import assert from 'node:assert/strict'
import { addBarrier, openParts } from '../../src/city/barriers.js'
import { METRES, SIDE, hedgePicture } from '../../src/city/fences/hedge/picture.js'
import { boxOf } from '../../src/geo/Lookup.js'
import { distanceToSegment, inside } from '../../src/geo/polygon.js'
import { buildTile, createContext } from '../../src/tiles/buildTile.js'
import { TILE, tileOf } from '../../src/tiles/grid.js'
import { createWorld } from '../../tools/ways/world.mjs'
import { index, loadTown } from './town.js'

const city = loadTown(...index.chunks)
const chunks = [...city.town.chunks.values()]
const all = chunks.flatMap((c) => c.barriers)
const lengthOf = ({ line: [[x0, z0], [x1, z1]] }) => Math.hypot(x1 - x0, z1 - z0)
const placeOf = ({ line: [a, b] }, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

test('the town has the fences, walls and hedges of the map', () => {
  const total = (kind) => all.filter((b) => b.kind === kind).reduce((sum, b) => sum + lengthOf(b), 0) / 1000
  assert.ok(total('fence') > 70, `${total('fence')} km of fences`)
  assert.ok(total('hedge') > 12, `${total('hedge')} km of hedges`)
  assert.ok(total('wall') > 4, `${total('wall')} km of walls`)
})

test('no barrier of the town closes a way or stands in a house', () => {
  const wrong = all.filter((b) => {
    const roads = city.roadLookup.near(boxOf(b.line, 2)).filter((r) => !r.area)
    const parts = openParts(b.line, roads)
    if (parts.length !== 1 || Math.abs(parts[0].s1 - parts[0].s0 - lengthOf(b)) > 0.4) return true
    const [x, z] = placeOf(b)
    return city.buildingLookup.at(x, z).some(({ ring }) => inside(ring, x, z) && ring.every((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length]) > 0.15))
  })
  assert.deepEqual(wrong.slice(0, 5), [])
})

test('a barrier reaches at most one step beyond its tile, because near and far tiles draw it differently', () => {
  const wrong = all.filter((b) => {
    const tile = tileOf(...placeOf(b))
    return b.line.some((p) => p.some((v, i) => v < tile[i] * TILE - 0.3 || v > (tile[i] + 1) * TILE + 0.3))
  })
  assert.deepEqual(wrong.slice(0, 5), [])
})

test('a fence of the town is an obstacle with a name, and a far tile has no more parts because of it', () => {
  const fence = all.find((b) => b.kind === 'fence' && b.material === 'boards' && lengthOf(b) > 8)
  const [x, z] = placeOf(fence)
  const world = createWorld(city)
  assert.ok(world.collidersAround(x, z).some((c) => c.kind === 'fence' && c.from))
  const tile = tileOf(x, z)
  const names = (near) => Object.keys(buildTile(...tile, near, city).parts)
  assert.ok(!names(false).some((n) => ['wood', 'metal', 'fabric'].includes(n)))
  assert.ok(x >= tile[0] * TILE)
})

const flat = { terrain: { ground: () => 0 }, roadLookup: { near: () => [] } }
const draw = (barrier, near, city = flat) => {
  const ctx = createContext({ merged: !near })
  addBarrier(ctx, { kind: 'fence', line: [[0, 0], [4.8, 0]], height: 1.6, ...barrier }, city, near)
  const count = (name) => ctx.builders[name]?.index.length / 3
  return { ctx, count, top: Math.max(...ctx.builders.snow.position.filter((_, i) => i % 3 === 1)) }
}

test('each kind of fence costs few triangles, has snow on its top, and is an obstacle near and far', () => {
  for (const barrier of [{ material: 'boards' }, { material: 'planks', gate: true }, { material: 'mesh' }, { material: 'rods' }, { kind: 'guard_rail', height: 0.75 }, { kind: 'hedge' }]) {
    const [near, far] = [draw(barrier, true), draw(barrier, false)]
    const all = ({ ctx }) => Object.values(ctx.builders).reduce((sum, b) => sum + b.index.length / 3, 0)
    const name = JSON.stringify(barrier)
    assert.deepEqual(near.ctx.colliders, [{ from: [0, 0], to: [4.8, 0], r: barrier.kind === 'hedge' ? 0.4 : 0.05 }], name)
    assert.deepEqual(far.ctx.colliders, near.ctx.colliders, name)
    assert.ok(near.top > (barrier.height ?? 1.6) - 0.05 && near.top < (barrier.height ?? 1.6) + 0.3, `${name} snow at ${near.top}`)
    assert.ok(all(near) < 420, `${name} near: ${all(near)}`)
    assert.ok(all(far) <= 48, `${name} far: ${all(far)}`)
    assert.equal(near.ctx.plaster.surface, 0, 'the next wall keeps its own surface')
  }
})

test('thin wires and rods are not in far tiles, where they would flicker', () => {
  for (const material of ['mesh', 'rods']) assert.equal(draw({ material }, false).count('snow'), 0)
})

test('a hedge near the player is not a box: tips of twigs stand above an uneven body, and the snow on it is uneven', () => {
  const { ctx } = draw({ kind: 'hedge', colour: '#2f4a35' }, true)
  const { position, surf } = ctx.builders.hedge
  const corners = Array.from({ length: position.length / 3 }, (_, i) => ({ at: position.slice(i * 3, i * 3 + 3), layer: surf[i * 2], up: surf[i * 2 + 1] }))
  const heights = (list) => new Set(list.map(({ at }) => at[1].toFixed(2))).size
  const [body, tips] = [corners.filter((c) => c.up <= 1), corners.filter((c) => c.up === 2)]
  assert.ok(heights(body) > 12 && heights(tips) > 4)
  assert.ok(Math.min(...tips.map((c) => c.at[1])) > 1.5)
  assert.ok(corners.every((c) => c.layer === 1), 'needles')
  assert.ok(new Set(ctx.builders.snow.position.filter((_, i) => i % 3 === 1).map((y) => y.toFixed(2))).size > 6)
  assert.equal(ctx.builders.fabric.index.length, 0)
})

test('the top of a hedge on a slope has no steps between its panels', () => {
  const { ctx } = draw({ kind: 'hedge' }, true, { ...flat, terrain: { ground: (x) => x * 0.2 } })
  const { position, surf } = ctx.builders.hedge
  const tops = new Map()
  for (let i = 0; i * 3 < position.length; i++) if (surf[i * 2 + 1] === 2) tops.set(position[i * 3].toFixed(2), [...(tops.get(position[i * 3].toFixed(2)) ?? []), position[i * 3 + 1]])
  for (const [x, heights] of tops) assert.ok(Math.max(...heights) - Math.min(...heights) < 1e-6, `a step at ${x}`)
})

test('the picture of a hedge is dense, has light and dark parts, and repeats without a seam', () => {
  const bytes = hedgePicture()
  const at = (layer, x, y, c) => bytes[((layer * SIDE + y) * SIDE + x) * 4 + c]
  const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length
  const all = [...Array(SIDE).keys()]
  ;[[0.5, 0.8], [0.8, 0.98]].forEach(([low, high], layer) => {
    const some = all.flatMap((y) => all.filter((x) => (x + y) % 7 === 0).map((x) => [x, y]))
    const cover = mean(some.map(([x, y]) => at(layer, x, y, 3) / 255))
    assert.ok(cover > low && cover < high, `layer ${layer} covers ${cover}`)
    const light = some.filter(([x, y]) => at(layer, x, y, 3) > 200).map(([x, y]) => at(layer, x, y, 0)).sort((a, b) => a - b)
    assert.ok(light[Math.floor(light.length * 0.9)] > 2 * light[Math.floor(light.length * 0.1)], 'light and dark twigs')
    const jump = (x) => mean(all.map((y) => Math.abs(at(layer, x, y, 0) - at(layer, (x + 1) % SIDE, y, 0))))
    const usual = mean(all.filter((x) => x < SIDE - 1).map(jump))
    assert.ok(jump(SIDE - 1) < usual * 1.4, `a seam of ${jump(SIDE - 1)} against ${usual}`)
  })
  assert.ok(METRES < 1)
})
