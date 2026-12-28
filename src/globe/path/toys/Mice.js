import * as THREE from 'three'
import { loadFigure } from '../../felt/figures/load.js'
import { dyesOf } from '../../felt/figures/material.js'
import { FeltPuppet } from '../../felt/heroes/FeltPuppet.js'
import { sender } from '../../felt/heroes/sender.js'
import { Joints } from '../../places/bones.js'
import { HAT, MOUSE_REST } from '../scenes/bones.js'

const { PI, abs, exp, min, sin, cos } = Math
const vec = (...p) => new THREE.Vector3(...p)
const mix = (a, b, k) => a + (b - a) * k
/** The colours of the picture, which the dyes replace. */
const [VEST, FELT, FUR] = ['#c9c2b6', '#cfc7ba', '#a39a94']

/** The four of them from the left of the player: `at` is the place along the shelf and `size` a factor, both for the model. The bass player stands behind the largest instrument. */
export const PLAYERS = [
  { plays: 'violin', hat: 'Beret', at: 1.36, size: 0.94, coat: '#b8323c', cap: '#3f5f94', fur: '#c4b5a2' },
  { plays: 'bass', hat: 'Bowler', at: 0.4, size: 1.08, coat: '#3f7a56', cap: '#54433c', fur: '#7d7470' },
  { plays: 'trumpet', hat: 'Bobble', at: -0.5, size: 0.98, coat: '#d8982e', cap: '#c03038', fur: '#b08a68' },
  { plays: 'drum', hat: 'Ribbon', at: -1.36, size: 0.9, coat: '#3f6f9a', cap: '#d8404c', fur: '#8f8d98' },
]
/** The hats are larger than in the model and stand higher, or the ears would hide them. */
const [HAT_SIZE, HIGHER] = [1.3, 0.025]
/** The violin is larger than in the model, because it is the smallest instrument. */
const VIOLIN = 1.4
/** The bulbs along the board behind them, see material.js. */
const BULBS = 2.4
const HATS = ['Beret', 'Bowler', 'Bobble', 'Ribbon']
const TOOLS = ['Violin', 'Bow', 'Bass', 'Trumpet', 'Drum', 'LStick', 'RStick']
/** A bone of size 0 has no normals. */
const NONE = new THREE.Matrix4().makeScale(1e-3, 1e-3, 1e-3)
/** The middle of a hand is this far from its wrist. */
const PALM = 0.045
/** Seconds in which they start or stop. */
const EASE = 0.25

/** A stroke is at 0 and at 1, and between them the hand is up. */
const lifted = (phase) => sin(PI * (((phase % 1) + 1) % 1)) ** 0.75
/** A frame at `at` with y along `way` and z close to `out`. */
function framed(at, way, out) {
  const y = way.clone().normalize()
  const z = out.clone().addScaledVector(y, -out.dot(y)).normalize()
  return new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z).setPosition(at)
}
const on = (matrix, ...p) => vec(...p).applyMatrix4(matrix)

/**
 * What each one does with the hands. `beats` counts the beats of the music, and `k` is 1 while it plays and 0 in a rest. `head` and `body` are the matrices of these bones,
 * as a change from the model. Returns the tools with their matrices and the places of both palms. All of it is in metres of the model.
 */
