import * as THREE from 'three'
import { FEET, Feet } from '../fourLegs/Feet.js'
import { Legs } from '../fourLegs/legs.js'
import { BONES } from './skeleton.js'

const { sin, cos, PI } = Math
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const GAIT = { stride: [0.36, 0.34], hurry: 0.6, begin: 0.75, step: 0.3, smallest: 0.035, fore: -0.02, lift: { fore: 0.06, hind: 0.05 } }
const legs = new Legs(BONES, { size: 0.3, stand: { fore: 0, hind: 0.03 }, lead: 0.02 })
const PLACES = new Map(BONES.map(({ name, at }) => [name, at]))
/** The toes of a standing dog: metres ahead of the middle between the fore feet, and to the right. */
const HOMES = FEET.map(({ isFore, side }) => [legs.stand[isFore ? 'fore' : 'hind'][0] + legs[isFore ? 'fore' : 'hind'].hoof.way[0], side * PLACES.get(isFore ? 'hoofR' : 'heelR')[0]])
/** The hind feet are this far behind the fore feet, in metres. */
export const LENGTH = HOMES[1][0] - HOMES[0][0]
/** The ring of the collar in the pose of the model. */
const RING = [0, 0.512, 0.018]
/** How far the head turns to the side, up and down, in radians. */
const [TURN, UP, DOWN] = [1.35, 0.75, 0.5]
/** Seconds between two times when the dog sniffs at the ground, and how long it does. */
const [REST, SNIFFS] = [[9, 22], [2.5, 4.5]]
const FLICKS = [2, 9]
/** How the tail moves: how far to each side in radians, and how often in a second. */
const WAG = { calm: [0.16, 1.5], happy: [0.62, 3.6] }

/** The angle at which a paw leaves the ground, in radians. */
const ROLL = 0.75
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const wrap = (a) => Math.atan2(sin(a), cos(a))
const m = new THREE.Matrix4()
const p = new THREE.Vector3()
const nominal = new THREE.Vector3()
const [X, Z] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)]
const [q, bodyTurn] = [new THREE.Quaternion(), new THREE.Quaternion()]
const turnOf = (axis, angle) => q.setFromAxisAngle(axis, angle)

/**
 * A dog that somebody leads. Its owner sets `x`, `z`, `heading` and `floor`, as for a person, and then calls update(). The paws on the
 * ground stay at their places in the world. `isPetted` tells that a hand is on it, and `watched` is a point { x, y, z } that it looks at.
 * pose() moves the bones, and is needed only for a dog that is drawn. It has no drawing, so tests can look at its joints.
 */
export class Dog {
  x = 0
  z = 0
  floor = 0
  heading = 0
  isPetted = false
  watched = null
  feet = new Feet(GAIT)
  bones = new Map()
  /** The rise of the ground from the hind feet to the fore feet, in radians. Its owner sets it. */
  slope = 0
  /** Whether the dog is in the picture. Its drawing sets it. */
  isSeen = false
  /** Shares from 0 to 1 that follow the present state softly. */
  #soft = { going: 0, happy: 0, sniff: 0 }
  #look = { yaw: 0, pitch: 0 }
  #time = 0
  #wag = 0
  #sniff
  #flick = { wait: 3, t: 1, side: 1 }
  #last = null

  constructor(random) {
    this.random = random
    this.#sniff = { wait: random.range(...REST), left: 0 }
    this.feet.feet.forEach((foot) => Object.assign(foot, { out: 0, mark: null, roll: 0 }))
    this.root = new THREE.Matrix4()
    for (const { name, parent, at } of BONES) {
      const bone = Object.assign(new THREE.Bone(), { name, matrixAutoUpdate: false, matrixWorldAutoUpdate: false })
      const from = PLACES.get(parent) ?? [0, 0, 0]
      bone.position.set(...at.map((v, i) => v - from[i]))
      this.bones.get(parent)?.add(bone)
      this.bones.set(name, bone)
    }
    this.home = this.bones.get('pelvis').position.clone()
  }

