import test from 'node:test'
import assert from 'node:assert/strict'
import { FLOOR, NICHE, RAMP, STAIRS, STEPS, at, rampAt } from '../src/landmarks/ellerSchool/plan.js'
import { loadCity } from './centre.js'
import { go, walkerIn } from './support/walk.js'

const city = loadCity()
const walker = walkerIn(city)
/** The view follows the steps slowly, so the player stands still before the height counts. */
function height(player) {
  player.held.clear()
  for (let k = 0; k < 120; k++) player.update(1 / 60)
  return player.y - 1.68
}

test('the player walks from Lossi street through the courtyard and up the steps to the doors', () => {
  const player = walker(...at(43.8, 36))
  for (const place of [[43.6, 24], [38.6, 10], [28, 9], [20.5, 7], [20.5, 0]]) assert.ok(go(player, ...at(...place), 40), `${place}`)
  assert.ok(Math.abs(height(player) - FLOOR) < 0.1, `${height(player)}`)
})

test('the player also reaches the doors on the ramp', () => {
  const player = walker(...at(28.65, RAMP.end - 1.5))
  for (const place of [[28.65, 0.9], [24, 0.9], [21, -0.5]]) assert.ok(go(player, ...at(...place), 30), `${place}`)
  assert.ok(Math.abs(height(player) - FLOOR) < 0.1, `${height(player)}`)
})

test('the player does not walk through the doors, the glass hall or a railing of the ramp', () => {
  for (const [from, to] of [[[20.5, 0], [20.5, NICHE.t0 - 1]], [[20, 9], [16, 9]], [[27, 3], [27, 0.8]]]) {
    const player = walker(...at(...from))
    assert.ok(!go(player, ...at(...to), 5), `${from} to ${to}`)
  }
})

test('the ground stays below the steps, the floor before the doors and the ramp', () => {
  const spots = [
    ...STEPS.flatMap(({ t0, t1, y }) => [18.6, 21, 23, 25.3].flatMap((s) => [t0, t1].map((t) => [s, t, y]))),
    ...[18.6, 20.5, 22.5].flatMap((s) => [-2.8, -1, 1].map((t) => [s, t, FLOOR])),
    ...[23.5, 25, 27, 29].flatMap((s) => [0.3, 1.5].map((t) => [s, t, rampAt(s, t)])),
    ...[-1, -3, -5].map((t) => [28.8, t, rampAt(28.8, t)]),
  ]
  for (const [s, t, y] of spots) assert.ok(city.terrain.ground(...at(s, t)) < y, `ground ${city.terrain.ground(...at(s, t))} over ${y} at ${s}, ${t}`)
  assert.ok(STEPS.every(({ y }, i) => !i || y - STEPS[i - 1].y < 0.2))
  assert.equal(STEPS[0].t1, STAIRS.foot)
})
