import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { BoxCulling } from '../../src/globe/BoxCulling.js'
import { piecesOf, sortBlocks } from '../../src/globe/blocks.js'

/** Small triangles all over a square of 128 m, and as many again at the end that belong to a statue. */
function tile() {
  const position = []
  for (let i = 0; i < 24000; i++) {
    const [x, z] = [((i * 37) % 128) - 64, (((i * 61) % 1280) / 10) - 64]
    position.push(x, 0, z, x + 0.3, 1, z, x, 0, z + 0.3)
  }
  const arrays = { position: new Float32Array(position), index: Uint32Array.from({ length: 72000 }, (_, i) => i) }
  return { arrays, end: 60000 }
}
const trianglesOf = (index) => Array.from({ length: index.length / 3 }, (_, i) => index.slice(i * 3, i * 3 + 3).join()).sort()

test('the blocks hold all triangles of a mesh, and what is behind the end keeps its place', () => {
  const { arrays, end } = tile()
  const before = arrays.index.slice()
  const blocks = sortBlocks(arrays, end)
  assert.ok(blocks.length >= 16)
  assert.equal(blocks.reduce((next, { start, count }) => (assert.equal(start, next), start + count), 0), end)
  assert.deepEqual(trianglesOf(arrays.index), trianglesOf(before))
  assert.deepEqual(arrays.index.slice(end), before.slice(end))
})

test('few pieces hold all blocks in view, without the statue that is drawn in detail', () => {
  const { arrays, end } = tile()
  const blocks = sortBlocks(arrays, end)
  const isSeen = ([low]) => low[0] > 0 || low[2] > 30
  const pieces = piecesOf(blocks, isSeen, 72000, [[66000, 3000]])
  const holds = (i) => pieces.some(([a, b]) => i >= a && i < b)
  for (const { start, count, box } of blocks) if (isSeen(box)) assert.ok(holds(start) && holds(start + count - 1))
  assert.deepEqual([holds(65999), holds(66000), holds(68999), holds(69000)], [true, false, false, true])
  assert.ok(pieces.length <= 4)
  assert.deepEqual(piecesOf(blocks, () => false, end), [])
})

test('the picture gets the blocks before the player, and the shadow map gets all', () => {
  const { arrays, end } = tile()
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3))
  const material = new THREE.MeshBasicMaterial()
  const mesh = new THREE.Mesh(geometry, material)
  mesh.userData.blocks = sortBlocks(arrays, end)
  geometry.setIndex(new THREE.BufferAttribute(arrays.index.slice(0, end), 1))
  const count = () => (Array.isArray(mesh.material) ? geometry.groups.reduce((sum, group) => sum + group.count, 0) : end)
  const drawn = {}
  const renderer = { shadowMap: { render: () => (drawn.shadows = count()) } }
  const [scene, camera] = [new THREE.Scene(), new THREE.PerspectiveCamera(60, 1.7, 0.1, 900)]
  new BoxCulling(scene, () => [mesh])
  // three.js calls these in this order.
  scene.onBeforeRender(renderer, scene, camera)
  drawn.picture = count()
  renderer.shadowMap.render([], scene, camera)
  assert.equal(count(), drawn.picture)
  scene.onAfterRender()
  assert.equal(drawn.shadows, end)
  assert.ok(drawn.picture > end * 0.2 && drawn.picture < end * 0.7, `${drawn.picture} of ${end}`)
  assert.deepEqual([mesh.material, mesh.visible, geometry.groups], [material, true, []])
})
