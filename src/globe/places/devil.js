import * as THREE from 'three'
import { FeltPuppet } from '../felt/heroes/FeltPuppet.js'
import { Snowballs } from '../path/Snowballs.js'
import { DEVIL } from '../wake/districts.js'
import { CHEST, RAILING } from './angel.js'
import { DEVIL_REST, Joints, TAIL } from './bones.js'

/** Seconds after the press until it opens its eyes and until its first ball, and between two balls. */
const [WAKES, FIRST, AGAIN] = [0.4, 1.7, 2.3]
/** The share of a throw in which the arm goes back, and its length in seconds. */
const [BACK, THROW] = [0.45, 0.8]
/** His size, because the player sees him from the street far below. The model is 1.5 m high with its horns. */
const SIZE = 3.6
const soft = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

/** Where the right hand is during a throw: [share of the throw, place in the model]. It goes over the head to the back, and then quickly to the front. */
const SWING = [[0, [-0.4, 0.42, 0.2]], [0.22, [-0.52, 0.85, 0.05]], [BACK, [-0.36, 1.0, -0.3]], [0.62, [-0.38, 1.05, 0.2]], [0.75, [-0.2, 0.6, 0.42]], [1, [-0.4, 0.42, 0.2]]].map(([t, at]) => [t, new THREE.Vector3(...at)])
/** The middle of the ball in his paw, in the model. */
const IN_PAW = [-0.69, 0.635, 0]
/** How far a lid turns until it covers the eye, in radians. */
const SHUT = 1.5

function swingAt(t, target = new THREE.Vector3()) {
  const next = SWING.findIndex(([end]) => t <= end)
  if (next < 1) return target.copy(SWING.at(next)[1])
  const [[from, a], [to, b]] = [SWING[next - 1], SWING[next]]
  return target.lerpVectors(a, b, soft((t - from) / (to - from)))
}

/**
 * `wakes` goes from 0 to 1, and `swing` is the share of a throw. With `hasBall` a snowball lies in the right paw.
 * Asleep he holds his belly. Awake he has one hand on his hip, lifts his brows and wags his tail.
 */
export function poseDevil(joints, { wakes, swing, hasBall, time }) {
  const sleep = 1 - wakes
  const [throws, wag] = [swing < 1 ? Math.sin(Math.PI * swing) : 0, Math.sin(time * 3.1)]
  const aims = swing < BACK ? soft(swing / BACK) : swing < 1 ? 1 - 2 * soft((swing - BACK) / 0.25) * (1 - soft((swing - 0.7) / 0.3)) : 0
  joints.turn('Body', null, [-0.1 * aims, 0.3 * aims * wakes, 0.03 * wag * wakes])
  // He giggles, and then his head shakes.
  const giggle = swing >= 1 ? wakes * Math.max(0, Math.sin(time * 1.3)) : 0
  joints.turn('Head', 'Body', [0.3 * sleep + 0.05 * giggle * Math.sin(time * 19), -0.3 * aims * wakes, 0.2 * sleep + 0.09 * wag * wakes])
  const lid = Math.max(sleep, time % 4.3 < 0.13 ? 1 : 0, 0.3 * giggle)
  const breath = 0.012 * Math.sin(time * 1.6)
  for (const [side, k] of [['L', 1], ['R', -1]]) {
    joints.turn(`${side}Foot`, null, [0, 0, 0])
    joints.turn(`${side}Lid`, 'Head', [SHUT * lid - 0.1 * throws, 0, 0])
    joints.turn(`${side}Brow`, 'Head', undefined, { move: [0, 0.018 * throws + wakes * 0.013 * Math.max(0, Math.sin(time * 2.1 + k)) - 0.012 * sleep, 0] })
  }
  const belly = (k) => new THREE.Vector3(k * 0.17, 0.5 + breath, 0.42)
  const hip = new THREE.Vector3(0.42, 0.43 + 0.02 * wag, 0.12)
  joints.arm('L', 'Body', joints.point('Body', belly(1).lerp(hip, wakes)), new THREE.Vector3(1, 0.1, -0.7))
  joints.arm('R', 'Body', joints.point('Body', belly(-1).lerp(swingAt(swing), wakes)), new THREE.Vector3(-1, -0.4 + 0.8 * throws, -0.5))
  const size = hasBall ? 1 : 0.001
  joints.turn('Ball', null, undefined, { size: [size, size, size], move: joints.point('RHand', IN_PAW).toArray() })
  for (let k = 0; k < TAIL; k++) joints.turn(`Tail${k}`, k ? `Tail${k - 1}` : 'Body', [0.05 * sleep, wakes * 0.16 * Math.sin(time * 3.4 - k * 0.8), wakes * 0.13 * Math.sin(time * 2.7 - k * 0.9) - 0.22 * sleep])
}

