import test from 'node:test'
import assert from 'node:assert/strict'
import { addBarrier, openParts } from '../../src/city/barriers.js'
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
const draw = (barrier, near) => {
  const ctx = createContext({ merged: !near })
  addBarrier(ctx, { kind: 'fence', line: [[0, 0], [4.8, 0]], height: 1.6, ...barrier }, flat, near)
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

test('a hedge near the player is not a box: twigs of its colour stand out of it, and the snow on it is uneven', () => {
  const { ctx } = draw({ kind: 'hedge', colour: '#2f4a35' }, true)
  assert.ok(ctx.builders.fabric.index.length / 3 > 80)
  assert.ok(new Set(ctx.builders.snow.position.filter((_, i) => i % 3 === 1).map((y) => y.toFixed(2))).size > 6)
})
