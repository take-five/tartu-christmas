import * as THREE from 'three'
import { Toybox } from './Toybox.js'

const IDENTITY = new THREE.Matrix4()

/** A toy with parts that move. All parts are one mesh, and each part belongs to a bone. */
export class Puppet {
  box = new Toybox()
  bones = []
  #inverses = []

  /** `at` is the place in the parent. `rest` is the height of the bone in the space in which its pieces are drawn. */
  bone(parent = null, at = [0, 0, 0], rest = 0) {
    const bone = new THREE.Bone()
    bone.position.set(...at)
    parent?.add(bone)
    this.bones.push(bone)
    this.#inverses.push(new THREE.Matrix4().makeTranslation(0, -rest, 0))
    return bone
  }

  /** The next pieces belong to one bone. */
  on(bone) {
    const k = this.bones.indexOf(bone)
    this.box.hold = () => [k, k, 0]
    return this.box
  }

  /** The next pieces bend along a chain of bones. `along(point)` is the place in the chain, where 1.5 is halfway between bones 1 and 2. */
  along(chain, along) {
    const numbers = chain.map((bone) => this.bones.indexOf(bone))
    this.box.hold = (point) => {
      const s = Math.max(0, Math.min(chain.length - 1.0001, along(point)))
      const k = Math.floor(s)
      return [numbers[k], numbers[k + 1], s - k]
    }
    return this.box
  }

  build(material) {
    const mesh = new THREE.SkinnedMesh(this.box.build(), material)
    this.skeleton = new THREE.Skeleton(this.bones, this.#inverses)
    mesh.bind(this.skeleton, IDENTITY)
    // The bones already have their places in the world.
    mesh.bindMode = THREE.DetachedBindMode
    mesh.frustumCulled = false
    this.mesh = mesh
    this.box = null
    return this
  }

  /** Bones without a parent, to put into the scene. */
  get roots() {
    return this.bones.filter((bone) => !bone.parent?.isBone)
  }
}
