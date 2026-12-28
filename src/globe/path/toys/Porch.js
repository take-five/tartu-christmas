import * as THREE from 'three'
import { FeltPuppet } from '../../felt/heroes/FeltPuppet.js'
import { sender } from '../../felt/heroes/sender.js'
import { palmOf, strained } from '../../felt/playing.js'
import { Joints } from '../../places/bones.js'
import { MeshBuilder, rgb } from '../../../geo/MeshBuilder.js'
import { boneMatrix, placeOf } from '../../../people/gear/bone.js'
import { act } from '../figures.js'
import { PORCH_REST } from '../scenes/bones.js'
import { soft } from './blend.js'

const { PI, abs, exp, max, min, sin, cos } = Math
/** The model has half the size of the porch. */
const SIZE = 2
/** The porch is 1.9 m wide and 3.1 m high. The wall is behind it, and these are the metres from the wall to the front of its roof and to the middle of the bear between the posts. */
export const [DEEP, INSIDE] = [0.94, 0.62]
/** The height of the mat between the posts. */
const STEP = 0.1
/** His width between the posts. His belly is 1.13 m wide, and the opening is 1.04 m. */
const SQUEEZED = 0.9
/** How far he flies when he comes out, in metres, and the seconds until he stands. */
export const [FLIES, LANDS] = [1.1, 0.62]
/** Metres from the bear in the porch to each helper at the rope, and the seconds until a helper lies on the snow and until it stands again. */
export const PULLERS = [1.85, 3, 4.15]
const [FALLS, RISES, STANDS] = [0.45, 2.1, 2.9]
/** The clips are one second long. A stage plays its clip faster or slower. */
const RATES = { held: 0.45, wriggle: 1.25, push: 0.7, pop: 1.1 }

/** The place of the bear from the porch as numbers: metres `ahead` and `up`, the lean `pitch` and `roll`, `width` as a factor, and `push`, the force on the posts from 0 to 1. */
export function stuckAt(stage, t, phase) {
  const inside = { ahead: 0, up: STEP, pitch: 0, roll: 0, width: SQUEEZED, push: 0.12 }
  if (stage === 'wriggle') return { ...inside, roll: 0.05 * sin(2 * PI * phase), push: 0.25 + 0.3 * abs(sin(2 * PI * phase)) }
  if (stage === 'push') return { ...inside, ahead: 0.07 * strained(phase), pitch: 0.06 * strained(phase), push: 0.2 + 0.8 * strained(phase) }
  if (stage !== 'pop') return inside
  const k = min(1, t / LANDS)
  // He becomes thin in the opening and wide when he lands.
  const lands = max(0, t - LANDS)
  const shakes = exp(-lands * 4) * sin(lands * 20) * (lands > 0)
  return { ahead: FLIES * (1 - (1 - k) ** 1.6), up: STEP * (1 - k) + 0.28 * sin(PI * k), pitch: 0.3 * sin(PI * k) + 0.07 * shakes, roll: 0.05 * shakes, width: 1 - (1 - SQUEEZED) * (1 - soft((k - 0.2) / 0.4)) + 0.08 * shakes, push: max(0, 1 - t / 0.12) }
}

/** Moves the bear, a figure of path/figures.js with the character m3. `place` is { x, z, heading, ground(x, z) } of the porch at the wall. Give each `stage` its own clock `t`. */
export function stuckBear(bear, stage, t, dt, { x, z, heading, ground }) {
  act(bear, `play-${stage}`, dt * RATES[stage])
  const at = stuckAt(stage, t, bear.motion.time)
  const far = INSIDE + at.ahead
  Object.assign(bear, { x: x + sin(heading) * far, z: z + cos(heading) * far, heading, speed: 0, pitch: at.pitch, roll: at.roll, width: at.width })
  bear.y = ground(bear.x, bear.z)
  bear.lift = at.up
  return at
}