  /** Call after the dog has got its new place. */
  update(dt) {
    if (!(dt > 0)) return
    const { x, z, heading } = this
    const last = this.#last ?? { x, z }
    const way = Math.max(0, (x - last.x) * sin(heading) + (z - last.z) * cos(heading))
    this.#last = { x, z }
    this.#time += dt
    this.feet.update(way, dt)
    this.feet.feet.forEach((foot, i) => this.#keep(foot, HOMES[i], dt))
    this.#feel(way / dt, dt)
  }

  /** The dog has come to another place at once. */
  jump() {
    this.#last = null
    for (const foot of this.feet.feet) Object.assign(foot, { ahead: 0, out: 0, swing: null, goal: null, mark: null, roll: 0 })
  }

  /** A paw on the ground keeps its place in the world, and so the leg moves below the body. */
  #keep(foot, [ahead, right], dt) {
    const [s, c] = [sin(this.heading), cos(this.heading)]
    if (foot.swing !== null) {
      foot.mark = null
      foot.out *= Math.exp(-dt * 12)
    } else if (!foot.mark) {
      const [f, r] = [ahead + foot.ahead, right + foot.out]
      foot.mark = [this.x + s * f - c * r, this.z + c * f + s * r]
    } else {
      const [dx, dz] = [foot.mark[0] - this.x, foot.mark[1] - this.z]
      foot.ahead = dx * s + dz * c - ahead
      foot.out = dz * s - dx * c - right
    }
    // A paw far behind stands on its toes.
    const roll = foot.swing === null ? ROLL * smooth(-0.05, -0.2, foot.ahead) : 0
    foot.roll += (roll - foot.roll) * (foot.swing === null ? 1 : 1 - Math.exp(-dt * 14))
  }

