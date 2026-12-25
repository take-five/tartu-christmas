import * as THREE from 'three'
import { REACH } from '../../people/material.js'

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

/** The two lips meet where at least this many points of the face share one place, within a distance in metres. */
const [MEET, SAME] = [5, 0.0022]

/** The height and the front of the line between the lips. The faces differ by about one centimetre. */
function lips(wearer) {
  const { character: { levels: [close], skeleton } } = wearer.person
  const { position, part } = close.attributes
  const { origin } = wearer.joints[skeleton.names.find((name) => name.endsWith('Upperlip'))]
  const points = []
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => v * REACH)
    if (part.getX(i) === 0 && Math.abs(x) < 0.007 && y > origin.y - 0.013 && y < origin.y + 0.002) points.push({ y, z })
  }
  // The teeth and the tongue have such places too, but behind the lips.
  const shared = points.filter((p) => points.filter((q) => Math.hypot(p.y - q.y, p.z - q.z) < SAME).length > MEET)
  return shared.reduce((front, p) => (p.z > front.z ? p : front), { y: origin.y - 0.005, z: 0 })
}

/** The open mouth of a singer. It is older than the jaw of face.js and does not use it: a dark shape between the lips grows and shrinks with `mouth` of the person. */
export function addMouth(outfit, wearer) {
  const bone = outfit.bone()
  const { y, z } = lips(wearer)
  outfit.shape(new THREE.SphereGeometry(1, 12, 8).scale(0.0165, 0.0095, 0.007), { bones: [[bone, 1]], colour: '#2a0f0d' })
  const place = new THREE.Matrix4()
  outfit.each(() => {
    const { mouth = 0 } = wearer.person
    const matrix = outfit.matrixOf(bone)
    if (mouth < 0.05) matrix.copy(HIDDEN)
    else matrix.multiplyMatrices(wearer.place, wearer.pose('Head')).multiply(place.makeScale(1 - mouth * 0.3, mouth, 1).setPosition(0, y - 0.0015 * mouth, z))
  })
}
