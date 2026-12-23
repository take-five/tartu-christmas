import * as THREE from 'three'

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)

/** Follows the hands of a person with a thing that only some poses hold. `poses` maps a clip to a function (matrix) that places the thing. */
function follow(outfit, wearer, bone, poses) {
  outfit.each(() => {
    const matrix = outfit.matrixOf(bone)
    const { clip, fade } = wearer.person.motion
    // While the arms move from one pose to another the thing is in the pocket.
    if (poses[clip] && fade > 0.6) poses[clip](matrix)
    else matrix.copy(HIDDEN)
  })
}

const SCREEN = '#cfe0ff'

/** A phone. It shows in the poses that hold one. `isAway()` tells that somebody else has it now. */
export function addPhone(outfit, wearer, { isAway = () => false } = {}) {
  const bone = outfit.bone()
  const bones = [[bone, 1]]
  // The screen looks along -z, to its owner.
  outfit.shape(new THREE.BoxGeometry(0.075, 0.155, 0.009), { bones, colour: '#15161a', shine: 0.7 })
  outfit.shape(new THREE.PlaneGeometry(0.067, 0.142).rotateY(Math.PI).translate(0, 0, -0.0055), { bones, colour: SCREEN })
  outfit.shape(new THREE.BoxGeometry(0.024, 0.03, 0.002).translate(-0.018, 0.055, 0.0055), { bones, colour: '#2c2e35', shine: 0.7 })
  const m = new THREE.Matrix4()
  const inHand = (up, lean) => (matrix) => {
    if (isAway()) return matrix.copy(HIDDEN)
    return matrix.makeRotationY(wearer.person.heading).multiply(m.makeRotationX(lean)).setPosition(wearer.grip('R')).multiply(m.makeTranslation(0, up, 0.02))
  }
  const [given, seen] = [inHand(0.05, 1.1), inHand(0.05, 0.75)]
  follow(outfit, wearer, bone, {
    'pose-photo': (matrix) => {
      const middle = wearer.grip('L').add(wearer.grip('R')).divideScalar(2)
      if (isAway()) return matrix.copy(HIDDEN)
      // A phone across lies in both hands.
      return matrix.makeRotationY(wearer.person.heading).multiply(m.makeRotationZ(Math.PI / 2)).setPosition(middle).multiply(m.makeTranslation(0.03, 0, 0.012))
    },
    'pose-give': given,
    'pose-pairGive': given,
    'pose-look': seen,
    'pose-pairLook': seen,
  })
}
