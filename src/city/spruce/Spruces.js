import * as THREE from 'three'
import { rng } from '../../random.js'
import { FAR, levelAt } from '../treeLevels.js'
import { spruce } from './shape.js'
import { crownRadius } from './size.js'

const YOUNG_BELOW = 11
/** Beyond this distance a spruce has less than half of its far triangles. */
const DISTANT = 120
const START_CAPACITY = 256

/** All spruces of all loaded tiles in one draw call. Three.js skips each tree that is out of view. */
export class Spruces {
  shapes = { old: [2, 9, 14].map((seed) => spruce('old', seed)), young: [4, 6].map((seed) => spruce('young', seed)) }
  groups = new Map()
  count = 0

  /** Trees beyond `far` metres are not drawn. */
  constructor(scene, material, far = FAR) {
    Object.assign(this, { scene, far })
    const levels = Object.values(this.shapes).flat().flatMap((s) => [s.near, s.far, s.distant])
    const total = (of) => levels.reduce((sum, g) => sum + of(g), 0)
    this.mesh = new THREE.BatchedMesh(START_CAPACITY, total((g) => g.attributes.position.count), total((g) => g.index.count), material)
    this.mesh.receiveShadow = true
    // Each tree has its own test, and the trees of all tiles together are almost always in view.
    this.mesh.frustumCulled = false
    for (const shape of Object.values(this.shapes).flat()) shape.levels = [shape.near, shape.far, shape.distant].map((g) => this.mesh.addGeometry(g))
  }

  add(key, spots) {
    this.remove(key)
    if (!spots.length) return
    this.count += spots.length
    if (this.count > this.mesh.maxInstanceCount) this.mesh.setInstanceCount(Math.max(this.count, this.mesh.maxInstanceCount * 2))
    this.groups.set(key, spots.map((spot) => this.plant(spot)))
    this.scene.add(this.mesh)
  }

  /** The seed is the position, so a tree does not depend on the order in which tiles load. */
  plant(spot) {
    const { x, y, z, height, base } = spot
    const random = rng(Math.imul(Math.round(x * 100), 73856093) ^ Math.imul(Math.round(z * 100), 19349663))
    const shape = random.pick(this.shapes[height < YOUNG_BELOW ? 'young' : 'old'])
    const position = new THREE.Vector3(x, y + base, z)
    const wide = crownRadius(spot) / shape.radius
    const id = this.mesh.addInstance(shape.levels[0])
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * Math.PI * 2)
    this.mesh.setMatrixAt(id, new THREE.Matrix4().compose(position, turn, new THREE.Vector3(wide, (height - base) / shape.height, wide)))
    this.mesh.setVisibleAt(id, false)
    return { id, shape, position, level: -1 }
  }

  remove(key) {
    const trees = this.groups.get(key)
    if (!trees) return
    this.groups.delete(key)
    for (const { id } of trees) this.mesh.deleteInstance(id)
    this.count -= trees.length
    if (!this.count) this.mesh.removeFromParent()
  }

  update(cameraPosition) {
    for (const trees of this.groups.values()) {
      for (const tree of trees) {
        const distance = tree.position.distanceTo(cameraPosition)
        const level = distance > DISTANT && distance < this.far ? 2 : levelAt(distance, Infinity, this.far)
        if (level === tree.level) continue
        tree.level = level
        this.mesh.setVisibleAt(tree.id, level >= 0)
        if (level >= 0) this.mesh.setGeometryIdAt(tree.id, tree.shape.levels[level])
      }
    }
  }
}
