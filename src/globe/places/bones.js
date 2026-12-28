import * as THREE from 'three'
import { elbowOf } from '../felt/limb.js'

const vec = (...p) => new THREE.Vector3(...p)
const SIDES = [['L', 1], ['R', -1]]
const none = new THREE.Euler()

/** The places of the bones of the angel in the model of tools/globe/figures/angel.py. Her head has the size of the girl's in students.js. */
export const ANGEL_REST = {
  Body: vec(0, 0.5, 0), Hem: vec(0, 0.5, 0), Neck: vec(0, 0.87, 0), Head: vec(0, 0.9, 0), Star: vec(0, 0.62, 0.34),
  Smile: vec(0, 0.965, 0.19), Oh: vec(0, 0.965, 0.19),
  ...sides({
    UpperArm: [0.165, 0.79, 0], Forearm: [0.245, 0.62, 0.09], Hand: [0.125, 0.585, 0.255], Calf: [0.085, 0.34, 0], Foot: [0.085, 0.06, 0],
    Lid: [0.092, 1.085, 0.168], Brow: [0.092, 1.155, 0.178], Wing: [0.07, 0.8, -0.17], Tip: [0.47, 1.17, -0.25],
  }),
}

/** The number of bones in the tail of the devil. */
export const TAIL = 4
const TAIL_WAY = [[0, 0.27, -0.27], [0.1, 0.2, -0.47], [0.3, 0.26, -0.58], [0.44, 0.46, -0.58]]
/** The places of the bones of the devil in the model of tools/globe/figures/devil.py. His arms lie along x there. */
export const DEVIL_REST = {
  Body: vec(0, 0.2, 0), Head: vec(0, 0.86, 0), Ball: vec(0, 0, 0), ...Object.fromEntries(TAIL_WAY.map((at, k) => [`Tail${k}`, vec(...at)])),
  ...sides({
    UpperArm: [0.215, 0.7, 0], Forearm: [0.41, 0.7, 0], Hand: [0.6, 0.7, 0], Foot: [0.13, 0.06, 0.02],
    Lid: [0.118, 1.13, 0.2], Brow: [0.118, 1.235, 0.225],
  }),
}

/** The face of the Leaning House in the model of tools/globe/figures/leaning.py, which has half its size. */
export const HOUSE_REST = { Face: vec(0, 1, 0), Jaw: vec(0, 0.22, 0.28), ...sides({ Lid: [0.965, 1, 0], Pupil: [0.965, 1, 0], Brow: [0.965, 1.61, 0.15] }) }

/** The places of the bones of both sides, from those of the left one. */
export function sides(places) {
  return Object.fromEntries(SIDES.flatMap(([side, s]) => Object.entries(places).map(([name, [x, y, z]]) => [side + name, vec(s * x, y, z)])))
}

/** Sets the bones of a FeltPuppet from turns. A bone hangs on another one, which must be set before it. */
export class Joints {
  /** The matrix of each bone in the space of the puppet. */
  at = {}

  constructor(puppet, rest) {
    Object.assign(this, { puppet, rest })
  }

  #put(name, matrix) {
    this.at[name] = matrix
    this.puppet.set(name, matrix)
    return matrix
  }

  /** `turn` is [x, y, z] in radians, `size` a scale and `move` a way from the place in the model. Without a parent the bone hangs on the puppet. */
  turn(name, parent, turn = [0, 0, 0], { size = [1, 1, 1], move = [0, 0, 0] } = {}) {
    const from = this.rest[name].clone().add(vec(...move))
    const own = new THREE.Matrix4().makeRotationFromEuler(none.clone().set(...turn, 'YXZ')).scale(vec(...size)).setPosition(from.sub(parent ? this.rest[parent] : vec()))
    return this.#put(name, parent ? this.at[parent].clone().multiply(own) : own)
  }

  /** The place of a point of the model after the bone has moved. */
  point(bone, p) {
    return vec(...p).sub(this.rest[bone]).applyMatrix4(this.at[bone])
  }

  /** An arm from its shoulder on `parent` to a hand at `goal`. `pole` is the side of the elbow, and the hand keeps the direction of the forearm. */
  arm(side, parent, goal, pole) {
    const [shoulder, elbow, hand] = ['UpperArm', 'Forearm', 'Hand'].map((name) => this.rest[side + name])
    const from = this.point(parent, shoulder)
    const to = goal.clone()
    const bend = elbowOf(from, to, shoulder.distanceTo(elbow), elbow.distanceTo(hand), pole.clone())
    const straight = (a, b, p, q) => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(), q.clone().sub(p).normalize())).setPosition(p)
    this.#put(`${side}UpperArm`, straight(shoulder, elbow, from, bend))
    const fore = straight(elbow, hand, bend, to)
    this.#put(`${side}Forearm`, fore)
    this.#put(`${side}Hand`, fore.clone().setPosition(to))
    return to
  }
}
