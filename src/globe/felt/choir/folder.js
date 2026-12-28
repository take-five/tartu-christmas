import * as THREE from 'three'

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)
const [LEAF, TALL] = [0.225, 0.31]
/** An open folder: how far its top leans away from the singer, and the angle of each leaf to a flat one. */
const [LEAN, BEND] = [0.85, 0.22]
const [COVER, PAPER, INK] = ['#1b1c21', '#dcd8cc', '#8f8c84']
const SINGS = /pose-sing(Up)?$/

/** One leaf from the middle to the side. The singer sees it from -z. */
function leaf(add, side) {
  const put = (geometry) => geometry.translate((side * LEAF) / 2, 0, 0).rotateY(side * BEND)
  add(put(new THREE.BoxGeometry(LEAF, TALL, 0.006)), COVER)
  add(put(new THREE.BoxGeometry(LEAF - 0.018, TALL - 0.02, 0.002).translate(0, 0, -0.0045)), PAPER)
  for (let k = 0; k < 6; k++) add(put(new THREE.PlaneGeometry(LEAF - 0.045, 0.009).rotateY(Math.PI).translate(0, TALL / 2 - 0.04 - k * 0.045, -0.0062)), INK)
}

/** A black folder with notes. A singer holds it open with both hands, and it hangs closed from the left hand in a pause. */
export function addFolder(outfit, wearer) {
  const [open, closed] = [outfit.bone(), outfit.bone()]
  const add = (geometry, colour) => outfit.shape(geometry, { bones: [[open, 1]], colour, shine: 0.1 })
  for (const side of [-1, 1]) leaf(add, side)
  outfit.shape(new THREE.BoxGeometry(0.022, TALL, LEAF).translate(0, -TALL / 2 + 0.03, 0), { bones: [[closed, 1]], colour: COVER, shine: 0.1 })
  const lean = new THREE.Matrix4()
  outfit.each(() => {
    const { person } = wearer
    const { clip, from, fade } = person.motion
    // It opens in the middle of the move from one pose to the other.
    const isOpen = SINGS.test(fade > 0.5 ? clip : from)
    const [shown, hidden] = isOpen ? [open, closed] : [closed, open]
    outfit.matrixOf(hidden).copy(HIDDEN)
    const matrix = outfit.matrixOf(shown).makeRotationY(person.heading)
    if (!isOpen) return matrix.setPosition(wearer.grip('L'))
    // The hands hold the outer edges below their middle.
    const middle = wearer.grip('L').add(wearer.grip('R')).divideScalar(2)
    return matrix.multiply(lean.makeRotationX(LEAN)).setPosition(middle).multiply(lean.makeTranslation(0, 0.05, 0.035))
  })
}
