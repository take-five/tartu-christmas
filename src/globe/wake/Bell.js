import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../geo/MeshBuilder.js'
import { swingAt } from './swing.js'

const GOLD = rgb('#e0a63c')
const IRON = rgb('#3a3236')
/** The form of the bell from its crown to its lip: [radius, height below the beam]. The clapper hangs a little lower. */
const FORM = [[0.02, -0.12], [0.24, -0.14], [0.33, -0.26], [0.37, -0.55], [0.44, -0.84], [0.58, -1.08], [0.66, -1.16], [0.6, -1.17], [0.42, -0.85]]
/** It is larger than a real one, so that visitors see it from the square. */
const LARGE = 1.4
/** The middle of the bell is this far below its beam, in metres. */
const DROP = 0.65 * LARGE

/** The bell in the open belfry of the town hall. It swings to the front, so the square sees it. */
export class Bell {
  constructor({ bell: [x, y, z], front: { n } }, metal) {
    const builder = new MeshBuilder()
    builder.add(new THREE.LatheGeometry(FORM.map(([r, h]) => new THREE.Vector2(r, h)), 20), new THREE.Matrix4(), GOLD)
    builder.add(new THREE.TorusGeometry(0.5, 0.025, 5, 20).rotateX(Math.PI / 2).translate(0, -0.92, 0), new THREE.Matrix4(), GOLD)
    builder.add(new THREE.BoxGeometry(1.7, 0.16, 0.16), new THREE.Matrix4(), IRON)
    builder.add(new THREE.SphereGeometry(0.12, 8, 6).translate(0, -1.2, 0), new THREE.Matrix4(), IRON)
    this.mesh = builder.mesh(metal, { cast: false })
    this.mesh.scale.setScalar(LARGE)
    this.mesh.position.set(x, y + DROP, z)
    this.mesh.rotation.set(0, Math.atan2(n[0], n[1]), 0, 'YXZ')
  }

  /** `t` is the seconds since the pull. */
  update(t) {
    this.mesh.rotation.x = swingAt(t)
  }
}
