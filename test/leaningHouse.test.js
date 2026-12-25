import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { distanceToSegment, inside } from '../src/geo/polygon.js'
import * as house from '../src/landmarks/leaningHouse.js'
import { buildLandmark, checkLandmark } from './support/landmark.js'

const { buildings } = JSON.parse(readFileSync(new URL('../src/data/plats.json', import.meta.url)))
const ID = 30236108
const { ring } = buildings.find((b) => b.id === ID)
const neighbour = buildings.find((b) => b.id === 30224886).ring
// The street behind the house is half a metre higher than the square.
const slope = (x, z) => -3.3 + 0.55 * Math.min(1, Math.max(0, (113 - x) / 25))
const site = (far = false, ground = slope) => ({ id: ID, ring, height: 20, ground, far })
const vertices = (position) => Array.from({ length: position.length / 3 }, (_, i) => position.slice(i * 3, i * 3 + 3))
// Unit vectors along the front, from west to east, and out of it towards the square.
const EAST = [0.935, -0.355]
const SOUTH = [0.355, 0.935]
const along = ([x, , z]) => (x - 106.18) * EAST[0] + (z + 55.75) * EAST[1]
const out = ([x, , z]) => (x - 106.18) * SOUTH[0] + (z + 55.75) * SOUTH[1]

test('the module names the building that it replaces', () => assert.deepEqual(house.ids, [ID]))

test('the Leaning House fits its place, height and budget on flat and sloping ground', () => {
  // The city model has the ridge 17.4 m above the square.
  checkLandmark(house, site(false, () => 0), { top: 17.4, outside: 1.8 })
  const near = buildLandmark(house, site())
  assert.ok(near.top > 13.1 && near.top < 15.1, `top at ${near.top}`)
  assert.ok(buildLandmark(house, site(true)).triangles <= 5000)
})

test('near and far have equal lights and window seeds', () => {
  const [near, far] = [buildLandmark(house, site()).ctx, buildLandmark(house, site(true)).ctx]
  assert.deepEqual(far.field.lights, near.field.lights)
  assert.deepEqual(far.bulbs, near.bulbs)
  assert.deepEqual(far.window.win, near.window.win)
  assert.deepEqual(far.glow.position, near.glow.position)
})

test('the walls lean to the west by the angle in the photo', () => {
  for (const far of [false, true]) {
    const { ctx } = buildLandmark(house, site(far, () => 0))
    // The front wall stands on the footprint line. Its trim is further out.
    const wall = vertices(ctx.plaster.position).filter((p) => Math.abs(out(p)) < 0.005)
    const west = (low, high) => Math.min(...wall.filter((p) => p[1] >= low && p[1] <= high).map(along))
    const top = Math.max(...wall.map((p) => p[1]))
    assert.ok(Math.abs(west(-1, 0) - 0) < 0.03, 'the foot does not move')
    assert.ok(Math.abs(west(top - 0.01, top) + 0.046 * top) < 0.05, `the top moves by ${west(top - 0.01, top)}`)
  }
})

test('there is no gap to the ground or to the neighbour', () => {
  for (const far of [false, true]) {
    const { ctx } = buildLandmark(house, site(far))
    const all = vertices(ctx.plaster.position)
    for (const [x, z] of ring) {
      const foot = Math.min(...all.filter((p) => Math.hypot(p[0] - x, p[2] - z) < 0.6).map((p) => p[1]))
      assert.ok(foot < slope(x, z) - 0.2, `the wall at ${x}, ${z} starts at ${foot}`)
    }
    // Both long walls end inside the neighbour, or beside its west corner.
    const back = all.filter((p) => out(p) < -34)
    assert.ok(back.some((p) => inside(neighbour, p[0], p[2]) && p[1] > 9), 'the east wall enters the neighbour')
    const touching = back.filter((p) => p[1] > 9 && neighbour.some((a, i) => distanceToSegment(p[0], p[2], a, neighbour[(i + 1) % neighbour.length]) < 0.7))
    assert.ok(touching.length > 1, 'the top reaches the neighbour')
  }
})

test('only the middle bay of the front has glass', () => {
  const { ctx } = buildLandmark(house, site(false, () => 0))
  const glass = vertices(ctx.window.position).filter((p) => out(p) > -0.4 && Math.abs(along(p) + p[1] * 0.046 - 3.7) < 3.7)
  assert.ok(glass.length >= 12)
  for (const p of glass) assert.ok(Math.abs(along(p) + p[1] * 0.046 - 3.7) < 0.9, `glass at ${along(p)}`)
})

test('the player sees the name of the museum above the door and two posters', () => {
  const { ctx } = buildLandmark(house, site(false, () => 0))
  const across = (list) => list.filter((p) => out(p) > -0.3 && out(p) < 0.2).map(along)
  const name = across(vertices(ctx.paint.position).filter((p) => p[1] > 3 && p[1] < 3.35))
  assert.ok(Math.max(...name) - Math.min(...name) > 1)
  const posters = across(vertices(ctx.glow.position).filter((p) => p[1] > 1.4 && p[1] < 3.6))
  assert.ok(Math.max(...posters) - Math.min(...posters) > 4.5)
})
