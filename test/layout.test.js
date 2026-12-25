import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inside } from '../src/geo/polygon.js'
import { place, locate, LANTERNS, CRIB, GARLANDS, GLASS_HOUSES, GLASS_ROOM, SEAT_STEPS, TREE, RINK } from '../src/square/layout.js'

const { buildings } = JSON.parse(readFileSync(new URL('../src/data/plats.json', import.meta.url)))
const blocked = ([x, z]) => buildings.find((b) => inside(b.ring, x, z))

test('place and locate are inverse', () => {
  const [u, v] = locate(...place(31, -7))
  assert.ok(Math.abs(u - 31) < 1e-3 && Math.abs(v + 7) < 1e-3)
})

test('nothing on the square stands inside a real building', () => {
  const rinkEdge = Array.from({ length: 24 }, (_, i) => [RINK.u + Math.cos(i) * RINK.ru, RINK.v + Math.sin(i) * RINK.rv])
  const spots = [...LANTERNS, ...GLASS_HOUSES, GLASS_ROOM, SEAT_STEPS, GARLANDS, CRIB, TREE].map((p) => [p.u, p.v]).concat(rinkEdge)
  for (const [u, v] of spots) assert.equal(blocked(place(u, v)), undefined, `u=${u} v=${v}`)
})
