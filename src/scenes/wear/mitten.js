import * as THREE from 'three'
import { layer } from './cloth.js'

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)
const UP = new THREE.Vector3(0, 1, 0)
const [WOOL, CUFF, SLEEVE] = ['#b5363c', '#e8e0d0', '#5b6f8c']

/** The mitten and the sleeve of the player. `hand()` returns { at, from, bow }: the place of the palm, the elbow, and how far the fingers bend down, or null while the player keeps the hand back. */
export function addMitten(outfit, hand) {
  const [palm, arm] = [outfit.bone(), outfit.bone()]
  const wool = { bones: [[palm, 1]], colour: WOOL }
  // The fingers look along +z, and the palm is at y = 0. The thumb of a right hand is on the left.
  const form = new THREE.SphereGeometry(1, 18, 12)
  const { position } = form.attributes
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
    // The fingers hang down a little over the fur.
    position.setXYZ(i, x * (0.048 - 0.006 * z), 0.024 + y * 0.024 - 0.022 * Math.max(0, z) ** 2, z * 0.095)
  }
  outfit.shape(form, wool)
  outfit.shape(new THREE.SphereGeometry(1, 12, 8).scale(0.017, 0.016, 0.045).rotateY(0.6).translate(0.052, 0.018, 0.005), wool)
  outfit.shape(new THREE.CylinderGeometry(0.041, 0.045, 0.06, 18, 1, true).rotateX(Math.PI / 2).scale(1, 0.85, 1).translate(0, 0.03, -0.1), { bones: [[palm, 1]], colour: CUFF })
  // The sleeve goes from the cuff at z = 0 to the elbow at z = 1.
  outfit.sheet(25, 19, (i, k) => {
    const t = i / 24
    const a = (k / 18) * Math.PI * 2
    // The folds of a thick jacket.
    const r = 0.041 + 0.01 * t + 0.0035 * Math.sin(t * 46 + 1.4 * Math.sin(a)) * Math.min(1, t * 6)
    return { p: [Math.cos(a) * r, Math.sin(a) * r, t], bones: [[arm, 1]], colour: SLEEVE, motif: [(k / 18) * 3, t * 4, layer('wool')] }
  })
  const [way, wrist, m] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()]
  outfit.each(() => {
    const [hands, sleeve] = [outfit.matrixOf(palm), outfit.matrixOf(arm)]
    const now = hand()
    if (!now) {
      hands.copy(HIDDEN)
      return sleeve.copy(HIDDEN)
    }
    const { at, from, bow = 0 } = now
    way.copy(at).sub(from)
    hands.makeRotationY(Math.atan2(way.x, way.z)).multiply(m.makeRotationX(bow)).setPosition(at)
    wrist.set(0, 0.03, -0.105).applyMatrix4(hands)
    way.copy(from).sub(wrist)
    const size = way.length()
    sleeve.lookAt(from, wrist, UP).scale(way.set(1, 1, size)).setPosition(wrist)
  })
}
