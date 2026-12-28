import * as THREE from 'three'
import { placeOf } from './gear/bone.js'
import { packFace } from './expression.js'
import { packGaze } from './gaze.js'
import { MIDDLE, NEAREST, pickLevels } from './levels.js'
import { isSeated, packLook } from './look.js'
import { contactMaterial } from './material.js'
import { rows } from './playback.js'

const CONTACT_RANGE = 90
/** The layer of things indoors, see rooms/Rooms.js. */
const INDOORS = 1

/**
 * Draws people: { character, x, y, z, heading, scale, width, look, act, motion }, and `gaze` from attention.js or null.
 * `lift`, `pitch` and `roll` are optional, see gear/bone.js, and `slope` { y, pitch, roll } is the steep ground below. `inside` people have a shadow on the floor only with a `slope`, and `light` is the light around them: 'bright' or 'calm' in a bus, and 'room'.
 * Behaviour modules own those objects. This class only reads them and sets `level`.
 */
export class PeopleRenderer {
  frustum = new THREE.Frustum()
  body = new THREE.Sphere(new THREE.Vector3(), 1.3)
  batches = new Map()
  /** The first draw of a character sends its meshes to the GPU, so only one more character is drawn in each frame. */
  ready = new Set()
  waiting = []

  constructor(scene, { capacity = 300, detailed = NEAREST, middle = MIDDLE } = {}) {
    Object.assign(this, { scene, capacity, detailed, middle })
    this.contacts = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.25, 1.25).rotateX(-Math.PI / 2), contactMaterial(), capacity)
    this.contacts.frustumCulled = false
    this.contacts.renderOrder = 1
    this.contacts.layers.enable(INDOORS)
    scene.add(this.contacts)
  }

  /** People with this character stay invisible until this call. Characters with the same `levels` are drawn together. Returns the new meshes. */
  add(character) {
    if (this.batches.has(character.levels)) return []
    const batches = character.levels.map((geometry, level) => new Batch(geometry, character.material, level ? this.capacity : this.detailed))
    this.scene.add(...batches.map((b) => b.mesh))
    this.batches.set(character.levels, batches)
    this.waiting.push(character.levels)
    return batches.map((b) => b.mesh)
  }

  /** Frees the memory of a character that nobody has any more. */
  remove({ levels }) {
    for (const { mesh } of this.batches.get(levels)) {
      this.scene.remove(mesh)
      mesh.geometry.dispose()
      mesh.dispose()
    }
    this.batches.delete(levels)
    this.ready.delete(levels)
    this.waiting = this.waiting.filter((other) => other !== levels)
  }

  /** Whether a person at this place is inside the view. Set by the last update. */
  sees(x, y, z) {
    this.body.center.set(x, y + 0.9, z)
    return this.frustum.intersectsSphere(this.body)
  }

  /** `spots` { x, y, z, scale } get a shadow on the ground without a person, for example below a dog. */
  update(people, camera, spots = []) {
    if (this.waiting.length) this.ready.add(this.waiting.shift())
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const drawn = pickLevels(people, camera.position, (p) => this.ready.has(p.character.levels) && this.sees(p.x, p.y, p.z), this.detailed, this.middle)
    const placed = new THREE.Matrix4()
    const flat = new THREE.Matrix4()
    let contacts = 0
    for (const p of drawn) {
      this.batches.get(p.character.levels)[p.level].add(p, placeOf(p, placed))
      if (p.reach < CONTACT_RANGE && (!p.inside || p.slope)) this.contacts.setMatrixAt(contacts++, flatOn(p, flat))
    }
    for (const spot of spots) if (camera.position.distanceTo(spot) < CONTACT_RANGE && this.sees(spot.x, spot.y, spot.z)) this.contacts.setMatrixAt(contacts++, flatOn(spot, flat))
    this.contacts.count = contacts
    // The warm-up at the start hides the mesh.
    this.contacts.visible = contacts > 0
    upload(this.contacts.instanceMatrix, contacts)
    for (const levels of this.batches.values()) for (const batch of levels) batch.flush()
  }
}

/** One character at one level, in one draw call. */
class Batch {
  count = 0

  constructor(geometry, material, capacity) {
    this.poses = instanced(capacity, 3)
    this.dressA = instanced(capacity, 4)
    this.dressB = instanced(capacity, 4)
    this.lives = instanced(capacity, 4)
    this.faces = instanced(capacity, 4)
    geometry.setAttribute('pose', this.poses).setAttribute('dressA', this.dressA).setAttribute('dressB', this.dressB).setAttribute('live', this.lives).setAttribute('face', this.faces)
    this.mesh = new THREE.InstancedMesh(geometry, material, 0)
    this.matrices = this.mesh.instanceMatrix = instanced(capacity, 16)
    this.mesh.receiveShadow = true
    this.mesh.layers.enable(INDOORS)
    this.mesh.frustumCulled = this.mesh.visible = false
  }

  add(person, matrix) {
    const i = this.count++
    matrix.toArray(this.matrices.array, i * 16)
    this.poses.array.set(rows(person.motion, person.character.clips), i * 3)
    this.lives.array.set(packGaze(person.gaze), i * 4)
    this.faces.array.set(packFace(person.gaze?.face), i * 4)
    const numbers = packLook(person.look, person.act === 'drink', person.light, isSeated(person.motion))
    this.dressA.array.set(numbers.slice(0, 4), i * 4)
    this.dressB.array.set(numbers.slice(4), i * 4)
  }

  flush() {
    for (const attribute of [this.matrices, this.poses, this.dressA, this.dressB, this.lives, this.faces]) upload(attribute, this.count)
    this.mesh.count = this.count
    this.mesh.visible = this.count > 0
    this.count = 0
  }
}

/** The place of the shadow under a person. `slope` has the angles of a steep ground. */
function flatOn({ x, y, z, scale, heading, slope }, target) {
  if (!slope) return target.makeScale(scale, 1, scale).setPosition(x, y + 0.022, z)
  return placeOf({ x, y: slope.y + 0.03, z, heading, scale, width: 1, pitch: slope.pitch, roll: slope.roll }, target)
}

const instanced = (capacity, size) => new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(THREE.DynamicDrawUsage)

function upload(attribute, count) {
  if (!count) return
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0, count * attribute.itemSize)
  attribute.needsUpdate = true
}
