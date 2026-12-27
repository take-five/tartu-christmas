import * as THREE from 'three'
import { switchFrame } from '../festive/stands.js'
import { Toy } from './Toy.js'

const soft = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

/** The lever for the garlands of Rüütli street. It goes down with the press. */
export function garlands({ city, materials }) {
  const { ground } = city.terrain
  const f = switchFrame(ground)
  const toy = new Toy()
  toy.add(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 16), '#3a3036', [0, 0, 0], [Math.PI / 2, 0, 0])
  toy.tube([[0, 0, 0.05], [0, 0.2, 0.12], [0, 0.42, 0.15]], 0.028, '#3a3036', 8).ball([0, 0.45, 0.155], 0.075, '#e0a63c')
  const lever = toy.mesh(materials.metal)
  lever.position.set(...f.at(0, 1.3, 0.16))
  lever.rotation.order = 'YXZ'
  lever.rotation.y = f.angle
  const [x, , z] = f.at(0, 0, 1.6)
  return {
    foot: { x, y: ground(x, z), z },
    // Along Rüütli street, a little to the left, where the lights run to Gildi street.
    look: [-41, ground(-41, -135) + 4.6, -135],
    meshes: [lever],
    update({ since, isAwake }) {
      const t = since ?? (isAwake ? 1e3 : 0)
      lever.rotation.x = 2.3 * soft((t - 0.05) / 0.35)
    },
  }
}
