import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createContext } from '../src/tiles/buildTile.js'
import { wallOf } from '../src/city/facade.js'
import * as townHall from '../src/city/townHall.js'

const city = JSON.parse(readFileSync(new URL('../public/city.json', import.meta.url)))
const { ring } = city.buildings.find((b) => townHall.ids.includes(b.id))
const ctx = createContext()
townHall.build(ctx, { id: townHall.ids[0], ring, ground: () => 0 })

/** Corners of a mesh as { x, y, z, light }, where `light` is the mean of the linear colour. */
const corners = ({ position, color }) => Array.from({ length: position.length / 3 }, (_, i) => {
  const [x, y, z] = position.slice(i * 3, i * 3 + 3)
  const [r, g, b] = color.slice(i * 3, i * 3 + 3)
  return { x, y, z, r, g, b, light: (r + g + b) / 3 }
})
const walls = ring.map((_, i) => wallOf(ring, i))
const front = walls.filter((w) => w.length > 25).toSorted((a, b) => b.n[0] - a.n[0])[0]
const middle = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
const fromMiddle = ({ x, z }) => Math.hypot(x - middle[0], z - middle[1])
const { plaster, paint, metal, roof } = Object.fromEntries(Object.entries(ctx.builders).map(([name, b]) => [name, corners(b)]))
const RIDGE = Math.max(...roof.map((p) => p.y))

test('two white chimneys stand on the ridge, on both sides of the tower', () => {
  const high = plaster.filter((p) => p.y > RIDGE + 2 && fromMiddle(p) > 5)
  assert.ok(high.length > 0 && high.every((p) => p.light > 0.6))
  const [far] = high
  const same = high.filter((p) => Math.hypot(p.x - far.x, p.z - far.z) < 4)
  assert.ok(same.length < high.length, 'one group on each side')
  assert.equal(same.length * 2, high.length)
})

test('the tower is dark', () => {
  const tower = [...plaster, ...paint, ...metal].filter((p) => p.y > RIDGE + 0.5 && fromMiddle(p) < 3)
  const dark = tower.filter((p) => p.light < 0.06)
  assert.ok(dark.length > tower.length / 2, `${dark.length} of ${tower.length} corners are dark`)
  assert.ok(Math.max(...tower.map((p) => p.y)) - RIDGE > 13)
})

test('the window frames are red-brown', () => {
  const frames = paint.filter((p) => p.y < 14 && p.light > 0.02)
  assert.ok(frames.length > 0)
  assert.equal(frames.filter((p) => p.light > 0.5).length, 0)
  assert.ok(frames.filter((p) => p.r > p.g * 3).length > frames.length * 0.9)
})

test('a wide white shell with a dark oval window stands in the gable, and the red ground floor has white joints', () => {
  const inGable = plaster.filter((p) => p.y > 15 && p.y < 17.8 && fromMiddle(p) < 14)
  const across = ({ x, z }) => (x - middle[0]) * -front.n[1] + (z - middle[1]) * front.n[0]
  const width = (list) => Math.max(...list.map(across)) - Math.min(...list.map(across))
  const window = inGable.filter((p) => p.light < 0.06)
  assert.ok(window.length > 0 && width(window) > 1 && width(window) < 1.4)
  const red = plaster.filter((p) => p.y > 1.3 && p.y < 4.6 && p.r > p.g * 2.5)
  const joints = plaster.filter((p) => p.y > 1.8 && p.y < 4.6 && p.light > 0.55)
  assert.ok(red.length > 0 && joints.length > 200, `${joints.length}`)
})
