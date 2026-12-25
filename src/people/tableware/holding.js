import * as THREE from 'three'

/** The top of a table is this far above the seat of a chair, in metres. Those of the cafes are 0.27 to 0.29 m. */
export const TABLE = 0.29
/** Where things stand for somebody at a table, as [to the left, forward] from the middle of the chair. */
export const PLACES = { vessel: [-0.21, 0.47], plate: [0.1, 0.51] }
/** All cups and glasses have this height, and the radius `wide` at the rim, because one movement brings each of them to the mouth. They stand `foot` above the table. */
export const VESSEL = { high: 0.092, wide: 0.036, foot: 0.01 }

const { makeBasis } = THREE.Matrix4.prototype
const basis = (x, y, z, at) => makeBasis.call(new THREE.Matrix4(), x, y, z).setPosition(at)
const jointOf = (rest, name) => new THREE.Vector3().setFromMatrixPosition(rest.get(name))

/** The frame of the right hand in the rest pose of a skeleton: x goes out of the palm, y to the thumb and z along the fingers. `rest` maps the names of bones to matrices. */
export function handFrame(rest) {
  const wrist = jointOf(rest, 'RHand')
  const fingers = jointOf(rest, 'RFinger3').sub(wrist).normalize()
  const palm = jointOf(rest, 'RFinger1').sub(jointOf(rest, 'RFinger4')).cross(fingers).normalize()
  return basis(palm, fingers.clone().cross(palm), fingers, wrist)
}

/** A cup in the frame of the hand that holds it. */
export const GRIP = new THREE.Matrix4().makeTranslation(0.05, -0.05, 0.088)

/** A fork in the frame of the hand. Its tip is the origin, and its handle goes along -z. */
const SLOPE = 0.4
const way = new THREE.Vector3(Math.sin(SLOPE), 0, Math.cos(SLOPE))
const face = new THREE.Vector3(-Math.cos(SLOPE), 0, Math.sin(SLOPE))
export const FORK_IN_HAND = basis(face.clone().cross(way), face, way, new THREE.Vector3(0.035, 0.025, 0.1).addScaledVector(way, 0.13))
