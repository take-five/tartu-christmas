import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { axesOf, within } from '../../src/bus/pose.js'
import { Carriage } from '../../src/carriage/Carriage.js'
import { Reins } from '../../src/carriage/Reins.js'
import { Riders } from '../../src/carriage/Riders.js'
import { Rig } from '../../src/carriage/model/Rig.js'
import { EYES } from '../../src/carriage/model/coach.js'
import { readAnimal } from '../../src/fourLegs/model.js'
import { Wearer } from '../../src/scenes/wear/Wearer.js'
import { posed } from '../scenes/dressed.js'
import { loadCentre } from '../scenes/world.js'
import { loadPeople } from '../support/people.js'

const data = gunzipSync(readFileSync(new URL('../../public/horse.bin.gz', import.meta.url)))
const model = readAnimal(data.buffer.slice(data.byteOffset, data.byteOffset + data.length))
const [character] = await loadPeople('m9')
const { city, walk } = loadCentre()
const DT = 1 / 30

/** The carriage with its driver on the way, without other people. */
function setOff() {
  const carriage = new Carriage(city.terrain)
  const rig = new Rig(model.bones)
  const riders = new Riders({ carriage, characters: new Map([['m9', character]]), walk })
  const wearer = new Wearer(riders.driver)
  const reins = new Reins(rig, wearer)
  const show = () => {
    rig.place(carriage.at, carriage.poses, carriage.driven, true)
    wearer.follow()
    reins.follow()
    rig.skeleton.update()
  }
  const drive = (seconds) => {
    for (let t = 0; t < seconds; t += DT) {
      rig.horse.update(carriage.update(DT), DT)
      riders.update(DT)
    }
    show()
  }
  drive(DT)
  return { carriage, rig, riders, wearer, drive }
}

const mesh = (rig) => {
  const made = new THREE.SkinnedMesh(model.levels.near, new THREE.MeshBasicMaterial())
  made.bind(rig.skeleton, new THREE.Matrix4())
  return made
}
const { position, skinIndex, skinWeight } = model.levels.near.attributes
const share = (i, name) => {
  const bone = model.bones.findIndex((b) => b.name === name)
  return [0, 1, 2, 3].reduce((sum, k) => sum + (skinIndex.getComponent(i, k) === bone ? skinWeight.getComponent(i, k) : 0), 0)
}
const corners = Array.from({ length: position.count }, (_, i) => i)
const middle = (body, list) => list.reduce((sum, i) => sum.add(body.getVertexPosition(i, new THREE.Vector3())), new THREE.Vector3()).divideScalar(list.length)

test('each rein ends in a hand of the driver on the whole way', (t) => {
  const { rig, wearer, carriage, drive } = setOff()
  carriage.start(0)
  const body = mesh(rig)
  const ends = Object.fromEntries([['L', -1], ['R', 1]].map(([side, sign]) => [side, corners.filter((i) => share(i, 'hands') > 0.99 && position.getX(i) * sign > 0)]))
  let worst = 0
  // This part of the round has straight streets and turns.
  for (let k = 0; k < 30; k++) {
    drive(6)
    for (const [side, list] of Object.entries(ends)) worst = Math.max(worst, middle(body, list).distanceTo(wearer.grip(side)))
  }
  t.diagnostic(`${worst.toFixed(3)} m`)
  assert.ok(carriage.driven > 200, `${carriage.driven} m`)
  assert.ok(worst < 0.03, `${worst.toFixed(3)} m`)
})

test('each rein stays at the bit when the horse nods and turns its head', () => {
  const { rig, drive } = setOff()
  const body = mesh(rig)
  // The bit is the brass ring that is farthest forward. The rein is the strap between the head and the chest.
  const isBrass = (i) => model.levels.near.attributes.color.getW(i) > 0.97
  for (const side of [-1, 1]) {
    const ours = corners.filter((i) => position.getX(i) * side > 0)
    const brass = ours.filter((i) => isBrass(i) && share(i, 'head') > 0.99)
    const front = Math.min(...brass.map((i) => position.getZ(i)))
    const bit = brass.filter((i) => position.getZ(i) < front + 0.08)
    const rein = ours.filter((i) => share(i, 'head') > 0.8 && share(i, 'chest') > 0.05 && share(i, 'head') + share(i, 'chest') > 0.99)
    assert.ok(bit.length && rein.length)
    const length = () => middle(body, bit).distanceTo(middle(body, rein))
    drive(1)
    const first = length()
    const faces = new Set()
    for (let k = 0; k < 40; k++) {
      drive(2)
      assert.ok(Math.abs(length() - first) < 0.03, `${(length() - first).toFixed(3)} m`)
      faces.add(middle(body, bit).distanceTo(rig.horse.root.getWorldPosition(new THREE.Vector3())).toFixed(2))
    }
    assert.ok(faces.size > 1, 'the head moves')
  }
})

test('the driver holds the hands in front of the belly, one beside the other', () => {
  const { wearer, drive } = setOff()
  for (let k = 0; k < 10; k++) {
    drive(0.7)
    const [left, right] = ['L', 'R'].map((side) => wearer.grip(side))
    const [lap, chest] = ['Pelvis', 'Spine2'].map((name) => wearer.joint(name).applyMatrix4(wearer.place))
    for (const hand of [left, right]) assert.ok(hand.y > lap.y + 0.12 && hand.y < chest.y, `${(hand.y - lap.y).toFixed(2)} m above the hip`)
    const apart = left.distanceTo(right)
    assert.ok(apart > 0.09 && apart < 0.25, `${apart.toFixed(2)} m apart`)
  }
})

/** The part of the picture of a computer that the driver covers for the player on the bench. */
function covered({ carriage, wearer }, columns = 96, rows = 60) {
  const camera = new THREE.PerspectiveCamera(62, columns / rows, 0.12, 100)
  const { dx, dz } = carriage.place
  camera.position.set(...within(axesOf(carriage.place, carriage.pose), EYES))
  camera.rotation.set(-0.04, Math.atan2(-dx, -dz), 0, 'YXZ')
  camera.updateMatrixWorld()
  const grid = new Uint8Array(columns * rows)
  const triangle = new THREE.Triangle()
  const at = new THREE.Vector3()
  const parts = ['coat', 'scarf', 'skin', 'hair', 'hat', 'trousers', 'shoes']
  for (const face of wearer.faces(parts)) {
    const [a, b, c] = face.map((p) => posed(wearer, p).project(camera)).map(({ x, y }) => new THREE.Vector3(((x + 1) / 2) * columns, ((y + 1) / 2) * rows, 0))
    triangle.set(a, b, c)
    for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))); x < Math.min(columns, Math.max(a.x, b.x, c.x)); x++)
      for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))); y < Math.min(rows, Math.max(a.y, b.y, c.y)); y++)
        if (triangle.containsPoint(at.set(x + 0.5, y + 0.5, 0))) grid[y * columns + x] = 1
  }
  const isRight = (_, i) => i % columns >= columns / 2
  const part = (list) => list.reduce((sum, v) => sum + v, 0) / list.length
  return { all: part([...grid]), right: part([...grid].filter(isRight)), from: Math.min(...[...grid.keys()].filter((i) => grid[i]).map((i) => i % columns)) / columns }
}

test('the driver leaves most of the view ahead free for the player', (t) => {
  const seen = covered(setOff())
  t.diagnostic(JSON.stringify(seen))
  assert.ok(seen.right < 0.17, `the driver covers ${(seen.right * 100).toFixed(0)} % of the right half`)
  assert.ok(seen.from > 0.63, 'the driver begins right of the middle of the picture')
})
