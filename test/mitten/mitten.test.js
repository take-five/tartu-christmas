import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { cityColliders } from '../../src/city/paths.js'
import { roadWidth } from '../../src/city/roads.js'
import { distanceToSegment } from '../../src/geo/polygon.js'
import { Interactions } from '../../src/interactions/Interactions.js'
import { Mitten } from '../../src/mitten/Mitten.js'
import { AROUND, ROWS, YARNS, yarnAt } from '../../src/mitten/pattern.js'
import { PLACES } from '../../src/mitten/places.js'
import { Posts } from '../../src/mitten/posts.js'
import { mittenShape } from '../../src/mitten/shape.js'
import { clearInCity } from '../../src/people/obstacles.js'
import { rng } from '../../src/random.js'
import { underfoot } from '../../src/sound/underfoot.js'
import { loadCity } from '../centre.js'

const city = loadCity()
const free = clearInCity(city, cityColliders(city), 0.4)
const { ground } = city.terrain

for (const { name, post: [px, pz], lost: [x, z] } of PLACES) {
  test(`the mitten at ${name} lies on snow beside a path and a post`, () => {
    const post = new Posts(city).nearest(px, pz, 0.1)
    assert.ok(post, 'the fence has a post here')
    assert.ok(Math.abs(post.y - ground(px, pz) - 1.36) < 0.35)
    assert.equal(underfoot(city, x, z, ground(x, z)), 'snow')
    assert.ok(free(x, z, ground(x, z)), 'the player can stand there')
    assert.ok(Math.hypot(px - x, pz - z) < 1.6)
    const toPath = city.roadLookup.at(x, z, 4).map((r) => Math.min(...r.line.slice(1).map((q, i) => distanceToSegment(x, z, r.line[i], q))) - roadWidth(r) / 2)
    assert.ok(Math.min(...toPath) < 2)
  })
}

test('the player picks the mitten up and hangs it on the fence, and it stays there', () => {
  const [{ lost: [x, z], post }] = PLACES
  const walker = { x: x + 0.5, z, yaw: Math.PI / 2, free: false, seat: null }
  const interactions = new Interactions({ walker })
  const camera = new THREE.PerspectiveCamera()
  camera.position.set(walker.x, ground(x, z) + 1.68, z)
  const mitten = new Mitten({ camera, city, interactions, random: rng(4), choice: PLACES[0] })
  interactions.update()
  assert.equal(interactions.current, null, 'nothing is offered before the mitten can be seen')
  mitten.shapes = { flat: new THREE.BufferGeometry(), post: new THREE.BufferGeometry() }
  mitten.mesh = new THREE.Mesh(mitten.shapes.flat, { uniforms: { snow: { value: 1 } } })
  interactions.update()
  assert.equal(interactions.current.text, 'pick up the lost mitten')
  assert.ok(interactions.act())
  assert.equal(mitten.state, 'held')
  Object.assign(walker, { x: post[0] + 1, z: post[1] })
  for (let i = 0; i < 60; i++) mitten.update(1 / 30, walker)
  assert.ok(interactions.act())
  assert.equal(mitten.state, 'hung')
  for (let i = 0; i < 60; i++) mitten.update(1 / 30, walker)
  assert.ok(mitten.mesh.position.distanceTo(new THREE.Vector3(post[0], mitten.post.y, post[1])) < 0.02)
  assert.equal(interactions.act(), false, 'nothing more is offered')
  assert.equal(mitten.state, 'hung')
})

test('without a fence near, the mitten can not be hung', () => {
  const walker = { x: 60, z: -30, yaw: 0, free: false, seat: null }
  const interactions = new Interactions({ walker })
  const mitten = new Mitten({ camera: new THREE.PerspectiveCamera(), city, interactions, random: rng(4), choice: PLACES[0] })
  mitten.mesh = new THREE.Mesh(new THREE.BufferGeometry(), { uniforms: { snow: { value: 1 } } })
  mitten.pickUp()
  for (let i = 0; i < 60; i++) mitten.update(1 / 30, walker)
  assert.equal(interactions.act(), false)
  assert.equal(mitten.state, 'held')
  assert.equal(mitten.mesh.visible, false, 'it is in the pocket')
})

test('the pattern closes around the hand and has four yarns', () => {
  const seen = new Set()
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < AROUND; x++) {
    assert.equal(yarnAt(x, y), yarnAt(x + AROUND, y))
    seen.add(yarnAt(x, y))
  }
  assert.deepEqual([...seen].sort(), Object.keys(YARNS).sort())
})

test('the cuff goes around the post without touching it', () => {
  const { position } = mittenShape('post').attributes
  const [inside, below] = [[], []]
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
    if (y < -0.005 && Math.max(Math.abs(x), Math.abs(z)) < 0.0355) inside.push([x, y, z])
    if (y < -0.0845) below.push(y)
  }
  assert.deepEqual(inside, [])
  assert.deepEqual(below, [])
})
