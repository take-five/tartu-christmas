import * as THREE from 'three'

/** In the model of the horse the two reins end this far from the middle of the bone `hands`, in metres. */
const END = 0.044
const [left, right, across, up, back] = Array.from({ length: 5 }, () => new THREE.Vector3())

/** Puts the ends of the reins into the two hands of the driver. The other ends move with the head of the horse, because the model ties them to it. */
export class Reins {
  /** `rig` is model/Rig.js, and `wearer` the driver as src/scenes/wear/Wearer.js. */
  constructor(rig, wearer) {
    Object.assign(this, { rig, wearer })
  }

  /** Call after Rig.place() and Wearer.follow(). */
  follow() {
    left.copy(this.wearer.grip('L'))
    right.copy(this.wearer.grip('R'))
    this.rig.coach.get('body').matrixWorld.extractBasis(across, up, back)
    across.subVectors(right, left).divideScalar(END * 2)
    this.rig.horse.bones.get('hands').matrixWorld.makeBasis(across, up, back).setPosition(left.add(right).divideScalar(2))
  }
}

/** The free ends of the reins: they go through both closed hands and hang between them as one loop. `outfit` is src/scenes/wear/Outfit.js. */
export function addReinEnds(outfit, wearer) {
  const bone = outfit.bone()
  // The loop is in units of half the distance between the hands to the side, and in metres down and forward.
  const line = [[-1, 0.004, 0.06], [-1, 0, 0], [-0.95, -0.03, -0.05], [-0.5, -0.09, -0.05], [0.1, -0.11, -0.03], [0.6, -0.08, -0.05], [0.95, -0.03, -0.05], [1, 0, 0], [1, 0.004, 0.06]]
  const curve = new THREE.CatmullRomCurve3(line.map(([x, y, z]) => new THREE.Vector3(x * 0.075, y, z)))
  outfit.shape(new THREE.TubeGeometry(curve, 28, 0.007, 5), { bones: [[bone, 1]], colour: '#1f1c1b', shine: 0.35 })
  outfit.each(() => {
    const middle = wearer.grip('L').add(wearer.grip('R')).divideScalar(2)
    outfit.matrixOf(bone).makeRotationY(wearer.person.heading).setPosition(middle)
  })
}
