import * as THREE from 'three'
import { Snowballs } from '../path/Snowballs.js'
import { DEVIL } from '../wake/districts.js'
import { Toy } from './Toy.js'

const [RED, DEEP, BLACK, HORN, YELLOW, WHITE, PINK] = ['#c22e2c', '#8e1f28', '#2a1c22', '#e8cf9a', '#f0c040', '#f4efe2', '#e58a86']
/** Seconds after the press until it opens its eyes and until its first ball, and between two balls. */
const [WAKES, FIRST, AGAIN] = [0.4, 1.7, 2.3]
/** The share of a throw in which the arm goes back, and its length in seconds. */
const [BACK, THROW] = [0.45, 0.8]
const SIZE = 1.75
const soft = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

/** A round devil of red felt with a yellow scarf. It is about 1.5 m high without its horns. */
function body() {
  const toy = new Toy()
  toy.lathe([[0, 0], [0.4, 0.02], [0.52, 0.2], [0.52, 0.48], [0.4, 0.82], [0.26, 0.98], [0, 1]], RED)
  toy.ball([0, 0.42, 0.2], [0.36, 0.34, 0.36], PINK)
  toy.ball([0, 1.22, 0], [0.42, 0.37, 0.38], RED)
  for (const k of [-1, 1]) {
    toy.ball([k * 0.24, 0.08, 0.34], [0.17, 0.12, 0.26], BLACK)
    toy.tube([[k * 0.2, 1.5, 0], [k * 0.33, 1.68, 0.02], [k * 0.3, 1.86, 0.05]], 0.07, HORN)
    toy.ball([k * 0.3, 1.89, 0.055], [0.05, 0.07, 0.05], HORN)
    toy.ball([k * 0.44, 1.26, -0.02], [0.13, 0.08, 0.05], DEEP, [0, 0, k * 0.5])
    // Brows like two black leaves, higher outside.
    toy.ball([k * 0.17, 1.42, 0.33], [0.12, 0.032, 0.03], BLACK, [0, 0, k * 0.45])
    toy.ball([k * 0.27, 1.12, 0.3], [0.07, 0.05, 0.03], PINK)
  }
  toy.ball([0, 1.2, 0.38], [0.085, 0.075, 0.08], DEEP)
  toy.tube([[-0.2, 1.1, 0.33], [-0.1, 1.04, 0.365], [0, 1.02, 0.375], [0.1, 1.04, 0.365], [0.2, 1.1, 0.33]], 0.018, BLACK, 12)
  for (const k of [-1, 1]) toy.lathe([[0.035, 0], [0, -0.075]], WHITE, [k * 0.09, 1.045, 0.36], [0, 0, 0], 8)
  toy.tube([[0, 0.3, -0.45], [0.25, 0.2, -0.75], [0.55, 0.45, -0.85], [0.6, 0.85, -0.75]], 0.05, RED, 20)
  toy.lathe([[0, 0.3], [0.13, 0.05], [0.05, 0.02], [0, 0]], BLACK, [0.6, 0.85, -0.75], [0, 0, 0], 4)
  // Its scarf, with the ends behind.
  toy.add(new THREE.TorusGeometry(0.31, 0.085, 10, 24), YELLOW, [0, 0.96, 0], [Math.PI / 2, 0, 0])
  toy.tube([[-0.2, 0.95, -0.25], [-0.3, 0.7, -0.45], [-0.34, 0.45, -0.5]], 0.07, YELLOW)
  // The left arm rests on the belly.
  toy.tube([[0.4, 0.82, 0], [0.56, 0.6, 0.15], [0.36, 0.45, 0.42]], 0.09, RED)
  return toy.ball([0.33, 0.44, 0.44], 0.11, BLACK)
}

function arm() {
  const toy = new Toy()
  toy.tube([[0, 0, 0], [-0.12, -0.18, 0.05], [-0.12, -0.42, 0.12]], 0.09, RED)
  return toy.ball([-0.12, -0.46, 0.14], 0.12, BLACK)
}

const eyes = () => {
  const toy = new Toy()
  for (const k of [-1, 1]) toy.ball([k * 0.16, 0, 0], [0.085, 0.095, 0.04], WHITE).ball([k * 0.145, -0.01, 0.035], [0.038, 0.048, 0.02], BLACK)
  return toy
}

