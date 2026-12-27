import * as THREE from 'three'
import { RINK } from '../layout.js'
import { heart } from '../toy/shapes.js'
import { GLOSS } from '../toy/finish.js'
import { Puppet } from '../toy/Puppet.js'
import { FALL, danceAt, fallAt, mix, smooth } from './dance.js'
import { createHer } from './her.js'
import { createHim } from './him.js'
import { POLE, umbrella } from './umbrella.js'

/** The pair skates on a circle between the fountain and the wall. */
const PATH = 6.6
/** A pose follows the plan this fast, so a sudden change becomes a quick movement. */
const QUICK = 15
const LAST = Math.max(FALL.her, FALL.him) + 0.6
const UP = new THREE.Vector3(0, 1, 0)
const [hand, handle, goal, tilt] = Array.from({ length: 4 }, () => new THREE.Vector3())

/** The Kissing Students. They left the fountain to skate around it. */
export class Skaters {
  /** Seconds in the dance, and since the last fall. */
  time = 0
  fallen = Infinity
  angle = 1.2
  clock = 0
  poses = {}

  constructor(material) {
    const puppet = new Puppet()
    this.him = createHim(puppet)
    this.her = createHer(puppet)
    this.umbrella = puppet.bone()
    umbrella(puppet.on(this.umbrella))
    this.heart = puppet.bone()
    puppet.on(this.heart).add(GLOSS, ['#c81f3c', '#ff5a6e'], heart(0.32, 0.22, 0.07), [0, 0, -0.1])
    this.puppet = puppet.build(material)
    this.mesh = this.puppet.mesh
    // The ice shows them upside down.
    this.reflection = new THREE.SkinnedMesh(this.mesh.geometry, material)
    this.reflection.bind(this.puppet.skeleton, new THREE.Matrix4())
    this.reflection.bindMode = THREE.DetachedBindMode
    this.reflection.scale.y = -1
    this.reflection.frustumCulled = false
    this.objects = [...this.puppet.roots, this.mesh, this.reflection]
    this.update(0)
  }

  get isDown() {
    return this.fallen < FALL.him
  }

  /** The ice moves away below them. Those who sit on it bounce and sit down again. */
  fall() {
    this.fallen = this.isDown && this.fallen > 0.85 ? 0.3 : Math.min(this.fallen, 0) || 0
  }

  update(dt) {
    this.clock += dt
    this.fallen += dt
    const isUp = this.fallen > LAST
    if (isUp) this.time += dt
    const plan = danceAt(this.time)
    // They slide on for a moment after the slip.
    const pace = isUp ? smooth(LAST, LAST + 1.2, this.fallen) : Math.max(0, 1 - this.fallen / 1.1)
    this.angle += (plan.speed * pace * dt) / PATH
    const k = dt === 0 ? 1 : 1 - Math.exp(-dt * QUICK)
    for (const [name, doll] of [['him', this.him], ['her', this.her]]) {
      const stands = FALL[name]
      const share = this.fallen > stands + 0.6 ? 0 : smooth(0, 0.12, this.fallen) * (1 - smooth(stands - 0.1, stands + 0.6, this.fallen))
      const wanted = share > 0 ? mix(plan[name], { ...plan[name], ...fallAt(this.fallen, stands, doll.size.hip), ...this.seat(name, plan[name]) }, share) : plan[name]
      this.poses[name] = this.poses[name] ? mix(this.poses[name], wanted, k) : wanted
    }
    this.place(dt)
    this.drawUmbrella()
    this.drawHeart(plan.heart * (isUp ? 1 : 0))
  }

  /** Where they sit after a fall: beside each other, with their faces to the visitors behind the wall. */
  seat(name, { yaw }) {
    const turn = Math.atan2(Math.sin(Math.PI / 2 - yaw), Math.cos(Math.PI / 2 - yaw))
    return { x: 0.2, z: name === 'him' ? -0.75 : 0.75, yaw: yaw + turn }
  }

  /** From the pair to the world: the pair looks along its way, and its left side is outside. */
  toWorld(x, y, z, out) {
    const [c, s] = [Math.cos(this.angle), Math.sin(this.angle)]
    return out.set(RINK.x + c * (PATH + x) - s * z, y, RINK.z + s * (PATH + x) + c * z)
  }

  place(dt) {
    const { him, her } = this.poses
    for (const [doll, p] of [[this.him, him], [this.her, her]]) {
      this.toWorld(p.x, 0, p.z, doll.root.position)
      doll.root.rotation.y = p.yaw - this.angle
    }
    // Hands meet between the two shoulders.
    this.toWorld((him.x + her.x) / 2 + 0.12, 0.98 + (him.up + her.up) / 2, (him.z + her.z) / 2 + 0.1, hand)
    this.him.pose(him, 1, hand, dt, this.clock)
    this.her.pose(her, 0, hand, dt, this.clock + 1.7)
  }

  drawUmbrella() {
    const { umbrella: bone, him } = this
    const lower = him.arms[0][1]
    lower.updateWorldMatrix(true, false)
    handle.set(0, him.size.arm + 0.07, 0).applyMatrix4(lower.matrixWorld)
    const { him: a, her: b } = this.poses
    // It leans over both of them.
    this.toWorld((a.x + b.x) / 2, handle.y + POLE * 1.35, (a.z + b.z) / 2, goal)
    tilt.subVectors(goal, handle).normalize()
    bone.quaternion.setFromUnitVectors(UP, tilt)
    bone.position.copy(handle)
    const back = FALL.him - 0.2
    if (this.fallen >= back) return
    // In a fall it flies away, sails down like a parachute, and he catches it.
    const t = this.fallen
    const away = smooth(0.15, 0.5, t) * (1 - smooth(back - 0.5, back, t))
    const high = 3.4 * smooth(0.15, 1, t) * (1 - smooth(1.2, back, t)) + 1.3
    const swing = Math.sin(t * 2.4)
    this.toWorld(-0.6 + swing * 0.7, high, -0.6, goal)
    bone.position.lerp(goal, away)
    tilt.lerp(goal.set(swing * 0.45, 1, Math.cos(t * 2.4) * 0.25), away).normalize()
    bone.quaternion.setFromUnitVectors(UP, tilt)
    bone.rotateY(t * 2.2 * away)
  }

  drawHeart(size) {
    // It rises from the top of the umbrella.
    this.toWorld(0.1, 2.75 + size * 0.75 + 0.05 * Math.sin(this.clock * 3), 0, this.heart.position)
    this.heart.rotation.y = -this.angle + Math.PI / 2 + Math.sin(this.clock * 1.4) * 0.5
    this.heart.scale.setScalar(Math.max(1e-3, size * (1 + 0.12 * Math.sin(this.clock * 7))))
  }
}
