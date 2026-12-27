import test from 'node:test'
import assert from 'node:assert/strict'
import { pathsUnderGlass } from '../../src/globe/city.js'
import { BAUBLES, BOOTHS, ARCH, LAMP_LINES } from '../../src/globe/square/plan.js'
import { GLOBE_VIEWS } from '../../src/globe/views.js'
import { STANDERS } from '../../src/people/crowd.js'
import { clearOf } from '../../src/people/obstacles.js'
import { place } from '../../src/square/layout.js'
import { addFountain, addLanterns } from '../../src/square/props.js'
import { addMarket } from '../../src/square/market/market.js'
import { createContext } from '../../src/tiles/buildTile.js'
import { go, walkerIn } from '../support/walk.js'
import { globe } from './globe.js'

const city = globe()
const { ground } = city.terrain
const old = { ...createContext(), stands: [] }
for (const add of [addFountain, addMarket, addLanterns]) add(old, ground)
const wires = { children: [{ isLineSegments: true, geometry: { attributes: { position: { array: new Float32Array([...place(20, -14), 0, 0, 12, 0]) } } } }] }
const ctx = createContext()
city.magic.square(ctx, wires)

test('no person of the square stands in a booth, a ball or another new thing', () => {
  const isFree = clearOf(ctx.colliders, 0.2)
  for (const { u, v } of STANDERS) { const [x, z] = place(u, v); assert.ok(isFree(x, z, ground(x, z)), `${u}, ${v}`) }
})

test('the new things do not stand in the stands and lanterns of the market', () => {
  const isFree = clearOf(old.colliders, 0.3)
  for (const { u, v } of [...BOOTHS, ...BAUBLES]) { const [x, z] = place(u, v); assert.ok(isFree(x, z, ground(x, z)), `${u}, ${v}`) }
})

test('the bronze students are not in the globe, and other bronze figures are', () => {
  const kinds = new Set([...city.byTile.things.values()].flat().map(({ kind }) => kind))
  assert.equal(kinds.has('kissingStudents'), false)
  assert.ok(kinds.size > 10, `${[...kinds]}`)
})

test('the player walks from the arch over the whole square', () => {
  const { from } = GLOBE_VIEWS[0]
  const obstacles = [...old.colliders, ...ctx.colliders]
  const player = walkerIn(city)(from[0], from[2], { collidersAround: () => obstacles })
  for (const [u, v] of [[ARCH.u - 6, 4.4], [110, 2], [84, 6.5], [56, 0], [30, -6], [10, -7.5]]) assert.ok(go(player, ...place(u, v), 30), `${u}, ${v}`)
})

test('the feet of the arch stop the player', () => {
  const player = walkerIn(city)(...place(ARCH.u + 6, ARCH.v + 3.6), { collidersAround: () => ctx.colliders })
  assert.equal(go(player, ...place(ARCH.u - 6, ARCH.v + 3.6), 8), false)
})

test('the square has finite numbers and stays within its share of triangles', () => {
  for (const [name, { position }] of Object.entries(ctx.builders)) assert.ok(position.every(Number.isFinite), name)
  const triangles = Object.values(ctx.builders).reduce((sum, { index }) => sum + index.length / 3, 0)
  assert.ok(triangles < 250_000, `${triangles}`)
  assert.equal(LAMP_LINES.every((line) => line.length > 1), true)
})

test('paths of the city stay under the glass and do not lead through the feet of the arch', () => {
  const { holds } = pathsUnderGlass()
  assert.equal(holds({ line: [place(145, ARCH.v + 3.6), place(130, ARCH.v + 3.6)] }), false)
  assert.equal(holds({ line: [place(145, ARCH.v), place(130, ARCH.v)] }), true)
  assert.equal(holds({ line: [[0, 0], [900, 0]] }), false)
})

test('no view of the globe starts below the snow', () => {
  for (const { name, from: [x, y, z] } of GLOBE_VIEWS) assert.ok(y > ground(x, z) + 0.6, `${name}: ${y}, ground ${ground(x, z)}`)
})
