import * as THREE from 'three'
import { BONES } from '../gaze.js'
import { rows } from '../playback.js'

const { fromHalfFloat } = THREE.DataUtils
const TEXELS = 3
const NUMBERS = 12
const head = new THREE.Matrix4()

/** Adds one frame of a bone to twelve sums, as the linear filter of the bone texture does between two rows. */
function addRow(sums, { data, width }, bone, row, share) {
  const low = Math.floor(row)
  for (const [r, weight] of [[low, 1 - (row - low)], [low + 1, row - low]]) {
    if (!weight) continue
    const at = (r * width + bone * TEXELS) * 4
    for (let i = 0; i < NUMBERS; i++) sums[i] += fromHalfFloat(data[at + i]) * weight * share
  }
}

/** The matrix that moves a bone of a person from its rest pose, as the shader of people calculates it. */
export function boneMatrix({ motion, character }, bone, target = new THREE.Matrix4()) {
  const [from, to, fade] = rows(motion, character.clips)
  const sums = new Float64Array(NUMBERS)
  if (fade < 1) addRow(sums, character.bake, bone, from, 1 - fade)
  addRow(sums, character.bake, bone, to, fade)
  return target.set(...sums, 0, 0, 0, 1)
}

/** The turn of the head in the recording, as angles of the order YXZ: `y` to the left, `x` down and `z` to a shoulder. */
export const facingOf = (person, angles) => angles.setFromRotationMatrix(boneMatrix(person, BONES.head, head), 'YXZ')

const upright = new THREE.Euler(0, 0, 0, 'YXZ')
const turned = new THREE.Quaternion()
const [spot, size] = [new THREE.Vector3(), new THREE.Vector3()]

/** The place of a person. `lift` is the height of the soles above the ground, and `pitch` and `roll` lean the person. */
export function placeOf({ x, y, z, heading, lift = 0, pitch = 0, roll = 0, scale, width }, target) {
  turned.setFromEuler(upright.set(pitch, heading, roll))
  // A step keeps its length, or feet would slide. So a wide person is not deeper.
  return target.compose(spot.set(x, y + lift, z), turned, size.set(scale * width, scale, scale))
}
