import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { BONES } from '../../src/dog/skeleton.js'
import { readAnimal } from '../../src/fourLegs/model.js'
import { rng } from '../../src/random.js'
import { dogWalker } from '../../src/scenes/groups/dogWalker.js'
import { createMembers } from '../../src/scenes/members.js'
import { FORE, UPPER } from '../../src/scenes/stories/arm.js'
import { PettingStory, PLACES } from '../../src/scenes/stories/PettingStory.js'
import { addMitten } from '../../src/scenes/wear/mitten.js'
import { Outfit } from '../../src/scenes/wear/Outfit.js'
import { known } from './characters.js'

const data = gunzipSync(readFileSync(new URL('../../public/dog.bin.gz', import.meta.url)))
const { near } = readAnimal(data.buffer.slice(data.byteOffset, data.byteOffset + data.length)).levels
const inverses = BONES.map(({ at: [x, y, z] }) => new THREE.Matrix4().makeTranslation(-x, -y, -z))
const { position, skinIndex, skinWeight } = near.attributes

/** The points of the dog in the world, in its present pose. */
function skin(dog) {
  const all = BONES.map(({ name }, i) => dog.bones.get(name).matrixWorld.clone().multiply(inverses[i]))
  const [p, sum, part] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  return Array.from({ length: position.count }, (_, i) => {
    p.fromBufferAttribute(position, i)
    sum.set(0, 0, 0)
    for (let k = 0; k < 4; k++) sum.addScaledVector(part.copy(p).applyMatrix4(all[skinIndex.getComponent(i, k)]), skinWeight.getComponent(i, k))
    return sum.clone()
  })
}
const faces = Array.from({ length: near.index.count / 3 }, (_, t) => [0, 1, 2].map((k) => near.index.getX(t * 3 + k)))

/** Metres from a point to the fur, below zero inside the dog. */
function above(points, p) {
  const [triangle, closest, normal] = [new THREE.Triangle(), new THREE.Vector3(), new THREE.Vector3()]
  let [best, facing] = [Infinity, 0]
  for (const f of faces) {
    triangle.set(...f.map((i) => points[i]))
    if (triangle.a.distanceTo(p) > best + 0.06) continue
    const d = triangle.closestPointToPoint(p, closest).distanceTo(p)
    if (d > best + 1e-6) continue
    const now = triangle.getNormal(normal).dot(closest.sub(p).negate()) / (d || 1)
    // Triangles that share the nearest edge can disagree. The one that faces the point most is right.
    if (d < best - 1e-6 || Math.abs(now) > Math.abs(facing)) facing = now
    best = Math.min(best, d)
  }
  return best * (facing < 0 ? -1 : 1)
}

/** The player accepts the offer, and only the place `[right, ahead]` beside the dog is free. */
function setUp([right, ahead]) {
  const members = createMembers(dogWalker, known, rng(3))
  const [owner, dog] = members
  Object.assign(owner, { x: -1, z: -0.8, y: 0, heading: 0, floor: 0 })
  Object.assign(dog, { x: 0, z: 0, y: 0, heading: 0.6, floor: 0 })
  Object.assign(dog.animal, { x: 0, z: 0, floor: 0, heading: 0.6 })
  const free = { x: ahead * Math.sin(0.6) - right * Math.cos(0.6), z: ahead * Math.cos(0.6) + right * Math.sin(0.6) }
  const walker = { x: 2, z: 1.2, y: 1.68, yaw: 0, pitch: 0, floor: 0, crouch: 0, free: false, seat: null, speed: { x: 0, z: 0 }, pushed: (x, z) => (Math.hypot(x - free.x, z - free.z) < 0.01 ? [x, z] : [x + 1, z]), world: { city: { terrain: { walk: () => 0 } } } }
  const story = new PettingStory({ members, isOnStreet: false }, { walker })
  const outfit = new Outfit([])
  addMitten(outfit, () => dog.hand)
  const mesh = outfit.mesh(new THREE.MeshBasicMaterial())
  const pass = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += 1 / 30) {
      story.update(1 / 30)
      dog.animal.update(1 / 30)
      dog.animal.pose()
      outfit.update(1 / 30)
      mesh.skeleton.update()
      each(t)
    }
  }
  pass(0.5)
  story.offers[0].act()
  pass(1.4)
  assert.equal(story.state, 'pets')
  return { dog, walker, mesh, pass }
}

/** The points of the mitten that belong to the palm and the fingers. */
const mittenOf = (mesh) => Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => i).filter((i) => mesh.geometry.attributes.skinIndex.getX(i) < 2 && mesh.geometry.attributes.position.getZ(i) > -0.065)

for (const [i, name] of ['beside the fore feet', 'further back', 'further away'].entries()) {
  const place = PLACES[i]
  test(`the palm stays on the fur during a whole stroke and does not go into the dog, with the player ${name}`, () => {
    const { dog, mesh, pass } = setUp(place)
    const hand = mittenOf(mesh)
    let [frame, touched, far, deep] = [0, 0, 0, 0]
    pass(3.1, () => {
      if (frame++ % 4) return
      const points = skin(dog.animal)
      if (dog.hand.isOnFur) {
        touched++
        const away = above(points, dog.hand.at)
        far = Math.max(far, Math.abs(away))
      }
      for (const i of hand) if (i % 3 === 0) deep = Math.min(deep, above(points, mesh.getVertexPosition(i, new THREE.Vector3())))
    })
    assert.ok(touched > 8)
    // The coat of a dog and a woollen mitten are soft, and the hand bridges the hollow before the shoulders.
    assert.ok(far < 0.02, `the palm is ${far.toFixed(3)} m from the fur`)
    assert.ok(deep > -0.018, `the mitten is ${(-deep).toFixed(3)} m deep in the dog`)
  })

  test(`the arm does not hide the face and comes from below, with the player ${name}`, () => {
    const { dog, walker, pass } = setUp(place)
    pass(3, () => {
      const { wrist, elbow, shoulder } = dog.hand
      assert.ok(Math.abs(wrist.distanceTo(elbow) - FORE) < 0.005 && Math.abs(elbow.distanceTo(shoulder) - UPPER) < 0.005)
      const eye = new THREE.Vector3(walker.x, 0.88, walker.z)
      const camera = new THREE.PerspectiveCamera(62, 1.6, 0.05, 10)
      camera.position.copy(eye)
      camera.rotation.set(walker.pitch, walker.yaw, 0, 'YXZ')
      camera.updateMatrixWorld()
      const seen = (p) => p.clone().project(camera)
      assert.ok(seen(elbow).y < -0.75, `the elbow is in the picture at ${seen(elbow).y.toFixed(2)}`)
      const nose = seen(dog.animal.point('head', [0, 0.5613, -0.2334], new THREE.Vector3()))
      const arm = [dog.hand.at, wrist, elbow].map(seen)
      for (let t = 0; t <= 1; t += 0.1) for (const [a, b] of [[arm[0], arm[1]], [arm[1], arm[2]]]) {
        const [dx, dy] = [(a.x + (b.x - a.x) * t - nose.x) * 1.6, a.y + (b.y - a.y) * t - nose.y]
        assert.ok(Math.hypot(dx, dy) > 0.14, `the arm is ${Math.hypot(dx, dy).toFixed(2)} from the nose`)
      }
    })
  })
}
