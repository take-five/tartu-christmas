import * as THREE from 'three'

const vec = (...p) => new THREE.Vector3(...p)

const mix = (a, b, t) => a + (b - a) * t

/** The bones of the free end of a scarf. */
export const PARTS = 7
/** The height of the umbrella above the hand that holds it. */
export const POLE = 0.98

/** Heights and widths in metres. The arms and legs have two equal parts. `scarf` is the length of its free end, and `more` are the places of the things that only one of them has. */
export const HIM = { hip: 0.6, stance: 0.1, neck: 1.17, shoulder: [0.2, 1.08], arm: 0.29, leg: 0.27, eye: [0.088, 0.235, 0.158], scarf: 0.95, more: { umbrella: vec(-0.9, 0.85, 0) } }
export const HER = { hip: 0.42, stance: 0.095, neck: 0.87, shoulder: [0.18, 0.79], arm: 0.235, leg: 0.18, eye: [0.092, 0.215, 0.168], scarf: 0.62, more: { heart: vec(0, 1.9, 0) } }

/**
 * The places of the bones in the models of tools/globe/figures/students.py, with straight arms to the side and down. Both heads have the same bones
 * for the face: a lid turns around the middle of its eye, and Smile and Oh are two mouths.
 */
export function jointsOf({ hip, stance, neck, shoulder, arm, leg, eye, scarf, more }) {
  const joints = { Pelvis: vec(0, hip, 0), Spine: vec(0, mix(hip, shoulder[1], 0.3), 0), Spine1: vec(0, mix(hip, shoulder[1], 0.6), 0), Spine2: vec(0, mix(hip, shoulder[1], 0.9), 0), Neck: vec(0, neck, 0), Head: vec(0, neck + 0.03, 0) }
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const way = vec(s * 0.72, -0.69, 0).normalize()
    const at = vec(s * shoulder[0], shoulder[1], 0)
    joints[`${side}UpperArm`] = at
    joints[`${side}Forearm`] = at.clone().addScaledVector(way, arm)
    joints[`${side}Hand`] = at.clone().addScaledVector(way, arm * 2)
    joints[`${side}Thigh`] = vec(s * stance, hip, 0)
    joints[`${side}Calf`] = vec(s * stance, hip - leg, 0)
    joints[`${side}Foot`] = vec(s * stance, 0.06, 0)
    joints[`${side}Lid`] = vec(s * eye[0], neck + eye[1], eye[2])
    joints[`${side}Brow`] = joints[`${side}Lid`].clone().add(vec(0, 0.07, 0.01))
  }
  joints.Smile = joints.Oh = vec(0, neck + eye[1] - 0.12, 0.19)
  for (let k = 0; k < PARTS; k++) joints[`Tail${k}`] = vec(0.06, neck - 0.01 - (k / (PARTS - 1)) * scarf, -0.42)
  return { ...joints, ...more }
}
