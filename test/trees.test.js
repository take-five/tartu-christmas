import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { roadWidth } from '../src/city/roads.js'
import { FAR, NEAR } from '../src/city/treeLevels.js'
import { Trees, bareTree } from '../src/city/trees.js'
import { distanceToSegment, inside } from '../src/geo/polygon.js'
import { loadCity } from './centre.js'

const tree = (x, y, z) => ({ x, y, z, height: 15, crown: 7, conifer: false })
const grove = Array.from({ length: 30 }, (_, i) => tree(i % 6, 2, Math.floor(i / 6)))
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

test('a flat tree has every branch of the far tree with a third of the triangles', () => {
  const { far, flat } = bareTree(3)
  const vertices = (g) => new Set(g.index.array)
  assert.equal(flat.index.count / 3, 324)
  assert.ok(vertices(flat).isSubsetOf(vertices(far)))
  // Each branch is a tube of at most 7 sides, and its flat version has 4 of the corners.
  assert.ok(vertices(flat).size >= (far.index.count / 3 / 14) * 4)
})

test('flat trees are drawn only beyond the distance that asks for them', () => {
  const scene = new THREE.Scene()
  const trees = new Trees(scene, new THREE.MeshBasicMaterial(), undefined, { flat: 60 })
  trees.add('a', [tree(0, 0, 0)])
  const triangles = (x) => {
    trees.update(new THREE.Vector3(x, 0, 0))
    return scene.children.filter((o) => o.isInstancedMesh && o.visible).map((o) => o.geometry.index.count / 3)
  }
  assert.deepEqual([NEAR - 1, 59, 61, FAR - 1, FAR + 1].map(triangles), [[4224], [984], [324], [324], []])
})

test('the level of a tree depends on its distance to the camera', () => {
  const { scene, trees } = create()
  trees.add('a', [tree(0, 0, 0)])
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
  assert.deepEqual(sorted(found), sorted(grove.map(({ x, y, z }) => [x, y, z])))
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
})

test('a group behind the camera is not drawn', () => {
  const { scene, trees } = create()
  trees.add('ahead', [tree(0, 0, -60)])
  trees.add('behind', [tree(0, 0, 60), tree(4, 0, 60)])
  const camera = new THREE.PerspectiveCamera()
  trees.update(camera.position, camera)
  assert.deepEqual(drawn(scene), { near: 0, far: 1 })
  camera.rotation.y = Math.PI
  trees.update(camera.position, camera)
  assert.deepEqual(drawn(scene), { near: 0, far: 2 })
})

test('a tree looks the same after its tile is loaded again', () => {
  const { scene, trees } = create()
  const matrices = () => {
    trees.update(new THREE.Vector3())
    return scene.children.map((o) => [...o.instanceMatrix.array.slice(0, o.count * 16)])
  }
  trees.add('a', grove)
  const before = matrices()
  trees.remove('a')
  trees.add('b', [tree(50, 0, 50)])
  trees.remove('b')
  trees.add('a', grove)
  assert.deepEqual(matrices(), before)
})

test('no trunk is on a street or a path, in a fence, in a building or in the river', () => {
  const city = loadCity()
  assert.ok(city.trees.length > 5400, `${city.trees.length} trees are left`)
  for (const [x, z] of city.trees) {
    const near = (line, reach) => line.some((p, i) => i && distanceToSegment(x, z, line[i - 1], p) < reach)
    assert.ok(!city.roadLookup.at(x, z, 8).some((r) => !r.area && !r.bridge && !r.tunnel && near(r.line, roadWidth(r) / 2 + 0.4)), `street at ${x}, ${z}`)
    assert.ok(!city.barriers.some((b) => near(b.line, 0.5)), `fence at ${x}, ${z}`)
    assert.ok(!city.buildingLookup.at(x, z).some((b) => inside(b.ring, x, z)), `building at ${x}, ${z}`)
    assert.ok(city.terrain.bed(x, z) > city.terrain.level, `river at ${x}, ${z}`)
  }
})