export const PLAYS = {
  /** One stroke of the bow on each beat. */
  violin({ beats, k, body }) {
    // The strings look at the audience, or only the thin edge of the violin would be seen.
    const way = vec(0.84, -0.12, 0.42)
    const violin = framed(vec(-0.015, 0.49, 0.155), way, vec(-0.05, 0.6, 0.8)).premultiply(body).scale(vec(VIOLIN, VIOLIN, VIOLIN))
    const stroke = 0.125 + 0.08 * k * sin(PI * beats)
    const over = on(violin, 0, 0.13, 0.063 + 0.025 * (1 - k))
    const [side, out] = [0, 2].map((axis) => vec().setFromMatrixColumn(violin, axis).normalize())
    // The strings look a little to its right side, where the bow is.
    const bow = framed(over.clone().addScaledVector(side, stroke), side.clone().negate().addScaledVector(out, 0.35 * (1 - k)), out)
    // The fingers move to another note every second beat.
    const note = 0.27 - 0.03 * k * abs(sin(beats * PI * 0.5))
    return { tools: { Violin: violin, Bow: bow }, palms: { L: on(violin, 0, note, -0.022), R: on(bow, 0, 0, -0.005) } }
  },
  /** One slow stroke for two beats. The other hand goes up and down the neck. */
  bass({ beats, k }) {
    const lean = 0.03 * k * sin(beats * PI * 0.5)
    const bass = framed(vec(0.25, 0.07, 0.31), vec(0.1 + lean, 1, -0.15), vec(-0.12, 0, 1))
    const stroke = 0.265 + 0.075 * k * sin(PI * 0.5 * beats)
    const over = on(bass, 0, 0.36, 0.122)
    const [side, out] = [0, 2].map((axis) => vec().setFromMatrixColumn(bass, axis))
    const bow = framed(over.addScaledVector(side, -stroke), side.clone().addScaledVector(out, 0.25 * (1 - k)), out)
    const grip = 0.61 + 0.035 * k * sin(beats * PI * 0.5 + 1)
    return { tools: { Bass: bass, Bow: bow }, palms: { L: on(bass, 0.01, grip, 0.0), R: on(bow, 0, 0, -0.005) } }
  },
  /** The bell goes up with each long note. */
  trumpet({ beats, k, head }) {
    const up = mix(-0.55, 0.12 + 0.12 * sin(beats * PI * 0.5), k)
    const at = on(head, 0, 0.607, 0.236).addScaledVector(vec(0, -0.06, 0), 1 - k)
    const trumpet = new THREE.Matrix4().makeRotationX(-up).setPosition(at)
    return { tools: { Trumpet: trumpet }, palms: { L: on(trumpet, 0.026, -0.035, 0.115), R: on(trumpet, -0.026, -0.02, 0.135) } }
  },
  /** The sticks take turns, two strokes for each beat. */
  drum({ beats, k, body }) {
    const drum = new THREE.Matrix4().makeRotationX(0.16).setPosition(0, 0.325, 0.375).premultiply(body)
    const out = { tools: { Drum: drum }, palms: {} }
    for (const [side, s, shift] of [['L', 1, 0.5], ['R', -1, 0]]) {
      const high = k * lifted(beats + shift) + 0.12 * (1 - k)
      const palm = on(body, s * 0.135, 0.43 + 0.06 * high, 0.25)
      const hit = on(drum, s * 0.045, 0.018 + 0.15 * high, 0.01)
      out.tools[`${side}Stick`] = framed(palm, hit.sub(palm), vec(0, 1, 0))
      out.palms[side] = palm
    }
    return out
  },
}
/** How each one moves with the music: [how far the body leans to the sides, how deep the head nods, beats for one time to both sides]. */
const SWING = { violin: [0.09, 0.05, 4], bass: [0.06, 0.09, 4], trumpet: [0.05, 0.03, 4], drum: [0.04, 0.11, 2] }

/** Sets the bones of one mouse. `bow` is 1 when it bows to the audience, `blink` 1 for shut eyes, and `turn` the turn of its head to somebody. Returns the places that its palms should reach. */
export function poseMouse(joints, { plays, hat }, { beats = 0, k = 0, bow = 0, blink = 0, turn = 0, time = 0, shelf = false }) {
  const { puppet, rest } = joints
  const [leans, nods, wide] = SWING[plays]
  const phase = (beats / wide) * 2 * PI
  const breath = 0.02 * sin(time * 2.3)
  const down = exp(-(((beats % 1) + 1) % 1) * 3)
  // The bow of the bass player is small, because the instrument stands before the belly.
  const bends = bow * (plays === 'bass' ? 0.16 : 0.5)
  joints.turn('Body', null, [bends + breath + 0.02 * k * down, 0.4 * leans * k * sin(phase), leans * k * sin(phase)])
  joints.turn('Head', 'Body', [0.35 * bends + nods * k * (down - 0.4), turn * (1 - 0.6 * k) + (plays === 'violin' ? 0.12 : 0), (plays === 'violin' ? -0.16 : 0) - 1.3 * leans * k * sin(phase)])
  const change = (name) => joints.at[name].clone().multiply(new THREE.Matrix4().makeTranslation(...rest[name].clone().negate().toArray()))
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    joints.turn(`${side}Lid`, 'Head', [1.45 * blink, 0, 0])
    // An ear goes back for a moment on each beat.
    joints.turn(`${side}Ear`, 'Head', [-0.2 * k * down - 0.1 * bow, 0, s * 0.06 * sin(time * 1.3 + s)])
  }
  // One foot beats the time.
  joints.turn('RFoot', null, [-0.35 * k * (1 - down), 0, 0])
  joints.turn('LFoot')
  // It goes to the side, because the board is close behind it.
  joints.turn('Tail0', 'Body', [-bends, 1.25 + 0.12 * sin(phase * 0.5 + time * 0.4), 0])
  joints.turn('Tail1', 'Tail0', [0, 0.2 * sin(time * 0.9), 0])
  joints.turn('Tail2', 'Tail1', [0.1 * sin(time * 1.7), 0, 0.3 * k * sin(phase) + 0.12 * sin(time * 1.1)])
  for (const name of HATS) {
    if (name !== hat) puppet.set(name, NONE)
    else joints.turn(name, 'Head', undefined, { size: Array(3).fill(HAT_SIZE), move: vec(...HAT).add(vec(0, HIGHER, 0)).sub(rest[name]).toArray() })
  }
  const { tools, palms } = PLAYS[plays]({ beats, k, body: change('Body'), head: change('Head') })
  for (const name of TOOLS) puppet.set(name, tools[name] ?? NONE)
  puppet.set('Shelf', shelf ? shelf : NONE)
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const pole = () => vec(s * 0.9, -0.75, -0.25)
    // The palm goes on in the direction of the forearm, which depends on the place of the wrist.
    const wrist = palms[side].clone()
    for (let i = 0; i < 4; i++) {
      joints.arm(side, 'Body', wrist, pole())
      const elbow = vec().setFromMatrixPosition(joints.at[`${side}Forearm`])
      wrist.copy(palms[side]).addScaledVector(vec().setFromMatrixPosition(joints.at[`${side}Hand`]).sub(elbow).normalize(), -PALM)
    }
    joints.arm(side, 'Body', wrist, pole())
  }
  return palms
}

