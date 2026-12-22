import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { FAR, NEAR, Trees, bareTree } from '../src/city/trees.js'

const grove = Array.from({ length: 30 }, (_, i) => [i % 6, 2, Math.floor(i / 6)])
const create = () => {
  const scene = new THREE.Scene()
  return { scene, trees: new Trees(scene, new THREE.MeshBasicMaterial()) }
}
const drawn = (scene) => {
  const count = { near: 0, far: 0 }
  scene.traverse((o) => {
    if (o.isInstancedMesh && o.visible) count[o.geometry.index.count / 3 === 4224 ? 'near' : 'far'] += o.count
  })
  return count
}

test('a far tree has 984 of the 4224 triangles', () => {
  for (const seed of [3, 8, 21]) {
    const { near, far } = bareTree(seed)
    assert.equal(near.index.count / 3, 4224)
    assert.equal(far.index.count / 3, 984)
  }
})

test('both levels are the same tree, so nothing moves at the switch', () => {
  const { near, far } = bareTree(3)
  const corners = (g) => new Set(Array.from(g.index.array, (i) => ['position', 'toFar'].flatMap((n) => [...g.attributes[n].array.slice(i * g.attributes[n].itemSize, (i + 1) * g.attributes[n].itemSize)]).join()))
  assert.ok(corners(far).isSubsetOf(corners(near)))
})

test('the level of a tree depends on its distance to the camera', () => {
  const { scene, trees } = create()
  trees.add('a', [[0, 0, 0]])
  const at = (x, y = 0) => {
    trees.update(new THREE.Vector3(x, y, 0))
    return drawn(scene)
  }
  assert.deepEqual(at(NEAR - 1), { near: 1, far: 0 })
  assert.deepEqual(at(NEAR + 1), { near: 0, far: 1 })
  assert.deepEqual(at(FAR - 1), { near: 0, far: 1 })
  assert.deepEqual(at(FAR + 1), { near: 0, far: 0 })
  assert.deepEqual(at(0, NEAR + 1), { near: 0, far: 1 })
  assert.deepEqual(at(0), { near: 1, far: 0 })
})

test('each tree stands at its own x, y and z', () => {
  const { scene, trees } = create()
  trees.add('a', grove)
  trees.update(new THREE.Vector3())
  const found = []
  scene.traverse((o) => {
    for (let i = 0; i < (o.count ?? 0); i++) found.push(new THREE.Vector3().setFromMatrixPosition(o.getMatrixAt(i, new THREE.Matrix4())).toArray())
  })
  const sorted = (list) => list.map(String).sort()
  assert.deepEqual(sorted(found), sorted(grove))
})

test('removing a key removes its trees and no others', () => {
  const { scene, trees } = create()
  const here = new THREE.Vector3()
  trees.add('a', grove)
  trees.add('b', grove.slice(0, 7))
  trees.update(here)
  assert.deepEqual(drawn(scene), { near: 37, far: 0 })
  trees.remove('a')
  trees.update(here)
  assert.deepEqual(drawn(scene), { near: 7, far: 0 })
  trees.remove('b')
  trees.remove('b')
  trees.update(here)
  assert.deepEqual(drawn(scene), { near: 0, far: 0 })
  assert.equal(scene.children.length, 0)
})

test('a tree looks the same after its tile is loaded again', () => {
  const { scene, trees } = create()
  const matrices = () => scene.children.map((o) => [...o.instanceMatrix.array])
  trees.add('a', grove)
  const before = matrices()
  trees.remove('a')
  trees.add('b', [[50, 0, 50]])
  trees.remove('b')
  trees.add('a', grove)
  assert.deepEqual(matrices(), before)
})
