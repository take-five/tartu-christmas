import * as THREE from 'three'
import { Rig } from '../model/Rig.js'
import { LANTERNS } from '../model/coach.js'
import { GroundShade } from './GroundShade.js'

/** Nothing is drawn beyond this distance, in metres. The ground shade ends earlier. */
const [GONE, SHADE] = [330, 90]

/** Draws the horse and the carriage, and the shade below them. */
export class CarriageDrawing {
  sphere = new THREE.Sphere(new THREE.Vector3(), 4.8)
  frustum = new THREE.Frustum()
  #view = new THREE.Matrix4()

  /** `bones` and `dress` are the look of the carriage, see realCarriage.js. */
  constructor({ bones, dress }, terrain) {
    this.rig = new Rig(bones)
    Object.assign(this, dress(this.rig))
    this.shade = new GroundShade(terrain)
    this.group = new THREE.Group().add(this.mesh, this.shade.mesh)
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
    this.show({ away, driven: carriage.driven })
    this.mesh.visible = true
    this.shade.mesh.visible = away < SHADE
    if (this.shade.mesh.visible) this.shade.update(at, this.lanterns)
  }
}