/** The devil sleeps on the railing of Devil's Bridge. It wakes and throws snowballs at the angel. */
export function devilsBridge({ city, field, materials, wake, prepare }, angel) {
  const { terrain: { walk } } = city
  const high = walk(...DEVIL, 40)
  const [fx, fz] = [-378, 112.5]
  const foot = { x: fx, y: walk(fx, fz, 27), z: fz }
  const facing = Math.atan2(fx - DEVIL[0], fz - DEVIL[1])
  const puppet = new FeltPuppet(field, DEVIL_REST, { devil: Object.keys(DEVIL_REST) }, { ball: [0.75, 1.1], spots: 0, prepare })
  const { group } = puppet
  const joints = new Joints(puppet, DEVIL_REST)
  // A throw needs the place of the paw, also when the player is too far away to see him.
  poseDevil(joints, { wakes: 0, swing: 1, hasBall: false, time: 0 })
  const patch = { x: -375, y: walk(-375, 121, 27), z: 121 }
  const balls = new Snowballs(materials.paint, { large: 1.7 })
  /** Seconds until the next throw, since the start of the last one, and since it woke. */
  let [next, swings, clock] = [FIRST, 9, 0]
  let hasBall = false
  const hand = new THREE.Vector3()
  return {
    foot,
    look: [DEVIL[0] + 2, high + 0.9, DEVIL[1] - 2],
    puppet,
    meshes: [group, balls.mesh],
    update({ since, isAwake, time, dt, isCalm, player }) {
      const wakes = isAwake ? (since === null ? 1 : soft((since - WAKES) / 0.4)) : 0
      if (!isAwake) {
        if (clock) balls.rest()
        ;[next, swings, clock, hasBall, angel.dodge] = [FIRST, 9, 0, false, 0]
      } else {
        next -= dt
        swings += dt
        clock += dt
      }
      // The places wake in any order. Without the angel he throws at the snow beside the way.
      const isNear = angel.at.distanceTo(group.position) < 32
      const goal = isNear ? { x: angel.at.x, y: angel.at.y + CHEST, z: angel.at.z } : patch
      if (next < 0) [next, swings, hasBall] = [AGAIN + 0.6 * Math.sin(clock * 3), 0, true]
      const t = Math.min(1, swings / THROW)
      if (hasBall && t > 0.62) {
        hasBall = false
        group.localToWorld(hand.setFromMatrixPosition(joints.at.Ball))
        balls.throw(hand, goal, (x, z) => walk(x, z, 30), (p) => isNear && Math.hypot(p.x - goal.x, p.y - goal.y, p.z - goal.z) < 0.9)
        if (isNear) angel.dodge = Math.sin(clock * 5) > 0 ? 1 : -1
        wake.tell('sound', { name: Math.sin(clock) > 0.2 ? 'giggle' : 'swish', x: DEVIL[0], y: high + 1, z: DEVIL[1], gain: 0.7 })
      }
      angel.dodge *= Math.exp(-dt * 0.9)
      for (const at of balls.update(dt)) wake.tell('sound', { name: 'puff', ...at, gain: 0.8 })
      const breath = 0.02 * Math.sin(time * 1.6)
      const hop = isCalm ? 0 : wakes * 0.12 * Math.abs(Math.sin(time * 3.1)) * (t < 1 ? 0.3 : 1)
      const to = Math.atan2(goal.x - DEVIL[0], goal.z - DEVIL[1])
      const turn = Math.atan2(Math.sin(to - facing), Math.cos(to - facing)) * wakes
      group.position.set(DEVIL[0], high + RAILING + hop, DEVIL[1])
      group.rotation.set((1 - wakes) * 0.12, facing + turn, (1 - wakes) * 0.12 + 0.05 * wakes * Math.sin(time * 3.1), 'YXZ')
      group.scale.set(SIZE * (1 - breath), SIZE * (1 + breath), SIZE)
      puppet.show(Math.hypot(player.x - DEVIL[0], player.z - DEVIL[1]) / SIZE)
      if (group.visible) poseDevil(joints, { wakes, swing: t, hasBall, time })
    },
  }
}
