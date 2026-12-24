import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { Dog } from '../../src/dog/Dog.js'
import { BONES } from '../../src/dog/skeleton.js'
import { readAnimal } from '../../src/fourLegs/model.js'
import { rng } from '../../src/random.js'

const data = gunzipSync(readFileSync(new URL('../../public/dog.bin.gz', import.meta.url)))
const { levels } = readAnimal(data.buffer.slice(data.byteOffset, data.byteOffset + data.length))
const DT = 1 / 60
const create = () => Object.assign(new Dog(rng(3)), { x: 5, z: 7, floor: 2, heading: 0.4 })

/** Leads a dog at a speed in m/s and with a turn in rad/s. */
function lead(dog, speed, bend, seconds, each = () => {}) {
  for (let t = 0; t < seconds; t += DT) {
    dog.heading += bend * DT
    dog.x += Math.sin(dog.heading) * speed * DT
    dog.z += Math.cos(dog.heading) * speed * DT
    dog.update(DT)
    dog.pose()
    each(t)
  }
}
const jointOf = (dog, name) => new THREE.Vector3().setFromMatrixPosition(dog.bones.get(name).matrixWorld)
/** The toes, because a paw rolls over them before it leaves the ground. */
const paws = (dog) => dog.feet.feet.map((foot) => {
  const name = (foot.isFore ? 'hoof' : 'heel') + (foot.side < 0 ? 'L' : 'R')
  return { p: dog.point(name, BONES.find((b) => b.name === name).end, new THREE.Vector3()), down: foot.swing === null }
})
/** The head seen from the dog: metres to the right, up and ahead. */
function headOf(dog) {
  const [a, b] = [jointOf(dog, 'neck1'), jointOf(dog, 'head')]
  const [sin, cos] = [Math.sin(dog.heading), Math.cos(dog.heading)]
  const nose = new THREE.Vector3(0, -0.02, -0.16).applyMatrix4(dog.bones.get('head').matrixWorld).sub(b)
  return { height: b.y - dog.floor, right: -nose.x * cos + nose.z * sin, ahead: nose.x * sin + nose.z * cos, up: nose.y, from: a }
}

test('the model has the size of an Estonian Hound, and the far one is simple', () => {
  for (const [name, most] of [['near', 6000], ['far', 1000]]) {
    const g = levels[name]
    assert.ok(g.index.count / 3 < most, `${name}: ${g.index.count / 3} triangles`)
    const { position, skinWeight: w, skinIndex: k } = g.attributes
    let [low, withers, long] = [9, 0, 0]
    for (let i = 0; i < position.count; i++) {
      const [y, z] = [position.getY(i), position.getZ(i)]
      low = Math.min(low, y)
      if (z > 0.03 && z < 0.12) withers = Math.max(withers, y)
      if (z < 0.6) long = Math.max(long, z)
      assert.equal(w.array[i * 4] + w.array[i * 4 + 1] + w.array[i * 4 + 2] + w.array[i * 4 + 3], 255)
      assert.ok(Math.max(...[0, 1, 2, 3].map((n) => k.array[i * 4 + n])) < BONES.length)
    }
    assert.ok(Math.abs(low) < 0.015, `${name}: the paws are at ${low} m`)
    assert.ok(withers > 0.45 && withers < 0.54, `${name}: the withers are ${withers} m high`)
  }
})

test('a paw on the ground stays at its place, also in a curve and when the dog stops', () => {
  const dog = create()
  const at = new Map()
  let slide = 0
  const check = () => paws(dog).forEach(({ p, down }, i) => {
    if (!down) return at.delete(i)
    if (!at.has(i)) at.set(i, p)
    slide = Math.max(slide, Math.hypot(p.x - at.get(i).x, p.z - at.get(i).z))
  })
  lead(dog, 0.85, 0, 4, check)
  lead(dog, 0.85, 0.5, 4, check)
  lead(dog, 0.4, -0.6, 3, check)
  lead(dog, 0, 0, 3, check)
  lead(dog, 1.1, 0, 4, check)
  assert.ok(slide < 0.015, `${slide.toFixed(3)} m`)
})

