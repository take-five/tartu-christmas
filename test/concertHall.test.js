import test from 'node:test'
import assert from 'node:assert/strict'
import { ids } from '../src/landmarks/vanemuine.js'
import { BOX, PARAPET, STAIRS, STEPS, TERRACE } from '../src/landmarks/concertHall/plan.js'
import { frontFrame } from '../src/landmarks/parts/building.js'
import { loadCity } from './centre.js'
import { go, walkerIn } from './support/walk.js'

const city = loadCity()
const site = city.landmarks.find((l) => l.module.ids === ids)
const frame = frontFrame(site.ring, 20)
const at = (s, d) => {
  const [x, , z] = frame.at(s, 0, d)
  return [x, z]
}
const walker = walkerIn(city)

test('the player walks from the pavement up the stairs to the doors and along the terrace to the back', () => {
  const player = walker(...at(-44.6, STAIRS.foot + 5))
  const low = player.y
  assert.ok(go(player, ...at(-44.6, -24), 30))
  assert.ok(go(player, ...at(-43.5, -36), 30))
  assert.ok(player.y - low > 3.4, `${player.y - low} m up`)
  assert.ok(go(player, ...at(-43.8, -BOX[3] - 3), 60))
})

test('the player walks from the terrace to the doors of the restaurant', () => {
  const player = walker(...at(-43.5, -30))
  assert.ok(go(player, ...at(-31, -31.5), 30))
  assert.ok(Math.abs(player.y - 1.68 - PARAPET) < 0.4, `${player.y}`)
})

test('the player does not walk through a wall of the stairs, the handrail or the closed part of the building', () => {
  for (const [from, to] of [[[-44, -18], [-48, -18]], [[-42, -24], [-37, -24]], [[-44.5, -17], [-41.5, -17]], [[-43.5, -45], [-38, -45]], [[-47.5, -40], [-44, -40]]]) {
    const player = walker(...at(...from))
    assert.ok(!go(player, ...at(...to), 5), `${from} to ${to}`)
  }
})

test('no step is higher than 0.2 m and no ground comes through the stairs', () => {
  const tops = [STAIRS.bottom, ...STEPS.map((s) => s.y)]
  for (let k = 1; k < tops.length; k++) assert.ok(tops[k] - tops[k - 1] < 0.2)
  assert.ok(Math.abs(tops.at(-1) - TERRACE) < 1e-9)
  for (const { d0, d1, y } of STEPS) for (const s of [-45.6, -44, -42, -40.5]) for (const d of [d0, d1]) {
    assert.ok(city.terrain.ground(...at(s, d)) < y, `ground at ${s}, ${d}`)
  }
})

test('a person can step from the pavement to the lowest step everywhere', () => {
  for (const s of [-45.5, -44, -42, -40.6]) {
    const rise = STEPS[0].y - city.terrain.ground(...at(s, STAIRS.foot + 0.1))
    assert.ok(rise > 0 && rise < 0.45, `${rise} m at ${s}`)
  }
})

test('the narrow stairs of the map are gone', () => {
  assert.equal(city.stairs.filter((s) => s.id === 1305534114).length, 0)
})