/** The lean of a helper at the rope as numbers, for the stages of the bear. */
export function pullerAt(stage, t, phase) {
  if (stage === 'push') return { back: 0.06 * strained(phase), up: 0, pitch: -0.12 - 0.24 * strained(phase) }
  if (stage !== 'pop') return { back: 0, up: 0, pitch: -0.1 }
  // The rope is loose, so they fall on their backs, lie there for a moment and stand up.
  const down = t < FALLS ? max(0, t / FALLS) ** 1.7 : 1 - soft((t - RISES) / (STANDS - RISES))
  const jumps = 0.05 * exp(-max(0, t - FALLS) * 6) * abs(sin((t - FALLS) * 14)) * (t > FALLS)
  return { back: 0.12 * soft(t / FALLS), up: 0.24 * down + jumps, pitch: -0.1 * (1 - soft(t / FALLS)) - 1.42 * down }
}

/** Moves helper `k`, who looks at the bear. It is a figure with the character c8, because m7 has fewer clips. All of them pull with the bear, whose clip is at `phase`. */
export function puller(helper, k, stage, t, dt, phase, { x, z, heading, ground }) {
  const clip = stage === 'pop' && t > RISES ? 'idle' : 'play-heave'
  act(helper, clip, dt)
  // In a rest the force is small, and in a push it is that of the bear.
  if (clip === 'play-heave') helper.motion.time = stage === 'push' ? phase : 0.12 + 0.06 * sin(t * 2 + k)
  const at = pullerAt(stage, t - (stage === 'pop' ? k * 0.07 : 0), phase)
  const far = INSIDE + PULLERS[k] + at.back
  Object.assign(helper, { x: x + sin(heading) * far, z: z + cos(heading) * far, heading: heading + PI, speed: 0, pitch: at.pitch, lift: at.up })
  helper.y = ground(helper.x, helper.z)
}

/** The porch of tools/globe/figures/porch.py before the wall of a house. Wait for `ready` before the first picture. */
export class Porch {
  heap = 1
  #time = 0
  #falls = null

  constructor(world) {
    this.glow = { value: new THREE.Vector3(2.6, 0.55, 0) }
    this.puppet = new FeltPuppet(world.field, PORCH_REST, { porch: Object.keys(PORCH_REST) }, { ball: [0.75, 1.1], spots: 0, glow: this.glow, prepare: sender(world) })
    this.joints = new Joints(this.puppet, PORCH_REST)
    this.group = this.puppet.group
    this.group.scale.setScalar(SIZE)
    this.group.visible = false
    world.scene.add(this.group)
    this.ready = this.puppet.ready
  }

  /** The obstacles for the player: the two sides, and the bear between them. */
  colliders({ x, y, z, heading }) {
    return [-0.6, 0, 0.6].map((s) => ({ x: x + cos(heading) * s + sin(heading) * 0.45, z: z - sin(heading) * s + cos(heading) * 0.45, r: 0.45, y0: y - 1, y1: y + 2.9 }))
  }

  /** The heap of snow falls from the roof. */
  drop() {
    this.#falls = 0
  }

  /** The heap is on the roof again. */
  reset() {
    this.#falls = null
  }

  /** New snow comes down on the empty roof. `share` is the part of the heap from 0 to 1. */
  grow(share) {
    this.#falls = null
    this.heap = share
  }

