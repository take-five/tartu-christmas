import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { spruce } from '../src/city/spruce/shape.js'
import { crownBase, crownRadius, outline, spruceCollider } from '../src/city/spruce/size.js'
import { FAR, NEAR } from '../src/city/treeLevels.js'
import { Trees } from '../src/city/trees.js'
import { coverageMips } from '../src/render/coverageMips.js'
import { loadCity } from './centre.js'

const EYE = 1.68
const KINDS = [['old', 2], ['old', 9], ['old', 14], ['young', 4], ['young', 6]]
const at = (attribute, i) => new THREE.Vector3().fromBufferAttribute(attribute, i)
const inFarShape = ({ attributes: { position, toFar } }, i) => at(position, i).add(at(toFar, i))
const tree = (x, z, height = 22, crown = 8) => ({ x, y: 3, z, height, crown, conifer: true, base: 2.5 })
const create = () => {
  const scene = new THREE.Scene()
  const trees = new Trees(scene, new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial())
  return { scene, trees, mesh: trees.spruces.mesh }
}
/** Triangles of each visible spruce. */
const drawn = (trees) => {
  const { mesh, groups } = trees.spruces
  return [...groups.values()].flat().filter(({ id }) => mesh.getVisibleAt(id)).map(({ id }) => mesh.getGeometryRangeAt(mesh.getGeometryIdAt(id)).indexCount / 3)
}

test('a spruce has less than 10000 triangles near, less than 3300 far and less than 1400 in the distance', () => {
  for (const [kind, seed] of KINDS) {
    const { near, far, distant } = spruce(kind, seed)
    assert.ok(distant.index.count / 3 < 1400, `${kind} ${distant.index.count / 3}`)
    assert.ok(near.index.count / 3 < 10000, `${kind} ${near.index.count / 3}`)
    assert.ok(far.index.count / 3 < 3300, `${kind} ${far.index.count / 3}`)
  }
})

test('the corners of a far spruce are corners of the near spruce after its change', () => {
  for (const [kind, seed] of KINDS) {
    const { near, far } = spruce(kind, seed)
    const key = (g, i) => inFarShape(g, i).toArray().map((v) => v.toFixed(3)).join()
    const corners = (g) => new Set(Array.from(g.index.array, (i) => key(g, i)))
    assert.ok(corners(far).isSubsetOf(corners(near)))
  }
})

test('the lowest bough ends at height 0 and the top is at the full height, in both shapes', () => {
  for (const [kind, seed] of KINDS) {
    const { near, height, radius } = spruce(kind, seed)
    const { position } = near.attributes
    for (const place of [(i) => at(position, i), (i) => inFarShape(near, i)]) {
      const points = Array.from({ length: position.count }, (_, i) => place(i))
      const boughs = points.filter((p) => Math.hypot(p.x, p.z) > radius * 0.35)
      assert.ok(Math.min(...boughs.map((p) => p.y)) > -0.01)
      assert.ok(Math.abs(Math.max(...points.map((p) => p.y)) - height) < height * 0.03)
    }
  }
})

test('a crown has the measured width, within the limits of a real spruce', () => {
  assert.equal(crownRadius({ height: 22, crown: 7 }), 3.5)
  assert.equal(crownRadius({ height: 22, crown: 12 }), 4.4)
  assert.equal(crownRadius({ height: 22, crown: 2 }), 2.42)
})

const city = loadCity()
const spruces = city.trees.filter((t) => t[4]).map(([x, z, height, crown]) => {
  const found = { x, z, height, crown }
  return { ...found, base: crownBase(found, city) }
})

test('the eyes of the player stay out of the boughs of every low spruce of the centre', () => {
  const low = spruces.filter((t) => t.base < EYE)
  assert.ok(low.length > 100)
  for (const t of low) assert.ok(spruceCollider(t) + 0.35 > crownRadius(t) * outline((EYE - t.base) / (t.height - t.base)))
})

