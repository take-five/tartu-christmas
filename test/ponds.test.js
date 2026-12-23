import test from 'node:test'
import assert from 'node:assert/strict'
import { groundMesh } from '../src/city/groundMesh.js'
import { edge, inside } from '../src/geo/polygon.js'
import { TILE } from '../src/tiles/grid.js'
import { loadCity } from './centre.js'

const city = loadCity()
const { terrain } = city
const ponds = city.water.filter((w) => w.kind === 'pond')
const garden = ponds.find((p) => p.name === 'Botaanikaaia tiik')
const atBridge = (x, z) => city.decks.some((d) => [d.from, d.to].some((p) => Math.hypot(p[0] - x, p[1] - z) < 9))

test('the ground mesh meets the ice along the mapped shore, also at the island', () => {
  let seen = 0
  for (const [ring, land] of [[garden.ring, 1], [garden.holes[0], -1]]) for (let i = 0; i < ring.length; i++) {
    const { a, dir, length, normal } = edge(ring, i)
    if (length < 4) continue
    for (let s = length * 0.35; s < length * 0.65; s += 0.5) {
      const at = (out) => [a[0] + dir[0] * s + normal[0] * out * land, a[1] + dir[1] * s + normal[1] * out * land]
      if (atBridge(...at(0))) continue
      const ice = garden.level + 0.05
      assert.ok(terrain.bed(...at(1)) > ice, `no land beside the shore at ${at(1)}`)
      assert.ok(terrain.bed(...at(-1)) < ice, `land on the ice at ${at(-1)}`)
      seen++
    }
  }
  assert.ok(seen > 60, `${seen}`)
})

test('a person stands on the ice and not below it', () => {
  const [x, z] = [-15, -540]
  assert.ok(inside(garden.ring, x, z))
  assert.ok(Math.abs(terrain.ground(x, z) - garden.level - 0.05) < 1e-9)
  assert.ok(Math.abs(terrain.walk(x, z, terrain.ground(x, z)) - garden.level - 0.05) < 1e-9)
})

test('the ground beside a pond has no steps', () => {
  const [tx, tz] = [Math.floor(-20 / TILE), Math.floor(-540 / TILE)]
  const { position } = groundMesh(terrain, tx, tz, 2)
  assert.ok(position.every(Number.isFinite))
  for (const { ring, level } of ponds) for (const [x, z] of ring) if (!atBridge(x, z)) assert.ok(Math.abs(terrain.bed(x, z) - level) < 0.6, `${x}, ${z}: ${terrain.bed(x, z) - level}`)
})
