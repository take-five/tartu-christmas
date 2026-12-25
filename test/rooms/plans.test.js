import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { area } from '../../src/geo/polygon.js'
import { furnitureColliders } from '../../src/rooms/furniture.js'
import { ROOMS } from '../../src/rooms/list.js'
import { waysIn } from '../../src/rooms/ways.js'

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

test('in Werner the cakes and the pay desk are along the left of the way in, with the bottles on the wall behind them', () => {
  const room = roomOf('werner')
  const [[cakes], [desk], [bottles]] = ['cakeCase', 'payDesk', 'bottleShelf'].map((kind) => piecesOf(room, kind))
  const { u } = room.doors[0]
  for (const piece of [cakes, desk]) assert.ok(piece.turn === -90 && piece.at[0] < u - 2)
  assert.ok(cakes.at[1] < desk.at[1] && cakes.w > 2)
  assert.ok(bottles.turn === -90 && bottles.at[0] < cakes.at[0] - 1)
  assert.equal(room.flooring, 'stone')
})

test('the stairs of Werner are at the back on the right, and a cord closes them', () => {
  const room = roomOf('werner')
  const right = Math.max(...room.plan.map(([u]) => u))
  const [[stairs], [cord], [desk]] = ['stairs', 'cord', 'payDesk'].map((kind) => piecesOf(room, kind))
  assert.ok(right - (stairs.at[0] + stairs.w / 2) < 0.1)
  assert.ok(stairs.at[1] > desk.at[1])
  assert.ok(Math.abs(cord.at[0] - stairs.at[0]) < 0.1 && cord.at[1] >= stairs.at[1])
  // The steps go up to the next floor through an opening in the ceiling.
  assert.ok(stairs.steps * stairs.rise >= room.height - 0.01)
  const { u0, v0, v1 } = room.well
  assert.ok(u0 <= stairs.at[0] - stairs.w / 2 && v0 <= stairs.at[1] - stairs.steps * stairs.run + 0.01 && v1 > v0 + 1.5)
})

test('Werner has a red door left of the counter, a window to the courtyard and a room behind, and nothing from the hall upstairs', () => {
  const room = roomOf('werner')
  const [[red], [court], [desk]] = ['redDoor', 'courtWindow', 'payDesk'].map((kind) => piecesOf(room, kind))
  assert.ok(red.at[0] < desk.at[0] - 2)
  assert.ok(court.at[1] > desk.at[1])
  const find = waysIn(room, furnitureColliders(room))
  const { u } = room.doors[0]
  const seat = room.visits.seats.find(({ at }) => at[1] > court.at[1])
  assert.ok(find([u, 1.2], seat.at), 'a guest can walk to the room behind')
  assert.ok(!room.lamps.some(({ shade }) => shade === 'chandelier'))
})