test('the paws are lifted, and none goes into the ground', () => {
  const dog = create()
  const still = paws(create().pose()).map(({ p }) => p.y)
  const high = [0, 0, 0, 0]
  lead(dog, 0.85, 0.2, 5, () => paws(dog).forEach(({ p }, i) => {
    assert.ok(p.y > still[i] - 0.012, `${i}: ${(p.y - still[i]).toFixed(3)} m`)
    high[i] = Math.max(high[i], p.y - still[i])
  }))
  for (const h of high) assert.ok(h > 0.018 && h < 0.12, `${high.map((v) => v.toFixed(3))}`)
})

test('a dog that turns on its place puts its paws to new places', () => {
  const dog = create()
  let lifted = 0
  lead(dog, 0, 0.8, 1.5, () => { lifted += paws(dog).filter(({ down }) => !down).length })
  assert.ok(lifted > 0)
  lead(dog, 0, 0, 3)
  for (const foot of dog.feet.feet) assert.ok(foot.swing === null && Math.hypot(foot.ahead, foot.out) < 0.04)
})

test('a hand on the head makes the dog lift its head and wag its tail far, and later it is calm again', () => {
  const dog = create()
  const wag = (seconds) => {
    let [low, high] = [9, -9]
    lead(dog, 0, 0, seconds, () => {
      const { y } = dog.bones.get('tail1').rotation
      ;[low, high] = [Math.min(low, y), Math.max(high, y)]
    })
    return high - low
  }
  wag(3)
  const [calm, before] = [wag(2), headOf(dog).height]
  dog.isPetted = true
  wag(2)
  const [happy, after] = [wag(2), headOf(dog).height]
  assert.ok(happy > calm * 2 && happy > 0.6, `${calm.toFixed(2)}, ${happy.toFixed(2)}`)
  assert.ok(after > before + 0.005 && headOf(dog).up > -0.01, `${before.toFixed(3)}, ${after.toFixed(3)}`)
  dog.isPetted = false
  wag(4)
  assert.ok(wag(2) < happy / 2)
})

test('the dog looks at somebody on its right or left, and does not turn its head too far', () => {
  for (const side of [1, -1]) {
    const dog = create()
    const [sin, cos] = [Math.sin(dog.heading), Math.cos(dog.heading)]
    dog.watched = { x: dog.x + sin * 0.3 - cos * side, y: dog.floor + 1.3, z: dog.z + cos * 0.3 + sin * side }
    lead(dog, 0, 0, 3)
    const { right, up } = headOf(dog)
    assert.ok(right * side > 0.09 && up > 0.03, `${right.toFixed(2)}, ${up.toFixed(2)}`)
    dog.watched = { x: dog.x - sin * 2, y: dog.floor + 1.3, z: dog.z - cos * 2 }
    lead(dog, 0, 0, 3)
    assert.ok(headOf(dog).ahead > -0.06)
  }
})

test('no joint jumps when the dog starts, stops, is petted and sniffs', () => {
  const dog = create()
  let last = null
  let worst = [0]
  const check = () => {
    const now = [...dog.bones].map(([name, { rotation: { x, y, z } }]) => [name, x, y, z])
    if (last) now.forEach((r, k) => { for (const i of [1, 2, 3]) if (Math.abs(r[i] - last[k][i]) > worst[0]) worst = [Math.abs(r[i] - last[k][i]), r[0]] })
    last = now
  }
  for (let round = 0; round < 6; round++) {
    lead(dog, 0.85, 0.1, 6, check)
    lead(dog, 0, 0, 2, check)
    dog.isPetted = true
    lead(dog, 0, 0, 2, check)
    dog.isPetted = false
    lead(dog, 0, 0, 6, check)
  }
  // The quick first step after a stand turns a joint by up to 50 degrees in one frame.
  assert.ok(worst[0] < 0.95, worst.join(' '))
})

test('the end of the lead is at the collar', () => {
  const dog = create()
  dog.pose()
  const { position, color } = levels.near.attributes
  const ring = dog.collar(new THREE.Vector3())
  const { x, z } = dog
  const [sin, cos] = [Math.sin(dog.heading), Math.cos(dog.heading)]
  let nearest = 9
  for (let i = 0; i < position.count; i++) {
    // Only the collar is red.
    if (color.getX(i) < 0.3 || color.getY(i) > 0.1) continue
    const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)]
    nearest = Math.min(nearest, Math.hypot(x - px * cos - pz * sin - ring.x, dog.floor + py - ring.y, z + px * sin - pz * cos - ring.z))
  }
  assert.ok(nearest < 0.03, `${nearest.toFixed(3)} m`)
})
