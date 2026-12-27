import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { readModels } from '../src/rooms/models.js'
import { GLASS_HOUSES, locate } from '../src/square/layout.js'
import { addMarket } from '../src/square/market/market.js'
import { StandDetails } from '../src/square/market/StandDetails.js'
import { createContext } from '../src/tiles/buildTile.js'
import { loadCity } from './centre.js'

const { ground } = loadCity().terrain
const bytes = gunzipSync(await readFile(new URL('../public/market/models.glb.gz', import.meta.url)))
const models = await readModels(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
const ctx = { ...createContext(), stands: [] }
addMarket(ctx, ground)

const boxOf = ({ name, matrix }) => {
  const box = new THREE.Box3()
  const { position } = models.get(name).attributes
  for (let i = 0; i < position.count; i++) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(matrix))
  return box
}
/** Half the size of a model across its shorter side. */
const halfOf = ({ name }) => {
  const { min, max } = boxOf({ name, matrix: new THREE.Matrix4() })
  return Math.min(max.x - min.x, max.z - min.z) / 2
}
const eyeAt = ({ x, y, z }, away) => ({ x: x + away, y: y + 1.6, z })
const detailsWith = (options) => new StandDetails(ctx.stands, new THREE.MeshBasicMaterial(), options)
/** The details look at the player only in some of the pictures. */
const look = (details, eye) => { for (let i = 0; i < 40; i++) details.update(eye) }

test('each glass house and the crib have models, and all of them are in the file', () => {
  assert.equal(ctx.stands.length, GLASS_HOUSES.length + 1)
  for (const { pieces, simple } of ctx.stands) {
    assert.ok(pieces.length && simple.index.length)
    for (const { name } of pieces) assert.ok(models.has(name), name)
  }
})

test('the goods stand on the floor, the counter or a shelf, and stay inside the panes', () => {
  GLASS_HOUSES.forEach(({ u, v, front: [du, dv], length, width }, i) => {
    const { y, pieces } = ctx.stands[i]
    for (const piece of pieces.filter(({ name }) => name !== 'desk' && name !== 'wickerLamp')) {
      const { min, max } = boxOf(piece)
      assert.ok([0.04, 0.95, 1.18, 1.58].some((h) => Math.abs(min.y - y - h) < 0.015), `${piece.name} starts ${min.y - y} m above the ground`)
      const { position } = models.get(piece.name).attributes
      for (let k = 0; k < position.count; k++) {
        const p = new THREE.Vector3().fromBufferAttribute(position, k).applyMatrix4(piece.matrix)
        const [a, b] = locate(p.x, p.z).map((q, n) => q - [u, v][n])
        const scale = Math.hypot(du, dv)
        const [s, d] = [(a * dv - b * du) / scale, (a * du + b * dv) / scale]
        assert.ok(Math.abs(s) < length / 2 && Math.abs(d) < width / 2, `${piece.name} in the house at u ${u}: ${s}, ${d}`)
      }
      assert.ok(max.y - y < 2.1)
    }
  })
})

test('things on the counter do not stand in each other, and the vendor has room for the hands', () => {
  ctx.stands.slice(0, GLASS_HOUSES.length).forEach(({ x, z, y, pieces }, k) => {
    const hands = ctx.vendors[k].position
    const small = pieces.filter(({ matrix: { elements: e } }) => Math.abs(e[13] - y - 0.95) < 0.01)
    for (const [i, a] of small.entries()) for (const b of small.slice(i + 1)) {
      const gap = Math.hypot(a.matrix.elements[12] - b.matrix.elements[12], a.matrix.elements[14] - b.matrix.elements[14])
      assert.ok(gap > (halfOf(a) + halfOf(b)) * 0.95, `${a.name} and ${b.name} at ${x}, ${z}: ${gap} m`)
    }
    // The hands are 0.45 m in front of the vendor.
    const { angle } = ctx.vendors[k]
    const [hx, hz] = [hands[0] + Math.sin(angle) * 0.45, hands[2] + Math.cos(angle) * 0.45]
    for (const { name, matrix: { elements: e } } of small) assert.ok(Math.hypot(e[12] - hx, e[14] - hz) > 0.3, `${name} is where the vendor has the hands`)
  })
})

test('only the stands beside the player have details, and the simple goods are hidden there', async () => {
  let loads = 0
  const details = detailsWith({ load: async () => (loads++, models) })
  const last = ctx.stands.length - 1
  look(details, eyeAt(details.stands[last], 500))
  assert.equal(loads, 0, 'nothing is loaded far away')
  look(details, eyeAt(details.stands[last], 2))
  await details.ready
  look(details, eyeAt(details.stands[last], 2))
  assert.equal(loads, 1)
  assert.ok(details.stands[last].details)
  assert.equal(details.stands[last].simple.visible, false)
  assert.ok(details.stands.filter((stand) => stand.details).length <= 2)
  look(details, eyeAt(details.stands[last], 300))
  assert.equal(details.stands.filter((stand) => stand.details).length, 0)
  assert.ok(details.stands.every(({ simple }) => simple.visible))
  assert.equal(details.group.children.filter(({ visible }) => visible).length, ctx.stands.length)
})

test('a hidden sample has the kinds of numbers of the detailed models, so its shader is ready before the player comes', async () => {
  const details = detailsWith({ load: async () => models })
  const [stand] = details.stands
  const kindsOf = ({ geometry }) => Object.fromEntries(Object.entries(geometry.attributes).map(([name, { array, itemSize, normalized }]) => [name, [array.constructor.name, itemSize, normalized]]))
  const hidden = details.group.children.filter(({ visible }) => !visible)
  assert.equal(hidden.length, 1)
  look(details, eyeAt(stand, 2))
  await details.ready
  look(details, eyeAt(stand, 2))
  assert.deepEqual(kindsOf(hidden[0]), kindsOf(stand.details))
})

test('a slow device joins the models of a stand in several pictures, and shows the simple goods until then', async (t) => {
  const details = detailsWith({ load: async () => models })
  const [stand] = details.stands
  details.update(eyeAt(stand, 2))
  await details.ready
  // Each look at the clock is 10 ms later, so there is time for one model in a picture.
  let now = 0
  t.mock.method(performance, 'now', () => (now += 10))
  for (let i = 0; i < stand.pieces.length; i++) {
    details.update(eyeAt(stand, 2))
    assert.ok(!stand.details)
    assert.equal(stand.simple.visible, true)
  }
  look(details, eyeAt(stand, 2))
  assert.equal(stand.simple.visible, false)
  const corners = stand.pieces.reduce((sum, { name }) => sum + models.get(name).attributes.position.count, 0)
  assert.equal(stand.details.geometry.attributes.position.count, corners)
})

test('without the file the simple goods stay', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const details = detailsWith({ load: async () => { throw new Error('missing') } })
  look(details, eyeAt(details.stands[0], 2))
  await details.ready
  look(details, eyeAt(details.stands[0], 2))
  assert.equal(warn.mock.callCount(), 1)
  assert.ok(details.stands.every(({ simple, details: own }) => simple.visible && !own))
})

test('a stand beside the player has at most 80,000 triangles', () => {
  for (const { pieces } of ctx.stands) assert.ok(pieces.reduce((sum, { name }) => sum + models.get(name).index.count / 3, 0) < 80_000)
})
