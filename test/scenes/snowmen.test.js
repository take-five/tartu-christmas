import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { LightField } from '../../src/light/LightField.js'
import { BONES, snowmanGeometry } from '../../src/scenes/snowman/shape.js'
import { poseSnowman } from '../../src/scenes/snowman/pose.js'
import { END, READY, STAGES, WAYS } from '../../src/scenes/snowman/plan.js'
import { HEAD, HEIGHTS } from '../../src/scenes/snowman/sizes.js'
import { Snowmen } from '../../src/scenes/snowman/Snowmen.js'
import { SnowmenDrawing } from '../../src/scenes/snowman/SnowmenDrawing.js'
import { SIDE } from '../../src/scenes/snowman/track.js'

const matrices = BONES.map(() => new THREE.Matrix4())
const geometry = await snowmanGeometry()
/** The points of some parts at a time of the work. */
function pointsAt(time, wanted = BONES) {
  poseSnowman(time, matrices)
  const { position, skinIndex } = geometry.attributes
  return Array.from({ length: position.count }, (_, i) => ({ part: BONES[skinIndex.getX(i)], p: new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(matrices[skinIndex.getX(i)]) })).filter(({ part }) => wanted.includes(part))
}
const heightOf = (points) => Math.max(...points.map(({ p }) => p.y))

test('the finished snowman is as high as a child, stands in the snow, and has a face, a scarf and arms in front of its balls', () => {
  const points = pointsAt(END)
  const top = heightOf(points.filter(({ part }) => part === 'head'))
  assert.ok(top > 1.3 && top < 1.45, `${top}`)
  assert.ok(Math.min(...points.map(({ p }) => p.y)) > -0.08)
  const middle = new THREE.Vector3(0, HEIGHTS.head, 0)
  const surface = points.filter(({ part, p }) => part === 'head' && p.z > 0.12).map(({ p }) => p)
  // The surface is uneven, and a stone in a hollow would not be seen.
  const stones = points.filter(({ part, p }) => part === 'stones' && p.distanceTo(middle) > HEAD.full).map(({ p }) => p)
  for (const p of stones) {
    const near = surface.reduce((a, b) => (a.distanceTo(p) < b.distanceTo(p) ? a : b))
    assert.ok(near.distanceTo(p) < 0.06)
  }
  assert.ok(stones.length > 50)
  assert.ok(Math.max(...points.filter(({ part }) => part === 'twigs').map(({ p }) => p.x)) > 0.5)
})

test('each stage adds something to the snowman, and nothing goes away', () => {
  const things = (time) => {
    poseSnowman(time, matrices)
    return BONES.filter((_, i) => matrices[i].getMaxScaleOnAxis() > 0)
  }
  assert.deepEqual(things(STAGES.baseRolls), ['base', 'middle', 'head'])
  assert.deepEqual(things(STAGES.headOn - 1), ['base', 'middle', 'head', 'lowerJoint'])
  assert.deepEqual(things(READY + 1), BONES)
  let before = 0
  for (let time = 0; time < END; time += 1) {
    const now = things(time).length
    assert.ok(now >= before)
    before = now
  }
})

test('a rolling ball turns as far as it goes', () => {
  const at = (time) => {
    poseSnowman(time, matrices)
    return new THREE.Vector3(0, 1, 0).transformDirection(matrices[0])
  }
  const time = STAGES.baseRolls + 20
  const angle = at(time).angleTo(at(time + 0.1))
  const slope = angle / (0.04 / 0.27)
  assert.ok(slope > 0.6 && slope < 1.3, `${slope}`)
})

test('all marks of the balls are on the sheet', () => {
  for (const way of Object.values(WAYS)) for (let s = 0; s < way.length; s += 0.1) for (const v of way.at(s).at) assert.ok(Math.abs(v) + 0.3 < SIDE / 2)
})

test('a snowman is drawn only near the player, and a finished one stays as it is', () => {
  const scene = new THREE.Scene()
  const snowmen = new Snowmen()
  const drawing = new SnowmenDrawing({ scene, field: new LightField(), snowmen, walk: () => 2, geometry })
  const site = snowmen.at({ x: 10, z: 20, heading: 1 })
  drawing.update({ x: 1000, z: 0 })
  assert.equal(scene.children.length, 0)
  drawing.update({ x: 0, z: 0 })
  assert.equal(scene.children.length, 2)
  site.time = END
  drawing.update({ x: 0, z: 0 })
  const [man, marks] = scene.children
  const before = man.skeleton.bones.map(({ matrixWorld }) => matrixWorld.toArray())
  drawing.update({ x: 0, z: 150 })
  assert.deepEqual([man.visible, marks.visible], [true, false])
  drawing.update({ x: 0, z: 400 })
  assert.deepEqual([man.visible, marks.visible], [false, false])
  drawing.update({ x: 0, z: 0 })
  assert.equal(scene.children.length, 2)
  assert.deepEqual(man.skeleton.bones.map(({ matrixWorld }) => matrixWorld.toArray()), before)
})

test('a snowman that the family has left is finished only when the player is too far away to see it grow', () => {
  const snowmen = new Snowmen()
  const spot = { x: 0, z: 0, heading: 0 }
  snowmen.at(spot).time = 30
  snowmen.leave(spot)
  snowmen.update({ x: 60, z: 0 })
  assert.equal(snowmen.sites[0].time, 30)
  snowmen.update({ x: 200, z: 0 })
  assert.equal(snowmen.sites[0].time, END)
  snowmen.leave({ x: 500, z: 0 })
  assert.equal(snowmen.sites.length, 1)
})
