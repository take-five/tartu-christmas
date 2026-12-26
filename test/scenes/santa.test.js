import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { santa } from '../../src/scenes/groups/santa.js'
import { layer } from '../../src/scenes/wear/cloth.js'
import { BEARD } from '../../src/scenes/wear/santa.js'
import { readCharacters } from './characters.js'
import { dress, moments, posed } from './dressed.js'

const [member] = santa.members
const made = dress({ ...santa, members: [member] }, await readCharacters([member.id]))
const [wearer] = made.outfit.wearers
const { eye } = wearer.person.character
const { index, attributes: { motif, position } } = made.mesh.geometry
const all = Array.from({ length: motif.count }, (_, i) => i)
const isBeard = all.map((i) => motif.getZ(i) === layer('beard'))
/** The part of the beard that lies on the clothes. */
const beard = all.filter((i) => isBeard[i] && Math.abs(position.getX(i)) < 0.1 && position.getY(i) < eye - 0.25)
const low = Math.min(...beard.map((i) => position.getY(i)))
const ends = beard.filter((i) => position.getY(i) < low + 0.03)
const isNear = (x, y) => Math.abs(x) < 0.25 && y > low - 0.1 && y < eye - 0.1
const coat = wearer.faces(['coat', 'scarf'], { isClose: true, low: low - 0.1, high: eye - 0.1 }).filter((corners) => corners.every(({ p, isArm }) => !isArm && p.z > 0 && isNear(p.x, p.y)))
const fur = Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map((k) => index.getX(i * 3 + k))).filter((f) => f.every((i) => !isBeard[i] && isNear(position.getX(i), position.getY(i))))

/** Metres from the coat or its fur forward to points of the beard, over the whole movement of both poses. */
function gaps(which) {
  const found = []
  const [ray, hit] = [new THREE.Ray(undefined, new THREE.Vector3(0, 0, -1)), new THREE.Vector3()]
  for (const clip of ['pose-sack', 'pose-sackWave']) for (const _ of moments(made, [clip], 10)) {
    const points = made.points()
    const faces = [...coat.map((corners) => corners.map((b) => posed(wearer, b))), ...fur.map((f) => f.map((i) => points[i]))]
    for (const i of which) {
      ray.origin.copy(points[i]).setZ(2)
      const front = Math.max(...faces.map((f) => (ray.intersectTriangle(...f, false, hit) ? hit.z : -Infinity)))
      if (front > -Infinity) found.push(points[i].z - front)
    }
  }
  assert.ok(found.length > which.length * 15)
  return found
}

const text = (list) => `${Math.min(...list).toFixed(3)} to ${Math.max(...list).toFixed(3)} m`

test('the lower end of the beard lies on the coat while Santa moves', (t) => {
  const away = gaps(ends)
  t.diagnostic(`the end: ${text(away)}`)
  assert.ok(Math.min(...away) > -0.002 && Math.max(...away) < 0.02, text(away))
})

test('nobody looks through between the beard and the coat from the side', (t) => {
  // The last row of the sheet is the lower edge on both sides.
  const { rows, columns } = BEARD
  const last = isBeard.indexOf(true) + (rows - 1) * columns
  const edges = Array.from({ length: columns }, (_, k) => last + k).filter((i) => position.getY(i) < eye - 0.2 && Math.abs(position.getX(i)) < 0.1)
  assert.ok(edges.length > 4)
  const away = gaps(edges)
  t.diagnostic(`the edges: ${text(away)}`)
  // The edge passes from the fur to the coat, which lies 3 cm lower.
  assert.ok(Math.max(...away) < 0.04, text(away))
})

test('no fold of the coat covers the beard', (t) => {
  const away = gaps(beard)
  t.diagnostic(`all: ${text(away)}`)
  // Its edge can lie below the edge of the collar.
  assert.ok(Math.min(...away) > -0.02, text(away))
})

const skin = wearer.faces(['skin'], { isClose: true, low: eye - 0.16, high: eye + 0.08 }).map((corners) => corners.map(({ p }) => p))
/** Metres from the skin forward to a point of the beard or of the eyebrows, before Santa moves. */
function beforeSkin(i) {
  const [ray, hit] = [new THREE.Ray(new THREE.Vector3(position.getX(i), position.getY(i), 2), new THREE.Vector3(0, 0, -1)), new THREE.Vector3()]
  return position.getZ(i) - Math.max(...skin.map((f) => (ray.intersectTriangle(...f, false, hit) ? hit.z : -Infinity)))
}

test('both eyebrows of Santa lie on his skin', () => {
  for (const side of [-1, 1]) {
    const brow = all.filter((i) => isBeard[i] && position.getY(i) > eye + 0.01 && position.getY(i) < eye + 0.05 && position.getX(i) * side > 0.015)
    const seen = brow.map(beforeSkin).filter((far) => far > 0.002)
    assert.ok(seen.length > brow.length / 2, `side ${side}: ${seen.length} of ${brow.length} points are before the skin`)
    assert.ok(Math.max(...seen) < 0.016, text(seen))
  }
})

test('the beard begins on the skin below the mouth, because a dark gap was there', () => {
  const first = isBeard.indexOf(true)
  const upper = Array.from({ length: BEARD.columns }, (_, k) => first + k).filter((i) => Math.abs(position.getX(i)) < 0.04)
  const away = upper.map(beforeSkin)
  assert.ok(upper.length > 5 && Math.max(...away) < 0.001, text(away))
})

test('the scarf does not come through the beard below the chin', (t) => {
  const first = isBeard.indexOf(true)
  const chin = Array.from({ length: BEARD.columns * 3 }, (_, k) => first + BEARD.columns + k).filter((i) => Math.abs(position.getX(i)) < 0.06)
  const away = gaps(chin)
  t.diagnostic(`below the chin: ${text(away)}`)
  assert.ok(Math.min(...away) > 0, text(away))
})
