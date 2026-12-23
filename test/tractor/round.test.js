import test from 'node:test'
import assert from 'node:assert/strict'
import { cityColliders, onSquare } from '../../src/city/paths.js'
import { clearInCity } from '../../src/people/obstacles.js'
import { connect } from '../../src/people/network.js'
import { Strollers } from '../../src/people/strollers.js'
import { rng } from '../../src/random.js'
import { Round } from '../../src/tractor/Round.js'
import { bodiesOf } from '../../src/tractor/bodies.js'
import { GATE, LENGTH, placeAt, pointAt } from '../../src/tractor/route.js'
import { TRACTOR } from '../../src/tractor/size.js'
import { loadCity } from '../centre.js'

const city = loadCity()
const always = () => true
const working = (s = 0) => Object.assign(new Round(rng(3)), { isAway: false, s, speed: 1 })

test('the tractor does not touch a wall, a tree, a lamp or a bench on its way', () => {
  const clear = clearInCity(city, cityColliders(city), 0.35)
  for (let s = 0; s < LENGTH; s += 0.5) {
    const { x, z, heading } = placeAt(s, TRACTOR.axle)
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
    for (let ahead = -TRACTOR.rear; ahead <= TRACTOR.front; ahead += 0.67) for (const left of [-0.5, 0, 0.5]) {
      const [px, pz] = [x + sin * ahead + cos * left * TRACTOR.width, z + cos * ahead - sin * left * TRACTOR.width]
      assert.ok(clear(px, pz, city.terrain.ground(px, pz)), `${px.toFixed(1)}, ${pz.toFixed(1)}`)
      assert.ok(!onSquare(px, pz))
    }
  }
})

test('the way has no sharp corner', () => {
  for (let s = 0; s < LENGTH; s += 0.25) {
    const turn = placeAt(s + 0.25, TRACTOR.axle).heading - placeAt(s, TRACTOR.axle).heading
    assert.ok(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < 0.2, `at ${s}`)
  }
})

test('the tractor stops before somebody in its way, and goes on when they leave', () => {
  const round = working(40)
  const person = pointAt(50)
  for (let t = 0; t < 30; t += 0.05) round.update(0.05, [person], always)
  assert.equal(round.speed < 0.02, true)
  assert.ok(round.s + TRACTOR.front < 50 - 0.7, 'the brush does not reach the person')
  const beside = placeAt(50, 0.5)
  const aside = { x: person.x + Math.cos(beside.heading) * 2.2, z: person.z - Math.sin(beside.heading) * 2.2 }
  for (let t = 0; t < 30; t += 0.05) round.update(0.05, [aside], always)
  assert.ok(round.s > 60)
})

test('the tractor comes and goes only while nobody sees it', () => {
  const round = working(GATE - 5)
  round.driven = LENGTH
  for (let t = 0; t < 20; t += 0.1) round.update(0.1, [], () => false)
  assert.equal(round.isAway, false)
  Object.assign(round, { s: GATE - 5 })
  for (let t = 0; t < 20; t += 0.1) round.update(0.1, [], always)
  assert.equal(round.isAway, true)
  for (let t = 0; t < 1000; t += 0.1) round.update(0.1, [], () => false)
  assert.equal(round.isAway, true)
  round.update(0.1, [], always)
  assert.equal(round.isAway, false)
})

test('people walk around the tractor, and nobody stops it for long', () => {
  const clips = { walk: { row: 0, frames: 30, duration: 1, speed: 1.2 }, idle: { row: 31, frames: 60, duration: 2, speed: 0 } }
  const who = { character: { clips }, acts: { walk: 'walk', idle: 'idle', talk: 'idle' }, scale: 1 }
  const line = Array.from({ length: 41 }, (_, i) => placeAt(20 + i * 3, 1)).map(({ x, z, heading }) => [x + Math.cos(heading) * 2.1, z - Math.sin(heading) * 2.1])
  const random = rng(8)
  const strollers = new Strollers({ network: connect([{ kind: 'pedestrian', y: 0, line, left: '9'.repeat(60), right: '9'.repeat(60) }]), walk: () => 0, random })
  const [edge] = strollers.network.edges
  const people = Array.from({ length: 14 }, () => strollers.create(who, edge, random() * edge.length))
  const round = working(0)
  let [stood, longest, nearest] = [0, 0, 9]
  for (let t = 0; t < 400; t += 0.05) {
    round.update(0.05, people, () => false)
    const bodies = bodiesOf(round.place)
    for (const p of people) {
      strollers.step(p, 0.05, { x: 1e4, z: 1e4 }, [...people, ...bodies])
      const { x, z, heading } = round.place
      const [dx, dz] = [p.x - x, p.z - z]
      const [ahead, left] = [dx * Math.sin(heading) + dz * Math.cos(heading), dx * Math.cos(heading) - dz * Math.sin(heading)]
      nearest = Math.min(nearest, Math.max(Math.abs(left) - TRACTOR.width / 2, ahead - TRACTOR.front, -TRACTOR.rear - ahead))
    }
    stood = round.speed < 0.1 ? stood + 0.05 : 0
    longest = Math.max(longest, stood)
  }
  assert.ok(longest < 15, `it stood for ${longest.toFixed(0)} s`)
  assert.ok(nearest > 0.05, `somebody was ${nearest.toFixed(2)} m from it`)
  assert.ok(round.driven > 250)
})

test('the way stays away from the people who stand on the square and before it', () => {
  // Santa, the couple, the wedding with its photographer, and the guide with the tourists.
  const standing = [[94, -33], [11.5, -7], [12, -23.3], [21.6, 5.4], [1.3, -3.5], [5.6, -4.7], [-35, 0.8], [-31.5, 0.8]]
  for (let s = 0; s < LENGTH; s += 0.5) for (const [x, z] of standing) assert.ok(Math.hypot(pointAt(s).x - x, pointAt(s).z - z) > 15)
})
