import * as THREE from 'three'
import { contactMaterial, REACH } from '../../../people/material.js'
import { Sewing } from '../Sewing.js'
import { feltMaterial } from '../material.js'

/** From this distance the simple model is enough, and beyond the second one nothing is drawn, in metres. */
const [NEAR, FAR] = [12, 130]
/** Single fibres on the close model. */
const FUZZ = 1800

/**
 * A figure of felt with bones of its own, in one mesh. All bones are in the space of the mesh, and nobody is the parent of another:
 * the owner sets the matrix of each one with set(). `rest` maps the name of a bone to its place while the pieces are sewn by `sew(sewing)`.
 */
export class FeltPuppet {
  /** `ball` is [height of the middle, radius] around everything that can move, and `spots` is the number of soft shadows on the ground. */
  constructor(field, rest, sew, { ball: [up, radius], spots = 1 }) {
    this.rest = rest
    const names = Object.keys(rest)
    this.bones = Object.fromEntries(names.map((name) => [name, Object.assign(new THREE.Bone(), { matrixAutoUpdate: false })]))
    // The pieces are in shares of REACH, see Sewing.build().
    const inverses = names.map((name) => new THREE.Matrix4().makeTranslation(...rest[name].clone().negate().toArray()).scale(new THREE.Vector3(REACH, REACH, REACH)))
    const skeleton = new THREE.Skeleton(Object.values(this.bones), inverses)
    const material = feltMaterial(field)
    this.group = new THREE.Group()
    this.levels = [0, 1].map((level) => {
      const sewing = new Sewing(names, level)
      sew(sewing)
      sewing.fuzz(FUZZ)
      const mesh = new THREE.SkinnedMesh(sewing.build(), material)
      mesh.bind(skeleton, new THREE.Matrix4())
      // The bones are in the space of the mesh.
      mesh.bindMode = THREE.DetachedBindMode
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, up, 0), radius)
      mesh.receiveShadow = true
      return mesh
    })
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.4, 1.4).rotateX(-Math.PI / 2), contactMaterial(), spots)
    this.shade.frustumCulled = false
    this.shade.renderOrder = 1
    this.group.add(...this.levels, this.shade)
    for (const name of names) this.set(name, new THREE.Matrix4().setPosition(rest[name]))
  }

  /** `matrix` is the place and the turn of the joint itself. */
  set(name, matrix) {
    this.bones[name].matrixWorld.copy(matrix)
  }

  /** The middle of the figure moves, so the page knows when it is out of the picture. */
  follow(x, z) {
    for (const { boundingSphere } of this.levels) boundingSphere.center.setX(x).setZ(z)
  }

  /** `distance` is from the player. */
  show(distance) {
    this.group.visible = distance < FAR
    this.levels.forEach((mesh, level) => { mesh.visible = (distance < NEAR) === (level === 0) })
  }
}
