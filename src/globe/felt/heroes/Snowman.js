import * as THREE from 'three'
import { clearInTiles } from '../../../people/obstacles.js'
import { place } from '../../../square/layout.js'
import { SNOWMAN } from '../../square/plan.js'
import { elbowOf } from '../limb.js'
import { FeltPuppet } from './FeltPuppet.js'
import { Manners, lookAt } from './watch.js'

/** Beyond this distance he stands still. */
const ACTIVE = 40
/** Seconds between two looks for walls and booths before him. */
const LOOKS = 0.2
/** Seconds after he wakes up in which he blinks: from, to. */
const BLINKS = [[0.25, 0.5], [0.75, 0.9], [1, 1.15]]
/** Seconds in which he turns his head by most of the way. */
const SLOW = 0.35
const vec = (...p) => new THREE.Vector3(...p)
const { sin, cos } = Math

/** The height of the middle of his head, in metres. */
const EYES = 1.565
const SHOULDER = [0.36, 1.13, 0.02]
const [ARM, FORE] = [0.4, 0.42]

/** The places of his bones in the model of tools/globe/figures/snowman.py. */
export const REST = {
  Base: vec(0, 0, 0), Torso: vec(0, 0.75, 0), Head: vec(-0.01, 1.35, 0), Hat: vec(-0.02, 1.725, 0), Eyes: vec(-0.02, 1.6, 0.27),
  LUpper: vec(...SHOULDER), LFore: vec(SHOULDER[0] + ARM, SHOULDER[1], 0.02), RUpper: vec(-SHOULDER[0], ...SHOULDER.slice(1)), RFore: vec(-SHOULDER[0] - ARM, SHOULDER[1], 0.02),
}

const ease = (dt, seconds) => 1 - Math.exp(-dt / seconds)

/** A snowman on the square. He watches the player as long as nothing is between them, and lifts his hat for somebody who comes near. */
export class Snowman {
  manners = new Manners()
  turn = 0
  nod = 0
  clock = 0
  pause = 0
  wanted = null
  /** Seconds since he woke up. */
  awake = Infinity

  /** `lists(x, z)` returns the obstacles around a place. */
  constructor({ scene, field, city, lists, prepare }) {
    const [x, z] = place(SNOWMAN.u, SNOWMAN.v)
    const [tx, tz] = place(...SNOWMAN.to)
    const y = city.terrain.ground(x, z)
    this.at = [x, y + EYES, z]
    this.heading = Math.atan2(tx - x, tz - z)
    this.isOpen = clearInTiles(city, lists, 0.02)
    this.puppet = new FeltPuppet(field, REST, { snowman: Object.keys(REST) }, { ball: [1.1, 1.6], prepare })
    const { group, shade } = this.puppet
    group.position.set(x, y - 0.05, z)
    group.rotation.y = this.heading
    shade.setMatrixAt(0, new THREE.Matrix4().makeScale(1.5, 1, 1.5).setPosition(0, 0.075, 0))
    scene.add(group)
    this.colliders = [{ x, z, r: 0.58, y0: y - 1, y1: y + 2 }]
    this.#pose()
  }

  /** He blinks before he looks around. */
  wakeUp() {
    this.awake = 0
  }

  update(dt, player) {
    const far = Math.hypot(player.x - this.at[0], player.z - this.at[2])
    this.puppet.show(far)
    if (far > ACTIVE) return
    this.clock += dt
    this.awake += dt
    this.pause -= dt
    if (this.pause < 0) {
      this.pause = LOOKS
      this.wanted = lookAt(this, [player.x, player.y ?? this.at[1], player.z], this.isOpen)
    }
    this.manners.update(dt, far, this.wanted !== null)
    // Without somebody to watch he looks around the square, slowly.
    const idle = 0.35 * sin(this.clock * 0.31) + 0.15 * sin(this.clock * 0.83)
    this.turn += ((this.wanted ?? idle) - this.turn) * ease(dt, this.wanted === null ? SLOW * 3 : SLOW)
    const up = this.wanted === null ? 0 : Math.max(-0.3, Math.min(0.3, Math.atan2((player.y ?? this.at[1]) - this.at[1], Math.max(0.8, far))))
    this.nod += (-up - this.nod) * ease(dt, SLOW)
    this.#pose()
  }

  #pose() {
    const { puppet, turn, nod, clock, awake, manners } = this
    poseSnowman(puppet, { turn, nod, clock, awake, ...manners.pose })
  }
}

/** `turn` and `nod` are those of his head, `lift` and `hand` are for his hat, and `awake` counts the seconds since he woke up. */
export function poseSnowman(puppet, { turn = 0, nod = 0, clock = 0, hand = 0, lift = 0, bow = 0, awake = Infinity }) {
  const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12 * bow, 0.16 * turn, 0.02 * sin(clock * 1.1)))
  const torso = lean.clone().setPosition(REST.Torso)
  puppet.set('Torso', torso)
  const onTorso = (name) => torso.clone().multiply(new THREE.Matrix4().makeTranslation(...REST[name].clone().sub(REST.Torso).toArray()))
  const head = onTorso('Head').multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(nod + 0.2 * bow, turn * 0.86, 0.09 * sin(clock * 0.7) + 0.08 * lift, 'YXZ')))
  puppet.set('Head', head)
  const shut = Math.max(0, ...BLINKS.map(([from, to]) => sin(Math.PI * Math.max(0, Math.min(1, (awake - from) / (to - from))))))
  puppet.set('Eyes', head.clone().multiply(new THREE.Matrix4().makeScale(1, 1 - 0.9 * shut, 1).setPosition(REST.Eyes.clone().sub(REST.Head))))
  // The brim is where the fingers take the hat, on his right side.
  const onHead = (p) => p.clone().sub(REST.Head).applyMatrix4(head)
  const off = vec(-0.16, 0.24, 0.05).multiplyScalar(lift)
  const hat = head.clone().multiply(new THREE.Matrix4().makeRotationZ(0.35 * lift).setPosition(REST.Hat.clone().sub(REST.Head).add(off)))
  puppet.set('Hat', hat)
  const brim = onHead(REST.Hat.clone().add(vec(-0.34, -0.06, 0.06)).add(off))

  const swing = 0.05 * sin(clock * 1.3)
  const rest = { L: vec(0.86, 1.36 + swing, 0.22), R: vec(-0.88, 1.02 - swing, 0.2) }
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const shoulder = vec().setFromMatrixPosition(onTorso(`${side}Upper`))
    const goal = rest[side].clone().sub(REST.Torso).applyMatrix4(torso)
    if (s < 0) goal.lerp(brim, hand)
    const elbow = elbowOf(shoulder, goal, ARM, FORE, vec(s * 0.5, -0.6, 0.45))
    const straight = vec(s, 0, 0)
    const bone = (from, to) => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(straight, to.clone().sub(from).normalize())).setPosition(from)
    puppet.set(`${side}Upper`, bone(shoulder, elbow))
    puppet.set(`${side}Fore`, bone(elbow, goal))
  }
}
