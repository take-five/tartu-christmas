import * as THREE from 'three'
import { FeltPuppet } from '../../felt/heroes/FeltPuppet.js'
import { sender } from '../../felt/heroes/sender.js'
import { Joints } from '../../places/bones.js'
import { GINGER_REST } from '../scenes/bones.js'
import { Blend, soft } from './blend.js'

/** Metres on the ground for two steps of his run, for a man of size 1. The foot below him then stays at its place. */
export const STRIDE = 1.45
/** Seconds until he stands after he started to brake, and the metres that he slides in this time from a run of 1 metre in a second. */
export const [BRAKES, SLIDES] = [1.1, 0.42]
const { PI, abs, exp, max, min, sin, cos } = Math

/** The ends of his feet in the model. The lowest one is on the ground. */
const FEET = ['L', 'R'].flatMap((side) => [-0.036, 0, 0.036].map((z) => [`${side}Calf`, [side === 'L' ? 0.11 : -0.11, 0.008, z]]))

/**
 * His movements. Each one returns a pose of turns in radians: `lean` is ahead, `sway` to his left side and `twist` the turn of the body. `arms` and `legs` have the left
 * one first: an arm is [up, ahead, bend up], and a leg [ahead, bend of the knee]. `air` is the height of his feet above the ground in metres.
 * `now` is { steps, side }: the number of strides since the start, and 1 or -1 for the shoulder over which he looks.
 */
export const MOVES = {
  stands: (t) => ({
    lean: 0.02 * sin(t * 2.1), sway: 0.05 * sin(t * 1.7), twist: 0.05 * sin(t * 0.9), chest: 0.03 * sin(t * 4.2), head: [0.03 * sin(t * 2.1), 0.25 * sin(t * 0.7), -0.05 * sin(t * 1.7)],
    arms: [[-0.35 + 0.05 * sin(t * 4.2), 0.1, 0], [-0.35 + 0.05 * sin(t * 4.2), 0.1, 0]], legs: [[0, 0], [0, 0]], air: 0, oh: 0, brow: 0.004, scarf: 0.05 + 0.04 * sin(t * 1.9), flutter: 0.05 * sin(t * 2.6),
  }),
  /** He throws his knees up, and his arms are in the air. */
  runs: (t, { steps }) => {
    const a = steps * 2 * PI
    const [s, c] = [sin(a), cos(a)]
    return {
      lean: 0.2 + 0.05 * cos(2 * a), sway: 0.15 * c, twist: -0.22 * s, chest: 0.06 * sin(2 * a), head: [-0.12 + 0.08 * cos(2 * a), 0.2 * s, -0.12 * c],
      arms: [[0.75 + 0.3 * cos(2 * a), -0.75 * s, 0.35 + 0.3 * sin(2 * a)], [0.75 + 0.3 * cos(2 * a), 0.75 * s, 0.35 + 0.3 * sin(2 * a)]],
      legs: [[s, 0.1 + 1.25 * max(0, c)], [-s, 0.1 + 1.25 * max(0, -c)]],
      air: 0.085 * s * s, oh: 0, brow: 0.006, scarf: 1.05 + 0.18 * sin(2 * a), flutter: 0.45 * sin(2 * a - 1.2),
    }
  },
  /** He runs on, but he looks back over a shoulder and is afraid. */
  looks: (t, now) => {
    const run = MOVES.runs(t, now)
    const k = soft(t / 0.3)
    return { ...run, lean: run.lean - 0.14 * k, twist: run.twist + now.side * 0.3 * k, head: [-0.05 + 0.4 * run.head[0], now.side * (1.15 * k + 0.12 * sin(t * 9)), run.head[2]], oh: k, brow: 0.014, arms: run.arms.map(([up, ahead, bend]) => [up + 0.2, ahead * 0.6, bend]) }
  },
  /** He leans back on his heels, and his arms go around. After that he stands and breathes quickly. */
  stops: (t) => {
    const k = 1 - soft((t - 0.45) / (BRAKES - 0.45))
    const calm = 1 - k
    const pants = exp(-max(0, t - BRAKES) * 0.35) * calm
    const arm = (shift) => [0.55 * k + 0.75 * k * sin(t * 17 + shift) - 0.4 * calm, 0.9 * k * cos(t * 17 + shift) + 0.1, 0.2 * k]
    return {
      // He tips forward a little when he comes to a stand.
      lean: -0.42 * k + 0.2 * sin(PI * soft((t - 0.75) / 0.7)), sway: 0.08 * k * sin(t * 13), twist: 0.1 * k, chest: 0.1 * pants * sin(t * 11), head: [0.25 * k + 0.08 * pants * sin(t * 11), 0, 0],
      arms: [arm(0), arm(PI)], legs: [[0.75 * k, 0], [0.45 * k, 0]], air: 0, oh: max(k, 0.7 * pants), brow: 0.012 * k + 0.004, scarf: 0.05 - 0.35 * sin(PI * soft(t / 0.6)), flutter: 0.3 * k * sin(t * 12),
    }
  },
  /** He waves with his whole body, because nobody can catch him. */
  waves: (t) => ({
    lean: -0.05, sway: 0.14 * sin(t * 6), twist: 0, chest: 0, head: [-0.05, 0, 0.16 * sin(t * 6 + 0.6)],
    arms: [[0.75 + 0.2 * sin(t * 12), 0.15, 0.5 + 0.45 * sin(t * 12)], [-0.55, 0.2, -0.5]], legs: [[0, 0], [0, 0]], air: 0.05 * abs(sin(t * 6)), oh: 0, brow: 0.01, scarf: 0.1, flutter: 0.15 * sin(t * 6),
  }),
}

