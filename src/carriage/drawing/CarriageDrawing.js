import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Rig } from '../model/Rig.js'
import { LANTERNS, buildCoach } from '../model/coach.js'
import { GroundShade } from './GroundShade.js'
import { carriageMaterial } from './material.js'

/** The simpler model is used from this distance, and nothing is drawn beyond the second one, in metres. The ground shade ends earlier. */
const [SIMPLE, GONE, SHADE] = [32, 330, 90]

/** Draws the horse and the carriage in one mesh, and the shade below them in another one. */
export class CarriageDrawing {
  sphere = new THREE.Sphere(new THREE.Vector3(), 4.8)
  frustum = new THREE.Frustum()
  #view = new THREE.Matrix4()

  /** `model` comes from readAnimal(). */
  constructor(model, { field, terrain, map }) {
    this.rig = new Rig(model.bones)
    this.levels = Object.fromEntries(['near', 'far'].map((name) => [name, mergeGeometries([model.levels[name], buildCoach(name).geometry(this.rig.first)])]))
    Object.assign(this, carriageMaterial(field, map))
    this.mesh = new THREE.SkinnedMesh(this.levels.near, this.material)
    this.mesh.bind(this.rig.skeleton, new THREE.Matrix4())
    this.shade = new GroundShade(terrain)
    this.group = new THREE.Group().add(this.mesh, this.shade.mesh)
    this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.hide()
  }

  hide() {
    this.mesh.visible = this.shade.mesh.visible = false
  }

  /** Whether the camera sees a sphere around the carriage. */
  sees({ x, z }, y, camera) {
    this.sphere.center.set(x, y + 1, z)
    this.frustum.setFromProjectionMatrix(this.#view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    return this.frustum.intersectsSphere(this.sphere)
  }

  /** Shows a carriage from Carriage.js. The horse moves in Rig.horse, before this call. */
  draw(carriage, camera, isLapCovered) {
    const { at, poses } = carriage
    const away = Math.hypot(at.axle.x - camera.position.x, at.axle.z - camera.position.z)
    if (away > GONE || !this.sees(at.axle, poses.body.y, camera)) return this.hide()
    this.rig.place(at, poses, carriage.driven, isLapCovered)
    const body = this.rig.coach.get('body').matrixWorld
    LANTERNS.forEach((p, i) => this.lanterns[i].set(...p).applyMatrix4(body))
    this.mesh.geometry = this.levels[away < SIMPLE ? 'near' : 'far']
    this.mesh.visible = true
    this.shade.mesh.visible = away < SHADE
    if (this.shade.mesh.visible) this.shade.update(at, this.lanterns)
  }
}
