import test from 'node:test'
import assert from 'node:assert/strict'
import { cityColliders } from '../../src/city/paths.js'
import { outlines } from '../../src/carriage/outline.js'
import { CORNERS, STAND } from '../../src/carriage/route.js'
import { SIZE } from '../../src/carriage/size.js'
import { Track } from '../../src/carriage/Track.js'
import { FOUNTAIN, GARLANDS, GLASS_HOUSES, GLASS_ROOM, LANTERNS, RINK, SEAT_STEPS, TREE, locate, place } from '../../src/square/layout.js'
import { STANDERS } from '../../src/people/crowd.js'
import { distanceBetween, distanceTo, distanceToLine } from '../../src/vehicles/outline.js'
import { loadTown } from '../town/town.js'

const track = new Track(CORNERS)
const places = Array.from({ length: Math.floor(track.length) }, (_, s) => ({ s, at: track.at(s) }))
/** The smallest distance from the horse and the carriage to a list of things, with the place where it is. */
const nearest = (things, distance) => places.reduce((best, { s, at }) => {
  for (const ring of outlines(at)) for (const thing of things) {
    const d = distance(ring, thing)
    if (d < best.d) best = { d, s, thing }
  }
  return best
}, { d: Infinity })

test('a round through the old town takes 3 to 5 minutes at a walk', () => {
  assert.ok(track.length / 1.8 > 180 && track.length / 1.6 < 300, `${track.length} m`)
})

test('the round is closed, and the horse and the carriage come back to the same place', () => {
  const [first, last] = [track.at(0), track.at(track.length)]
  for (const part of ['horse', 'coach']) assert.ok(Math.hypot(first[part].x - last[part].x, first[part].z - last[part].z) < 1e-6)
  const [before, after] = [track.at(track.length - 0.05), track.at(0.05)]
  assert.ok(Math.hypot(before.coach.x - after.coach.x, before.coach.z - after.coach.z) < 0.15)
})

test('the front axle turns no farther than the wheels have room for', () => {
  for (const { s, at } of places) assert.ok(Math.abs(at.steer) < (35 * Math.PI) / 180, `${s} m: ${at.steer}`)
})

test('the wheels roll along the carriage and do not slide sideways', () => {
  for (const { s } of places) {
    const [a, b] = [track.at(s - 0.25), track.at(s + 0.25)]
    const rear = ({ coach: { x, z, dx, dz } }) => [x - (dx * SIZE.wheelbase) / 2, z - (dz * SIZE.wheelbase) / 2]
    const [[ax, az], [bx, bz]] = [rear(a), rear(b)]
    const { dx, dz } = track.at(s).coach
    assert.ok(Math.abs((bx - ax) * -dz + (bz - az) * dx) < 0.02, `${s} m`)
  }
})

test('nothing of the city stands in the way of the carriage', () => {
  const city = loadTown([0, 0], [-1, 0], [0, -1], [-1, -1])
  const houses = city.buildingLookup.at(-70, -90, 190).filter((b) => !b.landmark).map(({ ring }) => ring)
  assert.ok(houses.length > 50)
  const wall = nearest(houses, distanceBetween)
  assert.ok(wall.d > 0.75, `a house is ${wall.d} m away at ${wall.s} m`)
  const isNear = ([x, z]) => x > -200 && x < 70 && z > -240 && z < 80
  const things = [...cityColliders(city), ...city.standing(-190, 60, -230, 70)].filter((c) => !(c.y0 > 3.5) && isNear(c.ring?.[0] ?? c.from ?? [c.x, c.z]))
  assert.ok(things.length > 100)
  const post = nearest(things, (ring, c) => (c.ring ? distanceBetween(ring, c.ring) : c.from ? distanceToLine(ring, c.from, c.to) - c.r : distanceTo(ring, c.x, c.z) - c.r))
  assert.ok(post.d > 0.7, `${JSON.stringify(post.thing)} is ${post.d} m away at ${post.s} m`)
})

test('the carriage has room beside everything on the square', () => {
  const round = [...LANTERNS.map((l) => ({ ...l, r: 0.4 })), ...GLASS_HOUSES.map((h) => ({ ...h, r: 3.1 })), ...[GLASS_ROOM, SEAT_STEPS].map((p) => ({ ...p, r: 1.9 })), { ...GARLANDS, r: GARLANDS.radius }, { ...TREE, r: TREE.radius }, { ...FOUNTAIN, r: RINK.ru }, ...STANDERS.map((p) => ({ ...p, r: 0.4 }))]
  const { d, thing } = nearest(round, (ring, { u, v, r }) => distanceTo(ring, ...place(u, v)) - r)
  assert.ok(d > 1, `${JSON.stringify(thing)} is ${d} m away`)
})

test('the horse waits beside the square', () => {
  const { horse } = track.at(track.nearest(...STAND))
  assert.ok(Math.hypot(horse.x - STAND[0], horse.z - STAND[1]) < 0.5)
  const [u, v] = locate(horse.x, horse.z)
  assert.ok(u < 0 && Math.abs(v) < 30, `u=${u} v=${v}`)
})