/** Sets his bones. `blink` is 1 for shut eyes. Returns how far his body has to go up, so that his lowest foot is `air` above the ground. */
export function poseGinger(joints, { lean, sway, twist, chest, head, arms, legs, air, oh, brow, scarf, flutter }, blink = 0) {
  joints.turn('Body', null, [lean, twist * 0.5, sway])
  joints.turn('Chest', 'Body', [chest, twist, -0.5 * sway])
  joints.turn('Head', 'Chest', head)
  joints.turn('Eyes', 'Head', undefined, { size: [1, 1 - 0.9 * blink, 1] })
  // The two mouths take turns. A bone of size 0 has no normals.
  joints.turn('Smile', 'Head', undefined, { size: Array(3).fill(max(0.01, 1 - 1.4 * oh)) })
  joints.turn('Oh', 'Head', undefined, { size: Array(3).fill(max(0.01, 1.4 * oh - 0.4)) })
  for (const [i, side, s] of [[0, 'L', 1], [1, 'R', -1]]) {
    const [up, ahead, bend] = arms[i]
    joints.turn(`${side}UpperArm`, 'Chest', [0, -s * ahead, s * up])
    joints.turn(`${side}Forearm`, `${side}UpperArm`, [0, -s * 0.4 * ahead, s * bend])
    joints.turn(`${side}Thigh`, 'Body', [-legs[i][0], 0, 0])
    joints.turn(`${side}Calf`, `${side}Thigh`, [legs[i][1], 0, 0])
    joints.turn(`${side}Brow`, 'Head', undefined, { move: [0, brow, 0] })
  }
  joints.turn('Scarf0', 'Chest', [scarf, 0, 0.3 * flutter])
  joints.turn('Scarf1', 'Scarf0', [0.4 * scarf + flutter, 0, 0])
  return air - min(...FEET.map(([bone, p]) => joints.point(bone, p).y))
}

/** The gingerbread man of tools/globe/figures/ginger.py, who is 0.75 m high at size 1. Wait for `ready` before the first picture. */
export class GingerMan {
  steps = 0
  #time = 0

  constructor(world, { size = 1 } = {}) {
    Object.assign(this, { size, blend: new Blend(MOVES, 'stands') })
    this.puppet = new FeltPuppet(world.field, GINGER_REST, { ginger: Object.keys(GINGER_REST) }, { ball: [0.4, 0.75], prepare: sender(world) })
    this.joints = new Joints(this.puppet, GINGER_REST)
    this.group = this.puppet.group
    this.group.scale.setScalar(size)
    this.group.visible = false
    this.puppet.shade.setMatrixAt(0, new THREE.Matrix4().makeScale(0.42, 1, 0.42).setPosition(0, 0.03, 0))
    world.scene.add(this.group)
    this.ready = this.puppet.ready
  }

  /** `does` is a name of MOVES, `y` the ground, `moved` the metres since the last call, `side` the shoulder over which he looks, and `far` the distance to the player. */
  update(dt, { does, x, y, z, heading, moved = 0, side = 1, far = 0 }) {
    const { group, puppet, size } = this
    this.steps += moved / (STRIDE * size)
    this.#time += dt
    const blink = this.#time % 3.3 < 0.13 ? 1 : 0
    const up = poseGinger(this.joints, this.blend.play(does, dt, { steps: this.steps, side }), blink)
    // The shadow stays on the ground.
    puppet.shade.position.y = -up
    group.position.set(x, y + up * size, z)
    group.rotation.y = heading
    puppet.show(far / size)
  }

  hide() {
    this.group.visible = false
  }
}
