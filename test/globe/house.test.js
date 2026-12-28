import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wallOf } from '../../src/city/facade.js'
import { markOf, partsOn } from '../../src/globe/house/read.js'
import { eaveOf, reshape, swell, tallRoof } from '../../src/globe/house/shape.js'
import { lidAt } from '../../src/globe/places/house.js'
import { HOUSE_REST } from '../../src/globe/places/bones.js'
import { createContext, buildTile } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import * as THREE from 'three'
import { globe } from './globe.js'

const ring = [[0, 0], [20, 0], [20, 10], [0, 10]]
const walls = ring.map((_, i) => wallOf(ring, i))
const [BASE, EAVE] = [0, 9]
const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} and ${b}`))

test('a roof becomes higher and sticks out at its foot, and the walls stay', () => {
  const ctx = createContext()
  const mark = markOf(ctx)
  const front = walls.find((w) => Math.abs(w.length - 20) < 1e-9)
  const point = (s, y, d) => front.at(s, y, d)
  ctx.plaster.poly([point(0, 0, 0), point(20, 0, 0), point(20, 8, 0), point(0, 8, 0)], [0, 0, 1], [1, 1, 1])
  ctx.roof.poly([point(0, EAVE, 0.3), point(20, EAVE, 0.3), point(20, 13, -4), point(0, 13, -4)], [0, 1, 0], [1, 1, 1])
  assert.equal(eaveOf(ctx.roof, 0), EAVE)
  const wall = [...ctx.plaster.position]
  reshape(ctx, mark, tallRoof(EAVE, walls))
  assert.deepEqual(ctx.plaster.position, wall)
  const tops = ctx.roof.position.filter((_, i) => i % 3 === 1)
  assert.ok(Math.max(...tops) > 14)
  assert.ok(Math.hypot(ctx.roof.position[0] - point(0, 0, 0.3)[0], ctx.roof.position[2] - point(0, 0, 0.3)[2]) > 0.4)
})

test('a soft wall has a belly, and its ground floor and its ends stay beside the neighbour', () => {
  const move = swell(BASE, EAVE, walls, { belly: 0.6, sag: 1.5 })
  for (const wall of walls) {
    near(move(...wall.at(wall.length / 2, 3.4, 0)), wall.at(wall.length / 2, 3.4, 0))
    const middle = wall.at(wall.length / 2, 6, 0)
    const [x, , z] = move(...middle)
    assert.ok((x - middle[0]) * wall.n[0] + (z - middle[2]) * wall.n[1] > 0.25)
  }
  const main = walls.reduce((a, b) => (b.length > a.length ? b : a))
  for (const s of [0, main.length]) {
    const end = main.at(s, 7, 0)
    const [x, , z] = move(...end)
    assert.ok(Math.hypot(x - end[0], z - end[2]) < 1e-6)
  }
  assert.ok(move(...main.at(10, EAVE, 0))[1] < EAVE && move(...main.at(0, EAVE, 0))[1] > EAVE)
})

test('only what stands out of a wall is in the way of shutters', () => {
  const ctx = createContext()
  const mark = markOf(ctx)
  const wall = walls[0]
  ctx.plaster.box(wall, 0, 10, 0, 5, -0.2, 0.02, [1, 1, 1])
  ctx.plaster.box(wall, 2, 3, 1, 2, 0, 0.3, [1, 1, 1])
  const parts = partsOn(ctx, mark, wall)
  assert.ok(parts.length > 0)
  for (const { s0, s1 } of parts) assert.ok(s0 > 1.99 && s1 < 3.01)
})

test('the town hall and the Leaning House have equal lights and obstacles near and far, because a tile sets them only once', () => {
  const city = globe()
  for (const place of [[-22, 1], [106, -62]]) {
    const [a, b] = [true, false].map((n) => buildTile(...tileOf(...place), n, city))
    assert.equal(a.colliders.length, b.colliders.length)
    assert.deepEqual(a.lights.length, b.lights.length)
    for (const { parts } of [a, b]) for (const [name, { arrays }] of Object.entries(parts)) assert.ok(arrays.position.every(Number.isFinite), name)
  }
})

test('an open lid of the Leaning House goes up around its eye and does not leave the eye', () => {
  const rest = HOUSE_REST.LLid
  const edge = [0, -0.3, 0.29]
  const moved = (open) => new THREE.Vector3(...edge).applyMatrix4(lidAt(rest, open)).sub(rest)
  near(moved(0).toArray(), edge)
  const share = ({ x, y, z }) => Math.hypot(x / 0.945, y / 0.885, z / 0.42)
  assert.ok(moved(1).y > 0.3)
  assert.ok(Math.abs(share(moved(1)) - share(moved(0))) < 1e-9)
})
