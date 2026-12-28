import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { Rig } from '../../../src/carriage/model/Rig.js'
import { SIZE } from '../../../src/carriage/size.js'
import { readAnimal } from '../../../src/fourLegs/model.js'
import { readLevels } from '../../../src/globe/felt/figures/load.js'
import { COACH_REST, PONY, PONY_REST, rigName } from '../../../src/globe/felt/heroes/carriage/bones.js'
import { inverseOf } from '../../../src/globe/felt/heroes/carriage/toyCarriage.js'

const url = (path) => new URL(`../../../public/${path}`, import.meta.url)
const unzipped = (path) => {
  const { buffer, byteOffset, length } = gunzipSync(readFileSync(url(path)))
  return buffer.slice(byteOffset, byteOffset + length)
}
const [pony, coach] = ['pony', 'coach'].map((name) => readLevels(unzipped(`globe/figures/${name}.bin.gz`)))
const FLAT = { y: 0, pitch: 0, lean: 0 }
const ahead = (z) => ({ x: 0, z, dx: 0, dz: -1 })
const PLACES = { horse: ahead(0), axle: ahead(SIZE.shafts), coach: ahead(SIZE.shafts + SIZE.wheelbase / 2) }
const POSES = { body: FLAT, wheels: FLAT, axle: FLAT, horse: FLAT }

/** The points of a figure in the world, { p, bone } with the bone that has most of a point. */
function posed(rig, geometry, rest) {
  const names = Object.keys(rest)
  const matrices = names.map((name) => {
    const bone = rig.horse.bones.get(rigName(name)) ?? rig.coach.get(rigName(name)) ?? rig.coach.get('body')
    return bone.matrixWorld.clone().multiply(inverseOf(rest[name]))
  })
  const { position, skinIndex, skinWeight } = geometry.attributes
  return Array.from({ length: position.count }, (_, i) => {
    const from = new THREE.Vector3().fromBufferAttribute(position, i)
    const p = new THREE.Vector3()
    let best = 0
    for (let k = 0; k < 4; k++) {
      p.addScaledVector(from.clone().applyMatrix4(matrices[skinIndex.getComponent(i, k)]), skinWeight.getComponent(i, k))
      if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k
    }
    return { p, bone: names[skinIndex.getComponent(i, best)] }
  })
}
/** The horse after so many seconds of a walk, or standing. */
function walked(rig, seconds, speed = 1.8) {
  for (let t = 0; t < seconds; t += 1 / 60) rig.horse.update(speed / 60, 1 / 60)
  rig.place(PLACES, POSES, speed * seconds, true)
}

test('the toy horse has the bones of the horse of the city', () => {
  const { bones } = readAnimal(unzipped('horse.bin.gz'))
  assert.deepEqual(PONY.map(({ name, parent }) => [name, parent ?? null]).sort(), bones.map(({ name, parent }) => [name, parent ?? null]).sort())
  for (const { name, at, end } of bones) {
    const own = PONY.find((b) => b.name === name)
    for (const [a, b] of [[at, own.at], [end, own.end]]) a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.002, `${name}: ${a} and ${b}`))
  }
  // Rig.js makes the bones in this order, so a parent has to come first.
  PONY.forEach(({ parent }, i) => assert.ok(!parent || PONY.findIndex(({ name }) => name === parent) < i))
})

test('every bone of the models moves with the carriage', () => {
  const rig = new Rig(PONY)
  for (const name of [...Object.keys(PONY_REST), ...Object.keys(COACH_REST)].filter((n) => n !== 'Key')) assert.ok(rig.horse.bones.has(rigName(name)) || rig.coach.has(rigName(name)), name)
  assert.equal(rigName('LForearm'), 'forearmL')
  assert.equal(rigName('LFront'), 'wheelFL')
})

test('the files are small enough, and the far models are cheap', () => {
  for (const name of ['pony', 'coach']) assert.ok(statSync(url(`globe/figures/${name}.bin.gz`)).size + statSync(url(`globe/figures/${name}.webp`)).size < 1.2e6, name)
  for (const levels of [pony, coach]) levels.forEach(({ index }, i) => assert.ok(index.count / 3 <= [20000, 6000, 1900][i], `level ${i}: ${index.count / 3}`))
})

test('in a walk the hooves on the ground stay on it, and none goes into it', () => {
  const rig = new Rig(PONY)
  // The carriage starts slowly, and here the horse is at full speed at once, so its first steps don't count.
  walked(rig, 3)
  for (let k = 0; k < 24; k++) {
    walked(rig, 0.11)
    const points = posed(rig, pony[1], PONY_REST)
    for (const [kind, isFore] of [['Hoof', true], ['Heel', false]]) for (const side of [-1, 1]) {
      const foot = rig.horse.feet.feet.find((f) => f.isFore === isFore && f.side === side)
      const low = Math.min(...points.filter(({ bone }) => bone === (side < 0 ? 'L' : 'R') + kind).map(({ p }) => p.y))
      assert.ok(low > -0.045, `${kind} ${side} is at ${low.toFixed(3)}`)
      if (foot.swing === null) assert.ok(low < 0.045, `${kind} ${side} floats at ${low.toFixed(3)}`)
    }
  }
})

test('the carriage stands on its wheels in the room of the one of the city, and the shafts end beside the horse', () => {
  const rig = new Rig(PONY)
  walked(rig, 1, 0)
  // The key has no bone in the Rig.
  const points = posed(rig, coach[1], COACH_REST).filter(({ bone }) => bone !== 'Key')
  const box = new THREE.Box3().setFromPoints(points.map(({ p }) => p))
  assert.ok(Math.abs(box.min.y) < 0.02, `the wheels are at ${box.min.y}`)
  assert.ok(box.max.x < 0.93 && box.min.x > -0.93, `${box.min.x} to ${box.max.x}`)
  assert.ok(box.max.z < SIZE.shafts + SIZE.wheelbase + SIZE.tail)
  for (const [name, z] of [['LFront', SIZE.shafts], ['RRear', SIZE.shafts + SIZE.wheelbase]]) {
    const own = points.filter(({ bone }) => bone === name).map(({ p }) => p)
    const middle = new THREE.Box3().setFromPoints(own).getCenter(new THREE.Vector3())
    assert.ok(Math.abs(middle.z - z) < 0.02 && Math.sign(middle.x) === (name[0] === 'L' ? -1 : 1), name)
  }
  const poles = posed(rig, pony[1], PONY_REST).filter(({ bone }) => bone === 'Shafts').map(({ p }) => p)
  const front = Math.min(...poles.map((p) => p.z))
  assert.ok(front > 0 && front < 0.45, `the shafts end at ${front}`)
})