  /** `x, y, z` is the ground at the wall, and `heading` looks away from it. `push` is the force on the posts, from stuckBear(). */
  update(dt, { x, y, z, heading, push = 0, far = 0 }) {
    this.#time += dt
    if (this.#falls !== null) this.#falls += dt
    posePorch(this.joints, { push, time: this.#time, falls: this.#falls, heap: this.heap })
    this.group.position.set(x, y, z)
    this.group.rotation.y = heading
    this.puppet.show(far / 1.5)
  }

  hide() {
    this.group.visible = false
  }
}

/** `falls` are the seconds since the heap of snow left the roof, or null, and `heap` is the size of the heap from 0 to 1. */
export function posePorch(joints, { push, time, falls, heap = 1 }) {
  joints.turn('Frame')
  const trembles = push * push * sin(time * 47)
  joints.turn('Roof', null, [-0.02 * push, 0, 0.012 * trembles], { move: [0, 0.018 * push, 0] })
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    joints.turn(`${side}Post`, null, [0, 0, 0.006 * trembles], { move: [s * 0.034 * push, 0, 0.006 * push] })
    joints.turn(`${side}Lamp`, 'Roof', [0.08 * sin(time * 2.1 + s) + 0.25 * trembles, 0, s * 0.3 * push + 0.05 * sin(time * 1.6 + 2 * s)])
  }
  const t = falls ?? 0
  // It slides over the edge first and is gone when it reaches the ground.
  const drop = max(0, t - 0.18)
  const size = heap * (1 - soft((t - 0.62) / 0.12))
  joints.turn('Snow', 'Roof', [1.6 * drop, 0, 0], { move: [0, -4.9 / SIZE * drop * drop, min(0.2, t * 0.55)], size: Array(3).fill(max(1e-3, size)) })
}

/** The rope around the belly of the bear: [height, half width, half depth, middle ahead] in metres for a figure of size 1, and the pieces of the ring and of each way between two hands. */
const [BELLY, RING, SPAN] = [[0.66, 0.5, 0.47, 0.08], 18, 7]
/** Metres from the last helper to the end of the rope on the snow. */
const REST = 0.5

/** The middle between both mittens of a figure in the world. */
function gripOf(figure) {
  const { skeleton } = figure.character
  const [a, b] = ['L', 'R'].map((side) => palmOf(skeleton, side).applyMatrix4(boneMatrix(figure, skeleton.names.indexOf(`${side}Hand`))))
  return a.add(b).multiplyScalar(0.5).applyMatrix4(placeOf(figure, new THREE.Matrix4()))
}

/** The points of the ring around the bear, and of the rope from his belly through the hands of the helpers to its end. `ground(x, z)` is the snow. */
export function ropePoints(bear, helpers, { heading, ground }, slack = 0) {
  const body = placeOf(bear, new THREE.Matrix4())
  const [high, wide, deep, ahead] = BELLY
  const ring = Array.from({ length: RING + 1 }, (_, k) => { const a = (k / RING) * 2 * PI; return new THREE.Vector3(sin(a) * wide, high, ahead + cos(a) * deep).applyMatrix4(body) })
  const grips = helpers.map(gripOf)
  const last = grips.at(-1)
  const end = last.clone().add(new THREE.Vector3(sin(heading) * REST, 0, cos(heading) * REST))
  end.y = ground(end.x, end.z) + 0.02
  const stops = [ring[0], ...grips, end]
  const line = [stops[0]]
  for (let i = 1; i < stops.length; i++) for (let k = 1; k <= SPAN; k++) {
    const p = stops[i - 1].clone().lerp(stops[i], k / SPAN)
    p.y = max(ground(p.x, p.z) + 0.02, p.y - (0.03 + slack) * 4 * (k / SPAN) * (1 - k / SPAN))
    line.push(p)
  }
  return [ring, line]
}

/** One rope around the bear and through the hands of the helpers, in one draw. Wait for `ready` before the first picture. */
export class PullRope {
  constructor(world, helpers = PULLERS.length) {
    const builder = new MeshBuilder()
    builder.add(new THREE.CylinderGeometry(0.024, 0.024, 1.04, 6).rotateX(PI / 2), new THREE.Matrix4(), rgb('#d8c9a4'))
    this.mesh = new THREE.InstancedMesh(builder.mesh(world.materials.fabric).geometry, world.materials.fabric, RING + SPAN * (helpers + 1))
    this.mesh.frustumCulled = false
    world.scene.add(this.mesh)
    // No other thing has this material in copies, so the GPU needs a program for it. Its shadow would need one more.
    this.ready = sender(world)(this.mesh, [])
  }

  update(bear, helpers, place, slack = 0) {
    const dummy = new THREE.Object3D()
    let i = 0
    for (const points of ropePoints(bear, helpers, place, slack)) for (let k = 1; k < points.length; k++) {
      dummy.position.copy(points[k - 1]).add(points[k]).multiplyScalar(0.5)
      dummy.lookAt(points[k])
      dummy.scale.set(1, 1, points[k].distanceTo(points[k - 1]))
      dummy.updateMatrix()
      this.mesh.setMatrixAt(i++, dummy.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