/** The devil sleeps on the railing of Devil's Bridge. It wakes and throws snowballs at the angel. */
export function devilsBridge({ city, materials, wake }, angel) {
  const { terrain: { walk } } = city
  const high = walk(...DEVIL, 40)
  const [fx, fz] = [-378, 112.5]
  const foot = { x: fx, y: walk(fx, fz, 27), z: fz }
  const facing = Math.atan2(fx - DEVIL[0], fz - DEVIL[1])
  const group = new THREE.Group()
  const [right, open] = [arm().mesh(materials.fabric), eyes().mesh(materials.paint)]
  right.position.set(-0.4, 0.84, 0)
  open.position.set(0, 1.29, 0.335)
  group.add(body().mesh(materials.fabric), right, open)
  group.scale.setScalar(SIZE)
  const balls = new Snowballs(materials.paint, { large: 1.7 })
  /** Seconds until the next throw, since the start of the last one, and since it woke. */
  let [next, swings, clock] = [FIRST, 9, 0]
  let hasBall = false
  const hand = new THREE.Vector3()
  return {
    foot,
    look: [DEVIL[0] + 2, high + 0.6, DEVIL[1] - 2],
    meshes: [group, balls.mesh],
    update({ since, isAwake, time, dt, isCalm }) {
      const wakes = isAwake ? (since === null ? 1 : soft((since - WAKES) / 0.4)) : 0
      if (!isAwake) {
        if (clock) balls.rest()
        ;[next, swings, clock, hasBall, angel.dodge] = [FIRST, 9, 0, false, 0]
      } else {
        next -= dt
        swings += dt
        clock += dt
      }
      const isNear = angel.at.distanceTo(group.position) < 32
      if (next < 0 && isNear) [next, swings, hasBall] = [AGAIN + 0.6 * Math.sin(clock * 3), 0, true]
      const t = Math.min(1, swings / THROW)
      if (hasBall && t > 0.62) {
        hasBall = false
        right.localToWorld(hand.set(-0.12, -0.46, 0.14))
        const to = { x: angel.at.x, y: angel.at.y + 1.2, z: angel.at.z }
        balls.throw(hand, to, (x, z) => walk(x, z, 30), (p) => Math.hypot(p.x - angel.at.x, p.y - angel.at.y - 1.2, p.z - angel.at.z) < 0.7)
        angel.dodge = Math.sin(clock * 5) > 0 ? 1 : -1
        wake.tell('sound', { name: Math.sin(clock) > 0.2 ? 'giggle' : 'swish', x: DEVIL[0], y: high + 1, z: DEVIL[1], gain: 0.7 })
      }
      angel.dodge *= Math.exp(-dt * 0.9)
      for (const at of balls.update(dt)) wake.tell('sound', { name: 'puff', ...at, gain: 0.8 })
      // The arm goes over the head to the back, and then quickly to the front.
      const swing = t >= 1 ? 0 : t < BACK ? -2.9 * soft(t / BACK) : t < 0.7 ? -2.9 + 2.2 * soft((t - BACK) / 0.2) : -0.7 * (1 - soft((t - 0.7) / 0.3))
      const breath = 0.02 * Math.sin(time * 1.6)
      const hop = isCalm ? 0 : wakes * 0.12 * Math.abs(Math.sin(time * 3.1)) * (t < 1 ? 0.3 : 1)
      const to = Math.atan2(angel.at.x - DEVIL[0], angel.at.z - DEVIL[1])
      const turn = isNear ? Math.atan2(Math.sin(to - facing), Math.cos(to - facing)) * wakes : 0
      group.position.set(DEVIL[0], high + 0.95 + hop, DEVIL[1])
      group.rotation.set((1 - wakes) * 0.42, facing + turn, (1 - wakes) * 0.12 + 0.05 * wakes * Math.sin(time * 3.1), 'YXZ')
      group.scale.set(SIZE * (1 - breath), SIZE * (1 + breath), SIZE)
      right.rotation.set(swing, 0, t < 1 ? -0.35 : 0)
      const blink = time % 4.3 < 0.12 ? 0.1 : 1
      open.scale.y = Math.max(0.08, wakes * blink)
    },
  }
}
