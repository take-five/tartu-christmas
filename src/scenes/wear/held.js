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
  const inHand = (up, lean, aside = 0) => (matrix) => {
    if (isAway()) return matrix.copy(HIDDEN)
    return matrix.makeRotationY(wearer.person.heading + aside).multiply(m.makeRotationX(lean)).setPosition(wearer.grip('R')).multiply(m.makeTranslation(0, up, 0.02))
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
    // Two people see the screen.
    'pose-pairLook': inHand(0.05, 0.75, -0.35),
  })
}

/** A camera with a lens. The photographer holds it before the face, or looks at its screen. */
export function addCamera(outfit, wearer) {
  const bone = outfit.bone()
  const bones = [[bone, 1]]
  const black = { bones, colour: '#17181b', shine: 0.4 }
  outfit.shape(new THREE.BoxGeometry(0.14, 0.095, 0.06), black)
  outfit.shape(new THREE.BoxGeometry(0.055, 0.035, 0.055).translate(0, 0.06, 0), black)
  outfit.shape(new THREE.CylinderGeometry(0.036, 0.033, 0.1, 16).rotateX(Math.PI / 2).translate(0, -0.004, 0.08), black)
  outfit.shape(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 16).rotateX(Math.PI / 2).translate(0, -0.004, 0.131), { bones, colour: '#31405c', shine: 0.9 })
  outfit.shape(new THREE.PlaneGeometry(0.075, 0.055).rotateY(Math.PI).translate(-0.01, -0.005, -0.031), { bones, colour: SCREEN })
  const m = new THREE.Matrix4()
  const at = (place, lean, offset) => (matrix) => matrix.makeRotationY(wearer.person.heading).multiply(m.makeRotationX(lean)).setPosition(place()).multiply(m.makeTranslation(...offset))
  const middle = () => wearer.grip('L').add(wearer.grip('R')).divideScalar(2)
  follow(outfit, wearer, bone, { 'pose-photo': at(middle, 0, [0, 0.035, 0]), 'pose-look': at(() => wearer.grip('R'), 0.7, [0.05, 0.02, 0.03]) })
}

/** The Estonian colours from the top to the bottom. */
const STRIPES = ['#2a6fc4', '#121214', '#f0f0ee']

/** A small flag on a stick, which a guide holds up in the right hand. */
export function addFlag(outfit, wearer) {
  const bone = outfit.bone()
  const bones = [[bone, 1]]
  outfit.shape(new THREE.CylinderGeometry(0.006, 0.006, 0.8, 8).translate(0, 0.3, 0), { bones, colour: '#b08a5a' })
  outfit.shape(new THREE.SphereGeometry(0.011, 8, 6).translate(0, 0.7, 0), { bones, colour: '#b08a5a' })
  STRIPES.forEach((colour, i) => {
    // A thin box shows from both sides. The cloth bends and hangs lower away from the stick.
    const stripe = new THREE.BoxGeometry(0.3, 0.063, 0.004, 10, 1, 1).translate(-0.156, 0.65 - i * 0.063, 0)
    const { position } = stripe.attributes
    for (let k = 0; k < position.count; k++) {
      const out = -position.getX(k)
      position.setZ(k, position.getZ(k) + 0.022 * Math.sin(out * 16))
      position.setY(k, position.getY(k) - 0.35 * out ** 2)
    }
    stripe.computeVertexNormals()
    outfit.shape(stripe, { bones, colour })
  })
  const hold = (matrix) => matrix.makeRotationY(wearer.person.heading).setPosition(wearer.grip('R'))
  follow(outfit, wearer, bone, { 'pose-flag': hold, 'pose-flagTalk': hold })
}
