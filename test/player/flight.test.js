import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceToSegment, inside } from '../../src/geo/polygon.js'
import { loadCity } from '../centre.js'
import { walkerIn } from '../support/walk.js'

const city = loadCity()
/** Raekoja plats 6. */
const house = city.buildingLookup.at(-24, -25).find(({ id }) => id === 30238641)
const { ring } = house
const roof = city.roofTop(house)
const awayFrom = (x, z) => Math.min(...ring.map((a, i) => distanceToSegment(x, z, a, ring[(i + 1) % ring.length])))
/** The camera leaves out what is nearer than 0.22 m at the corners of a wide picture, and fronts stand up to 0.35 m in front of the outline. */
const NOT_DRAWN = 0.22 + 0.35

test('a flight does not come so near to a house that one sees through its wall', () => {
  const ways = [[[-24, -12], [-25, -26]], [[-5, -15], [-13.2, -23.6]]]
  for (const step of [1 / 60, 0.1]) for (const push of [0.35, 1]) for (const [from, to] of ways) {
    const w = walkerIn(city)(...from)
    Object.assign(w, { free: true, y: w.floor + 3.4, yaw: Math.atan2(from[0] - to[0], from[1] - to[1]), pitch: 0, push: [0, push] })
    let nearest = Infinity
    for (let t = 0; t < 30 && !inside(ring, w.x, w.z); t += step) {
      w.update(step)
      if (w.y < roof) nearest = Math.min(nearest, awayFrom(w.x, w.z))
    }
    assert.ok(nearest > NOT_DRAWN, `${nearest.toFixed(3)} m from the wall with steps of ${step.toFixed(3)} s`)
    assert.ok(inside(ring, w.x, w.z) && w.y >= roof, 'the flight goes on above the roof')
  }
})

test('a player beside a wall takes off without a climb to the roof', () => {
  const w = walkerIn(city)(-24, -20)
  ;[w.x, w.z] = w.pushed(-24, -21.4)
  assert.ok(awayFrom(w.x, w.z) < 0.4)
  for (let t = 0; t < 300; t++) {
    if (t < 6) w.held.add('Space')
    else w.held.clear()
    w.update(1 / 60)
  }
  assert.ok(w.free)
  assert.ok(w.y < roof - 2, `${w.y} m, and the roof ends at ${roof} m`)
  const { y } = w
  Object.assign(w, { yaw: Math.PI, pitch: 0, push: [0, 1] })
  for (let t = 0; t < 60; t++) w.update(1 / 60)
  assert.ok(awayFrom(w.x, w.z) > 5, 'the player flies away from the wall')
  assert.ok(Math.abs(w.y - y) < 0.1, 'and stays at the same height')
})

test('a flight that goes down beside a house does not come near its wall', () => {
  // 0.1 m in front of the wall to the square.
  const w = walkerIn(city)(-24, -15)
  Object.assign(w, { free: true, x: -24, z: -21.21, y: roof + 3 })
  assert.ok(!inside(ring, w.x, w.z) && awayFrom(w.x, w.z) < 0.2)
  w.held.add('Sink')
  for (let t = 0; t < 120; t++) w.update(1 / 60)
  assert.ok(w.y > roof, `${w.y} m, and the roof ends at ${roof} m`)
})
