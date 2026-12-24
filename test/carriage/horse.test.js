import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { DUTY, FEET, Feet } from '../../src/fourLegs/Feet.js'
import { GAIT, Horse } from '../../src/carriage/horse/Horse.js'
import { readAnimal } from '../../src/fourLegs/model.js'

const data = gunzipSync(readFileSync(new URL('../../public/horse.bin.gz', import.meta.url)))
const { bones, levels } = readAnimal(data.buffer.slice(data.byteOffset, data.byteOffset + data.length))
const DT = 1 / 60
const run = (horse, speed, seconds, each = () => {}) => {
  for (let i = 0; i < seconds / DT; i++) {
    horse.update(speed * DT, DT)
    each(i * DT)
  }
}
/** World places of the four fetlocks, x to the right, y up and z backwards from the horse. */
const fetlocks = (horse) => {
  horse.root.updateMatrixWorld(true)
  return FEET.map(({ isFore, side }) => horse.bones.get((isFore ? 'hoof' : 'heel') + (side < 0 ? 'L' : 'R')).getWorldPosition(new THREE.Vector3()))
}

test('the model is a heavy horse of a real size', () => {
  for (const [name, most] of [['near', 13000], ['far', 3000]]) {
    const g = levels[name]
    assert.ok(g.index.count / 3 < most)
    g.computeBoundingBox()
    const { min, max } = g.boundingBox
    assert.ok(min.y > -0.05 && min.y < 0.05, `the hooves are at ${min.y} m`)
    assert.ok(max.y > 1.9 && max.y < 2.4, `the ears are at ${max.y} m`)
    assert.ok(max.x - min.x < 0.95)
    const { skinWeight: w, skinIndex: k } = g.attributes
    for (let i = 0; i < w.count; i++) assert.equal(w.array[i * 4] + w.array[i * 4 + 1] + w.array[i * 4 + 2] + w.array[i * 4 + 3], 255)
    assert.ok(k.array.every((b) => b < bones.length))
  }
})

test('a walk has four beats: left hind, left fore, right hind, right fore', () => {
  const feet = new Feet(GAIT)
  const beats = []
  for (let i = 0; i < 8 / DT; i++) {
    feet.update(1.7 * DT, DT)
    if (i > 2 / DT) beats.push(...feet.landed.map(({ name }) => ({ name, t: i * DT })))
  }
  const from = beats.findIndex(({ name }) => name === 'hindL')
  assert.deepEqual(beats.slice(from, from + 8).map(({ name }) => name), ['hindL', 'foreL', 'hindR', 'foreR', 'hindL', 'foreL', 'hindR', 'foreR'])
  const gaps = beats.slice(1).map(({ t }, i) => t - beats[i].t)
  assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.06, 'the beats are even')
})

test('two or three feet carry the walking horse', () => {
  const feet = new Feet(GAIT)
  const seen = new Set()
  for (let i = 0; i < 8 / DT; i++) {
    feet.update(1.7 * DT, DT)
    if (i > 2 / DT) seen.add(feet.feet.filter(({ swing }) => swing === null).length)
  }
  assert.ok(DUTY > 0.5)
  assert.deepEqual([...seen].sort(), [2, 3])
})

test('a hoof on the ground stays where it is, while the horse walks and while it stops', () => {
  const horse = new Horse(bones)
  let way = 0
  let last = null
  let worst = 0
  let speed = 0
  const speeds = [[1.7, 8], [1, 2], [0.4, 2], [0, 6], [0.5, 1], [1.7, 6]]
  for (const [goal, seconds] of speeds) for (let i = 0; i < seconds / DT; i++) {
    speed += Math.max(-0.8 * DT, Math.min(0.5 * DT, goal - speed))
    horse.update(speed * DT, DT)
    way += speed * DT
    const now = fetlocks(horse).map((p, k) => ({ f: way - p.z, y: p.y, down: horse.feet.feet[k].swing === null }))
    if (last) now.forEach((p, k) => { if (p.down && last[k].down) worst = Math.max(worst, Math.abs(p.f - last[k].f)) })
    last = now
  }
  // Resting a hind leg on its toe moves the fetlock slowly.
  assert.ok(worst < 0.012, `${worst} m in one frame`)
})

test('no hoof goes below the ground, and the legs do not stretch', () => {
  const horse = new Horse(bones)
  const still = fetlocks(new Horse(bones)).map(({ y }) => y)
  run(horse, 1.7, 6, () => fetlocks(horse).forEach(({ y }, k) => assert.ok(y > still[k] - 0.02, `${FEET[k].name} ${y}`)))
})

test('no joint jumps when the horse starts, walks and stops', () => {
  const horse = new Horse(bones)
  let last = null
  let worst = [0]
  let speed = 0
  for (let i = 0; i < 60 / DT; i++) {
    const goal = i * DT % 20 < 12 ? 1.7 : 0
    speed += Math.max(-0.8 * DT, Math.min(0.5 * DT, goal - speed))
    horse.update(speed * DT, DT)
    const now = [...horse.bones].map(([name, b]) => [name, b.rotation.x])
    if (last) now.forEach(([name, x], k) => { if (Math.abs(x - last[k][1]) > worst[0]) worst = [Math.abs(x - last[k][1]), name, i * DT] })
    last = now
  }
  assert.ok(worst[0] < 0.35, worst.join(' '))
})

test('a standing horse puts all feet down, rests a hind leg, and moves its ears and its head', () => {
  const horse = new Horse(bones)
  run(horse, 1.7, 4)
  run(horse, 0, 6)
  assert.ok(horse.feet.feet.every(({ swing, ahead }) => swing === null && Math.abs(ahead) < 0.06))
  const range = new Map(['earL', 'neck1', 'heelL', 'heelR', 'tail2'].map((name) => [name, [Infinity, -Infinity]]))
  run(horse, 0, 90, () => {
    for (const [name, r] of range) {
      const { x, y, z } = horse.bones.get(name).rotation
      const v = x + y + z
      Object.assign(r, [Math.min(r[0], v), Math.max(r[1], v)])
    }
  })
  for (const [name, [lo, hi]] of range) assert.ok(hi - lo > 0.08, `${name} moves ${hi - lo}`)
})
