import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CIRCLE, GLASS } from '../../src/globe/circle.js'
import { RISE, driftAt } from '../../src/globe/ground.js'
import { isInWalk, reachable } from './walk.js'
import { globe } from './globe.js'

const at = (a, r) => [CIRCLE.x + Math.cos(a) * r, CIRCLE.z + Math.sin(a) * r]

test('a snow drift closes the gap to the glass, and the town keeps its real ground', () => {
  const { terrain } = globe()
  assert.equal(driftAt(50, -20), 0)
  for (let a = 0; a < 6.28; a += 0.1) {
    assert.equal(driftAt(...at(a, 400)), 0)
    const [x, z] = at(a, GLASS.radius - 8)
    // The ice of the river ends flat at the glass.
    if (terrain.bed(x, z) >= terrain.level + 2) assert.ok(driftAt(x, z) > 7)
  }
})

test('the river is one sheet of ice that carries people, and the bridge above it keeps its deck', () => {
  const { terrain } = globe()
  let ice = 0
  for (let x = 100; x < 310; x += 10) for (let z = -260; z < 200; z += 10) {
    if (Math.hypot(x - CIRCLE.x, z - CIRCLE.z) > CIRCLE.radius || terrain.bed(x, z) >= terrain.level) continue
    ice++
    assert.equal(terrain.water(x, z), false)
    assert.equal(terrain.walk(x, z, terrain.level + RISE), terrain.level + RISE)
  }
  assert.ok(ice > 150)
  assert.ok(terrain.walk(193, -78, 5) > terrain.level + 3)
})

test('a person can walk from the square to Kaarsild, to the ice below it, to both bridges of the hill and to the ruins', () => {
  const seen = reachable(globe(), [92, -36])
  const places = { Kaarsild: [193, -68], ruins: [-491, 20], "Angel's Bridge": [-284, 56], "Devil's Bridge": [-391, 80], university: [-122, -152], ice: [170, -30] }
  const missing = Object.entries(places).filter(([, place]) => !isInWalk(seen, place)).map(([name]) => name)
  assert.deepEqual(missing, [])
})
