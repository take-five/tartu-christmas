import * as THREE from 'three'
import { closeHand } from '../gestures.js'

const UP = new THREE.Vector3(0, 1, 0)
const SIDEWAYS = new THREE.Vector3(1, 0, 0)
const FORWARD = new THREE.Vector3(0, 0, 1)
/** An arm or a leg stays a little bent, because a straight one has no direction for its knee. */
const LONGEST = 0.995

export const short = (name) => name.replace(/^Bip01[ _]/, '').replaceAll(/[ _]/g, '')
/** Their middle is the middle of a closed hand, as in Wearer.js. */
const KNUCKLES = ['Finger1', 'Finger11', 'Finger12', 'Finger3', 'Finger31', 'Finger32']
const euler = ({ yaw = 0, pitch = 0, roll = 0 }) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))

/**
 * Poses a skeleton in metres. The person looks along +z, and +x is on their left.
 * Bones have the short names of the files without "Bip01": "LThigh", "Spine1", "RHand".
 */
export class Rig {
  constructor(bones, inverses) {
    this.bones = new Map(bones.map((bone) => [short(bone.name), bone]))
    this.all = bones
    this.root = bones.find((bone) => !bones.includes(bone.parent))
    this.rest = new Map(bones.map((bone, i) => [short(bone.name), inverses[i].clone().invert()]))
    this.feet = Object.fromEntries(['L', 'R'].map((side) => [side, this.#footOf(side)]))
  }

  /** The rest pose of a foot: its turn when it points forward, and its ankle seen from the middle of the sole. */
  #footOf(side) {
    if (!this.rest.has(`${side}Foot`)) return null
    const [ankle, toe] = ['Foot', 'Toe0'].map((name) => new THREE.Vector3().setFromMatrixPosition(this.rest.get(side + name)))
    const straight = new THREE.Quaternion().setFromAxisAngle(UP, -Math.atan2(toe.x - ankle.x, toe.z - ankle.z))
    const sole = new THREE.Vector3((ankle.x + toe.x) / 2, 0, (ankle.z + toe.z) / 2)
    const turned = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(this.rest.get(`${side}Foot`)))
    return { turned: straight.clone().multiply(turned), ankle: ankle.sub(sole).applyQuaternion(straight) }
  }

  at(name) {
    return new THREE.Vector3().setFromMatrixPosition(this.bones.get(name).matrixWorld)
  }

  /** The direction of the face, in radians: { yaw, pitch }. A positive yaw is to the left, and a positive pitch is down. */
  facing() {
    const rest = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(this.rest.get('Head')))
    const { x, y, z } = FORWARD.clone().applyQuaternion(this.#turnOf('Head').multiply(rest.invert()))
    return { yaw: Math.atan2(x, z), pitch: Math.asin(-y) }
  }

  save() {
    return this.all.map((bone) => [bone.position.clone(), bone.quaternion.clone()])
  }

  load(pose) {
    this.all.forEach((bone, i) => {
      bone.position.copy(pose[i][0])
      bone.quaternion.copy(pose[i][1])
    })
  }

  /** Moves the whole body. */
  move(x, y, z) {
    const { root } = this
    const at = new THREE.Vector3().setFromMatrixPosition(root.matrixWorld).add(new THREE.Vector3(x, y, z))
    root.position.copy(root.parent.worldToLocal(at))
    root.updateMatrixWorld(true)
  }

  /** Turns a bone and everything below it around its joint, in the directions of the world. */
  turn(name, turned) {
    this.#set(name, (turned.isQuaternion ? turned : euler(turned)).clone().multiply(this.#turnOf(name)))
  }

  #turnOf(name) {
    return this.bones.get(name).getWorldQuaternion(new THREE.Quaternion())
  }

  #set(name, world) {
    const bone = this.bones.get(name)
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world))
    bone.updateMatrixWorld(true)
  }

  /** Bends two bones so that the joint `end` reaches `target`. The middle joint goes towards `pole`. */
  #reach([upper, lower, end], target, pole) {
    const [a, b, c] = [upper, lower, end].map((name) => this.at(name))
    const [long, short2] = [a.distanceTo(b), b.distanceTo(c)]
    const way = target.clone().sub(a)
    const far = Math.min(way.length(), (long + short2) * LONGEST)
    way.normalize()
    const along = (long ** 2 - short2 ** 2 + far ** 2) / (2 * far)
    const side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize()
    const middle = a.clone().addScaledVector(way, along).addScaledVector(side, Math.sqrt(Math.max(0, long ** 2 - along ** 2)))
    this.turn(upper, new THREE.Quaternion().setFromUnitVectors(b.sub(a).normalize(), middle.clone().sub(a).normalize()))
    const [from, to] = [this.at(lower), this.at(end)]
    const goal = a.clone().addScaledVector(way, far)
    this.turn(lower, new THREE.Quaternion().setFromUnitVectors(to.sub(from).normalize(), goal.sub(from).normalize()))
  }

  /** Puts a foot down with the middle of its sole at [x, y, z]. The angles are in radians, and a positive pitch lowers the toes. */
  foot(side, [x, y, z], angles = {}, knee = 0) {
    const { turned, ankle } = this.feet[side]
    const turn = euler(angles)
    const target = ankle.clone().applyQuaternion(turn).add(new THREE.Vector3(x, y, z))
    this.#reach([`${side}Thigh`, `${side}Calf`, `${side}Foot`], target, FORWARD.clone().addScaledVector(SIDEWAYS, (angles.yaw ?? 0) + knee))
    this.#set(`${side}Foot`, turn.multiply(turned))
    this.#straighten(`${side}Toe0`, `${side}Foot`)
  }

  /** A stiff boot does not let the toes bend. */
  #straighten(name, parent) {
    const [own, above] = [name, parent].map((n) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(this.rest.get(n))))
    this.bones.get(name).quaternion.copy(above.invert().multiply(own))
    this.bones.get(name).updateMatrixWorld(true)
  }

  /** Brings a wrist to [x, y, z]. The elbow goes down, back and `out` to the side. */
  hand(side, [x, y, z], out = 0.5) {
    const sign = side === 'L' ? 1 : -1
    this.#reach([`${side}UpperArm`, `${side}Forearm`, `${side}Hand`], new THREE.Vector3(x, y, z), new THREE.Vector3(sign * out, -1, -0.8))
  }

  /** Closes a hand around something. */
  close(side) {
    closeHand(this, side)
    this.bones.get(`${side}Hand`).updateMatrixWorld(true)
  }

  /** Closes a hand with its middle at `goal`. The middle is beside the wrist, so the arm goes to its place in several steps. */
  grip(side, goal, out) {
    const wrist = [...goal]
    this.close(side)
    for (let step = 0; step < 5; step++) {
      this.hand(side, wrist, out)
      const middle = [0, 0, 0]
      for (const name of KNUCKLES) this.at(side + name).toArray().forEach((v, i) => { middle[i] += v / KNUCKLES.length })
      goal.forEach((v, i) => { wrist[i] += v - middle[i] })
    }
  }
}