  #feel(speed, dt) {
    const { random, isPetted, watched } = this
    const sniff = this.#sniff
    if (sniff.left > 0) sniff.left -= dt
    else if ((sniff.wait -= dt) < 0) Object.assign(sniff, { wait: random.range(...REST), left: random.range(...SNIFFS) })
    // Somebody near is more interesting than the ground.
    if (watched || isPetted) sniff.left = 0
    const near = (name, goal, rate) => { this.#soft[name] += (goal - this.#soft[name]) * (1 - Math.exp(-dt * rate)) }
    near('going', clamp(speed / 0.5, 0, 1), 5)
    near('happy', isPetted ? 1 : watched ? 0.45 : 0, 2.2)
    near('sniff', sniff.left > 0 ? 1 : 0, 2.6)
    const flick = this.#flick
    if (flick.t < 1) flick.t = Math.min(1, flick.t + dt / 0.35)
    else if ((flick.wait -= dt) < 0) Object.assign(flick, { t: 0, wait: random.range(...FLICKS), side: random() < 0.5 ? -1 : 1 })
    const { happy } = this.#soft
    this.#wag += dt * 2 * PI * (WAG.calm[1] + (WAG.happy[1] - WAG.calm[1]) * happy)

    let [yaw, pitch] = [0, 0]
    if (watched) {
      const [dx, dz] = [watched.x - this.x, watched.z - this.z]
      // Straight behind the dog both sides are equal, and the head stays on its side.
      const to = -wrap(Math.atan2(dx, dz) - this.heading)
      yaw = clamp(Math.abs(to) > 2.6 ? Math.abs(to) * Math.sign(this.#look.yaw || to) : to, -TURN, TURN)
      pitch = clamp(Math.atan2(watched.y - this.floor - 0.58, Math.hypot(dx, dz)), -DOWN, UP)
    } else yaw = 0.22 * sin(this.#time * 0.37) * sin(this.#time * 0.23 + 1)
    const ease = 1 - Math.exp(-dt * 4)
    this.#look.yaw += (yaw - this.#look.yaw) * ease
    this.#look.pitch += (pitch - this.#look.pitch) * ease
  }

  #turn(name, x, y = 0, z = 0) {
    this.bones.get(name).rotation.set(x, y, z)
  }

  /** Moves all bones to the present pose and place. */
  pose() {
    const { cycle, feet } = this.feet
    const { going, happy, sniff } = this.#soft
    const still = 1 - going
    const [turn, beat] = [2 * PI * cycle, 4 * PI * cycle]
    const breath = sin(this.#time * 2.6) * 0.008 * still
    const drop = 0.006 + 0.006 * sniff + going * 0.005 * (1 + cos(beat - 0.4))
    const pitch = going * 0.012 * sin(beat) - 0.03 * sniff
    const pelvis = this.bones.get('pelvis')
    pelvis.position.copy(this.home)
    pelvis.position.y -= drop
    const swing = sin(this.#wag)
    // The hips go the other way than the tail when the dog is happy.
    const hips = going * 0.045 * cos(turn) - happy * still * 0.05 * swing
    const roll = going * 0.03 * sin(turn + 0.6)
    this.#turn('pelvis', pitch, hips, roll)
    this.#turn('chest', breath, -hips * 1.5, -roll * 1.3)

    const { yaw, pitch: up } = this.#look
    // The head is lower in a walk, and the nose is near the ground when the dog sniffs.
    const low = (-0.2 * going + 0.26 * happy) * (1 - sniff) - sniff * (1.62 + 0.05 * sin(this.#time * 5))
    const nod = going * 0.035 * sin(beat + 0.9) * (1 - sniff)
    const [side, high] = [-yaw * (1 - sniff), up * (1 - sniff)]
    this.#turn('neck1', low * 0.62 + nod + high * 0.12, side * 0.22 + 0.12 * sniff * sin(this.#time * 1.3))
    this.#turn('neck2', low * 0.38 + nod * 0.6 + high * 0.2, side * 0.3)
    this.#turn('head', -low * 0.32 - nod * 1.3 + high * 0.62 + 0.06 * happy, side * 0.45, side * 0.08)
    const { t, side: which } = this.#flick
    const twitch = t < 1 ? sin(PI * t) : 0
    // Hanging ears swing with the steps, and stay upright when the head goes down.
    for (const [name, s] of [['earL', -1], ['earR', 1]]) {
      const own = which === s ? twitch : 0
      this.#turn(name, going * 0.05 * sin(beat) - low * 0.3 * sniff + 0.25 * happy, 0, s * (0.03 * going * (1 + cos(beat)) + 0.2 * own))
    }

    const [wide, raised] = [WAG.calm[0] + (WAG.happy[0] - WAG.calm[0]) * happy, -0.12 - 0.25 * happy + 0.18 * sniff]
    for (const [i, name] of ['tail1', 'tail2', 'tail3'].entries()) this.#turn(name, raised * [1, 0.6, 0.5][i], wide * [1, 0.45, 0.5][i] * sin(this.#wag - i * 0.6))

    for (const foot of feet) {
      const s = foot.side < 0 ? 'L' : 'R'
      const hip = foot.isFore ? `blade${s}` : `thigh${s}`
      const away = this.#carried(hip, foot.isFore, pitch)
      const turns = legs.solve({ ...foot, ahead: foot.ahead + away.z, lift: foot.lift - away.y }, { drop, pitch, roll: foot.roll })
      let above = 0
      for (const [name, angle] of Object.entries(turns)) {
        this.#turn(name + s, angle - above)
        above = angle
      }
      const aside = Math.asin(clamp((foot.out - away.x) / PLACES.get(hip)[1], -0.6, 0.6))
      // The legs stay upright below a body that rolls and turns.
      const leg = this.bones.get(hip).quaternion
      leg.copy(this.#body(foot.isFore)).invert().multiply(turnOf(X, pitch)).multiply(turnOf(Z, aside)).multiply(turnOf(X, turns[foot.isFore ? 'blade' : 'thigh']))
    }
    // The model looks along -z, and a person along +z.
    this.root.makeRotationY(this.heading + PI).multiply(m.makeRotationX(this.slope)).setPosition(this.x, this.floor, this.z)
    this.#follow(pelvis, this.root)
    return this
  }

  /** How the part of the body is turned that carries the fore or the hind legs. */
  #body(isFore) {
    bodyTurn.copy(this.bones.get('pelvis').quaternion)
    return isFore ? bodyTurn.multiply(this.bones.get('chest').quaternion) : bodyTurn
  }

  /** How far the turns of the body move the first joint of a leg. Legs knows only its pitch. */
  #carried(name, isFore, pitch) {
    const [pelvis, chest, joint] = [this.bones.get('pelvis'), this.bones.get('chest'), this.bones.get(name).position]
    p.copy(joint)
    if (isFore) p.applyQuaternion(chest.quaternion).add(chest.position)
    p.applyQuaternion(pelvis.quaternion)
    nominal.copy(joint)
    if (isFore) nominal.add(chest.position)
    return p.sub(nominal.applyQuaternion(turnOf(X, pitch)))
  }

  #follow(bone, parent) {
    bone.updateMatrix()
    bone.matrixWorld.multiplyMatrices(parent, bone.matrix)
    for (const child of bone.children) this.#follow(child, bone.matrixWorld)
  }

  /** The places of the shadows below the fore feet and the hind feet, for the renderer of the people. */
  get spots() {
    const { x, z, floor, heading } = this
    const [dx, dz] = [Math.sin(heading) * LENGTH, Math.cos(heading) * LENGTH]
    return [{ x, y: floor, z, scale: 0.45 }, { x: x - dx, y: floor - Math.tan(this.slope) * LENGTH, z: z - dz, scale: 0.42 }]
  }

  /** The place in the world of a point of the model that moves with a bone. */
  point(name, [x, y, z], target) {
    const [bx, by, bz] = PLACES.get(name)
    return target.set(x - bx, y - by, z - bz).applyMatrix4(this.bones.get(name).matrixWorld)
  }

  /** The place in the world where the lead is tied. */
  collar(target = p) {
    return this.point('neck1', RING, target)
  }
}
