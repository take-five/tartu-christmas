import * as THREE from 'three'
import { TINTED } from './characters.js'
import { pickLevels } from './levels.js'
import { contactMaterial } from './material.js'
import { rows } from './playback.js'

const CONTACT_RANGE = 90

/**
 * Draws people: { character, x, y, z, heading, scale, tint, motion }.
 * Behaviour modules own those objects. This class only reads them and sets `level`.
 */
export class PeopleRenderer {
  frustum = new THREE.Frustum()
  body = new THREE.Sphere(new THREE.Vector3(), 1.3)

  /** The first draw of a character sends its meshes to the GPU, so only one more character is drawn in each frame. */
  ready = new Set()

  constructor(characters, scene, { capacity = 300 } = {}) {
    this.batches = new Map(characters.map((c) => [c, c.levels.map((parts) => new Batch(parts, scene, capacity))]))
    this.waiting = [...characters]
    this.contacts = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2), contactMaterial(), capacity)
    this.contacts.frustumCulled = false
    this.contacts.renderOrder = 1
    scene.add(this.contacts)
  }

  /** Whether a person at this place is inside the view. Set by the last update. */
  sees(x, y, z) {
    this.body.center.set(x, y + 0.9, z)
    return this.frustum.intersectsSphere(this.body)
  }

  update(people, camera) {
    if (this.waiting.length) this.ready.add(this.waiting.shift())
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const drawn = pickLevels(people, camera.position, (p) => this.ready.has(p.character) && this.sees(p.x, p.y, p.z))
    const placed = new THREE.Object3D()
    const flat = new THREE.Matrix4()
    let contacts = 0
    for (const p of drawn) {
      placed.position.set(p.x, p.y, p.z)
      placed.rotation.y = p.heading
      placed.scale.setScalar(p.scale)
      placed.updateMatrix()
      this.batches.get(p.character)[p.level].add(p, placed.matrix)
      if (p.reach < CONTACT_RANGE) this.contacts.setMatrixAt(contacts++, flat.makeScale(p.scale, 1, p.scale).setPosition(p.x, p.y + 0.022, p.z))
    }
    this.contacts.count = contacts
    upload(this.contacts.instanceMatrix, contacts)
    for (const levels of this.batches.values()) for (const batch of levels) batch.flush()
  }
}

/** One character at one level. All its parts share the matrices and the poses. */
class Batch {
  count = 0

  constructor(parts, scene, capacity) {
    this.matrices = instanced(capacity, 16)
    this.poses = instanced(capacity, 3)
    this.meshes = parts.map(({ name, geometry, material }) => {
      geometry.setAttribute('pose', this.poses)
      const mesh = new THREE.InstancedMesh(geometry, material, 0)
      mesh.name = name
      mesh.instanceMatrix = this.matrices
      if (TINTED.includes(name)) mesh.instanceColor = instanced(capacity, 3)
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      scene.add(mesh)
      return mesh
    })
  }

  add(person, matrix) {
    const i = this.count++
    matrix.toArray(this.matrices.array, i * 16)
    this.poses.array.set(rows(person.motion, person.character.clips), i * 3)
    for (const { name, instanceColor } of this.meshes) if (instanceColor) instanceColor.array.set(person.tint[name], i * 3)
  }

  flush() {
    upload(this.matrices, this.count)
    upload(this.poses, this.count)
    for (const mesh of this.meshes) {
      mesh.count = this.count
      mesh.visible = this.count > 0
      if (mesh.instanceColor) upload(mesh.instanceColor, this.count)
    }
    this.count = 0
  }
}

const instanced = (capacity, size) => new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(THREE.DynamicDrawUsage)

function upload(attribute, count) {
  if (!count) return
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0, count * attribute.itemSize)
  attribute.needsUpdate = true
}
