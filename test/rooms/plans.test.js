import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { area } from '../../src/geo/polygon.js'
import { ROOMS } from '../../src/rooms/list.js'

// The user confirmed the drawings of these plans on 25 December 2026.
const roomOf = (name) => ROOMS.find((room) => room.name === name)
const piecesOf = (room, kind) => room.furniture.filter((piece) => piece.kind === kind)
const frontOf = async (room) => JSON.parse(await readFile(new URL(`../../data/fronts/${room.house}.json`, import.meta.url)))

test('Cruffin has about 55 m², and its right wall is just right of the door', () => {
  const room = roomOf('cruffin')
  assert.ok(Math.abs(Math.abs(area(room.ring)) - 55) < 3)
  const [door] = room.doors
  const right = Math.max(...room.plan.map(([u]) => u))
  assert.ok(right - door.u > 1 && right - door.u < 2.5)
  assert.deepEqual(room.openings.map(({ u }) => u).sort((a, b) => a - b), [11.3, door.u])
})

test('in Cruffin the counter is straight ahead below a brick arch, with the bread on the right wall behind it', () => {
  const room = roomOf('cruffin')
  const right = Math.max(...room.plan.map(([u]) => u))
  const [counter] = piecesOf(room, 'panels')
  const [u, v] = counter.at
  assert.ok(room.doors[0].u > u - counter.w / 2 && right - (u + counter.w / 2) < 0.2)
  assert.ok(room.vault.arches.some(([from, to]) => from < v && to > v))
  assert.deepEqual(['toaster', 'pastries', 'till', 'coffee'].map((kind) => piecesOf(room, kind)[0]).map(({ at }) => at[0]).map((at, i, all) => at > (all[i - 1] ?? -Infinity)), [true, true, true, true])
  const [bread] = piecesOf(room, 'bread')
  assert.equal(bread.turn, 90)
  assert.ok(bread.at[0] === right && bread.at[1] > v)
})

test('the windows to the right of the door of Cruffin belong to another tenant', async () => {
  const room = roomOf('cruffin')
  const { walls } = await frontOf(room)
  const own = walls.flatMap(({ ringPoint, windows = [], doors = [] }) => [...windows, ...doors].filter(({ behind }) => behind === 'cruffin').flatMap(({ x }) => [x].flat().map((at) => [ringPoint, at])))
  assert.deepEqual(own, [[0, 11.3], [0, 14.3]])
  const [sign] = walls[0].signs
  assert.ok(sign.x + sign.w / 2 < 16.3)
})
