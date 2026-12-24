import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { createMotion } from '../../src/people/playback.js'
import { rng } from '../../src/random.js'
import { Wearer } from '../../src/scenes/wear/Wearer.js'
import { bodyGeometry, glassGeometry } from '../../src/tractor/model.js'
import { LENGTH } from '../../src/tractor/route.js'
import { DRIVER, WHEEL } from '../../src/tractor/size.js'
import { Tractor } from '../../src/tractor/Tractor.js'
import { DRY, showTrail, trailGeometry } from '../../src/tractor/trail.js'
import { loadPeople } from '../support/people.js'

test('the driver sits inside the cab with both hands on the wheel', async () => {
  const [character] = await loadPeople('m4')
  const person = { character, scale: 0.97, width: 1, x: 0, y: DRIVER.floor, z: DRIVER.z, heading: 0, motion: createMotion('drive') }
  const wearer = new Wearer(person)
  for (let time = 0; time < 12; time += 1.7) {
    Object.assign(person.motion, { time, fromTime: time })
    wearer.follow()
    for (const side of ['L', 'R']) {
      const grip = wearer.grip(side)
      const away = Math.hypot(grip.x, grip.y - DRIVER.floor - WHEEL.y, grip.z - DRIVER.z - WHEEL.z)
      assert.ok(Math.abs(away - WHEEL.radius) < 0.035, `${side} is ${away.toFixed(3)} m from the middle of the wheel`)
    }
    for (const { p, bones } of wearer.body) {
      const at = new THREE.Vector3()
      for (const [name, weight] of bones) at.add(p.clone().applyMatrix4(wearer.pose(name)).multiplyScalar(weight))
      at.applyMatrix4(wearer.place)
      assert.ok(Math.abs(at.x) < 0.5 && at.y < 1.94 && at.z > -0.95, `a point of the body at ${at.toArray().map((v) => v.toFixed(2))} is outside`)
    }
  }
})

test('the model is small', async () => {
  const triangles = [await bodyGeometry(), glassGeometry()].reduce((sum, g) => sum + g.index.count / 3, 0)
  assert.ok(triangles < 12000, `${triangles}`)
})

test('only the strip behind the brush is drawn', () => {
  const geometry = trailGeometry()
  const { index, attributes: { along } } = geometry
  for (const s of [0, 1.7, 200, LENGTH - 0.1, LENGTH + 1.7]) {
    showTrail(geometry, s)
    const { start, count } = geometry.drawRange
    const shown = Array.from(index.array.slice(start, start + count), (i) => along.getX(i))
    assert.ok(Math.min(...shown) <= s - DRY + 1 && Math.max(...shown) >= Math.min(s, LENGTH) - 1, `at ${s}`)
  }
})

test('a tractor that is away has no body, no sound and no obstacle', () => {
  const tractor = new Tractor({ city: { terrain: { ground: () => 0 } }, random: rng(2), people: () => null })
  Object.assign(tractor.round, { isAway: true, left: 100 })
  tractor.update(0.1, { x: 187, z: 230 })
  assert.deepEqual([tractor.people, tractor.bodies, tractor.colliders, tractor.heard], [[], [], [], []])
  assert.equal(tractor.group, undefined)
})