/**
 * Four mice with instruments on a shelf below a window. They are 0.55 m high with their ears at size 1, and the shelf is 2.1 m long and 0.44 m deep, with a board behind them that is 0.8 m high.
 * Wait for `ready` before the first picture. All of them share one file and its picture.
 */
export class Mice {
  #time = 0
  #k = 0

  constructor(world, { size = 1 } = {}) {
    this.size = 0.55 * size
    this.group = new THREE.Group()
    this.group.scale.setScalar(this.size)
    this.group.visible = false
    let figure
    const load = (file) => (figure ??= loadFigure(file))
    this.mice = PLAYERS.map((player) => {
      const dyes = dyesOf({ coat: [VEST, player.coat], hat: [FELT, player.cap], fur: [FUR, player.fur] })
      // A puppet has the first of the four colours of each slot.
      const worn = dyes.map((_, i) => dyes[i % 4 ? i : i + 1])
      const puppet = new FeltPuppet(world.field, MOUSE_REST, { mouse: Object.keys(MOUSE_REST) }, { ball: [0.5, 1.6], spots: 0, dyes: worn, glow: { value: new THREE.Vector3(BULBS, 0, 0) }, load, prepare: sender(world) })
      puppet.group.position.x = player.at
      puppet.group.scale.setScalar(player.size)
      this.group.add(puppet.group)
      return { player, puppet, joints: new Joints(puppet, MOUSE_REST) }
    })
    world.scene.add(this.group)
    this.ready = Promise.all(this.mice.map(({ puppet }) => puppet.ready))
  }

  /**
   * [x, y, z] is the middle of the shelf at the height of its upper side, 0.22 m from the wall, and `heading` looks away from the wall. `beats` counts the beats of the music,
   * or is null in a rest. `bow` goes from 0 to 1 when they bow, `to` is the player { x, z }, and `far` is the distance to the player. Without `hasShelf` they stand on a real windowsill.
   */
  update(dt, { x, y, z, heading, beats = null, bow = 0, to = null, far = 0, hasShelf = true }) {
    this.#time += dt
    this.#k += ((beats === null ? 0 : 1) - this.#k) * min(1, dt / EASE)
    if (beats !== null) this.beats = beats
    this.group.position.set(x, y, z)
    this.group.rotation.y = heading
    this.group.visible = true
    this.mice.forEach(({ player, puppet, joints }, i) => {
      const time = this.#time + i * 1.7
      let turn = 0.2 * sin(time * 0.5)
      if (to) {
        const [mx, mz] = [x + cos(heading) * player.at * this.size, z - sin(heading) * player.at * this.size]
        const a = Math.atan2(to.x - mx, to.z - mz) - heading
        turn = Math.max(-0.7, min(0.7, Math.atan2(sin(a), cos(a))))
      }
      // The shelf hangs on the first mouse, so it needs no draw of its own.
      const shelf = hasShelf && i === 0 && new THREE.Matrix4().makeScale(2, 2, 2).premultiply(new THREE.Matrix4().makeScale(...Array(3).fill(1 / player.size))).setPosition(-player.at / player.size, 0, 0)
      poseMouse(joints, player, { beats: this.beats ?? 0, k: this.#k, bow, blink: time % 3.7 < 0.14 ? 1 : 0, turn, time, shelf })
      // They are small, so the simpler models are enough from nearer.
      puppet.show(far / min(1, this.size * 1.6))
    })
  }

  hide() {
    this.group.visible = false
  }
}