test('the boughs of every tall spruce of the centre are above the eyes of the player, also on a slope', () => {
  const tall = spruces.filter((t) => t.base > EYE)
  const { ground } = city.terrain
  const shape = spruce('old', 2)
  const { position } = shape.near.attributes
  const boughs = Array.from({ length: position.count }, (_, i) => at(position, i)).filter((p) => p.y >= 0 && p.y < 5 && Math.hypot(p.x, p.z) > 0.5)
  assert.ok(tall.length > 600)
  for (const t of tall) {
    assert.ok(spruceCollider(t) <= 0.4)
    const [wide, high] = [crownRadius(t) / shape.radius, (t.height - t.base) / shape.height]
    const gap = Math.min(...boughs.map((p) => ground(t.x, t.z) + t.base + p.y * high - ground(t.x + p.x * wide, t.z + p.z * wide)))
    assert.ok(gap > EYE + 0.2, `${gap} m at ${t.x}, ${t.z}, height ${t.height}`)
  }
})

test('the trunk of every spruce of the centre reaches the ground', () => {
  const { trees, mesh } = create()
  trees.add('a', spruces.map((t) => ({ ...t, y: 0, conifer: true })))
  for (const { id, shape } of trees.spruces.groups.get('a')) {
    const foot = new THREE.Vector3(0, -shape.below, 0).applyMatrix4(mesh.getMatrixAt(id, new THREE.Matrix4()))
    assert.ok(foot.y < -0.3, `${foot.y}`)
  }
})

test('the level of a spruce depends on its distance to the camera', () => {
  const { trees } = create()
  trees.add('a', [tree(0, 0)])
  const seen = (x) => {
    trees.update(new THREE.Vector3(x, 5.5, 0))
    return drawn(trees)
  }
  const [near] = seen(NEAR - 1)
  const [far] = seen(NEAR + 1)
  assert.ok(near > far)
  const [distant] = seen(FAR - 1)
  assert.ok(far > distant)
  assert.deepEqual(seen(NEAR + 60), [far])
  assert.deepEqual(seen(FAR + 1), [])
  assert.deepEqual(seen(0), [near])
})

test('spruces are removed with their tile, and many tiles fit', () => {
  const { scene, trees, mesh } = create()
  for (let k = 0; k < 9; k++) trees.add(`t${k}`, Array.from({ length: 50 }, (_, i) => tree(i, k)))
  trees.update(new THREE.Vector3())
  assert.equal(drawn(trees).length, 450)
  assert.ok(scene.children.includes(mesh))
  for (let k = 0; k < 8; k++) trees.remove(`t${k}`)
  trees.update(new THREE.Vector3())
  assert.equal(drawn(trees).length, 50)
  assert.equal(mesh.instanceCount, 50)
  trees.remove('t8')
  trees.remove('t8')
  assert.equal(mesh.instanceCount, 0)
  assert.ok(!scene.children.includes(mesh))
})

test('a spruce looks the same after its tile is loaded again', () => {
  const { trees, mesh } = create()
  const looks = () => trees.spruces.groups.get('a').map(({ id, shape }) => [shape, mesh.getMatrixAt(id, new THREE.Matrix4()).toArray()])
  const spots = [tree(1, 2), tree(5, 2, 7, 3), tree(9, 4, 31)]
  trees.add('a', spots)
  const before = looks()
  trees.remove('a')
  trees.add('b', [tree(50, 50)])
  trees.add('a', spots)
  assert.deepEqual(looks(), before)
})

test('thin needles stay visible in small mip levels, and rows do not mix', () => {
  const [width, height] = [64, 64]
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < 32; y++) for (let x = 0; x < width; x += 4) data.set([40, 80, 60, 255], (y * width + x) * 4)
  const levels = coverageMips({ data, width, height }, 2)
  assert.deepEqual(levels.map((l) => [l.width, l.height]), [[64, 64], [32, 32], [16, 16], [8, 8], [4, 4]])
  for (const level of levels) {
    const alpha = Array.from({ length: level.width * level.height }, (_, i) => level.data[i * 4 + 3])
    const half = alpha.length / 2
    assert.ok(alpha.slice(0, half).filter((a) => a > 127).length / half >= 0.25)
    assert.ok(alpha.slice(half).every((a) => a === 0))
    for (const [c, value] of [40, 80, 60].entries()) assert.ok(Math.abs(level.data[c] - value) <= 1)
  }
})
