import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../../geo/MeshBuilder.js'
import { smallSpruce } from '../../../geo/spruce.js'
import { rng } from '../../../random.js'
import { Wearer } from '../../../scenes/wear/Wearer.js'
import { TREE_GATE } from '../../festive/streets.js'
import { Snowballs } from '../Snowballs.js'
import { act, face } from '../figures.js'

const { middle: [mx, mz], ahead: [dx, dz], posts } = TREE_GATE
const AHEAD = Math.atan2(dx, dz)
/** The length of the tree, and its width as a share of a tree that stands. Its larger half is at the first carrier. */
export const LENGTH = 4.3
const SLIM = 0.42
/** Each of the two is this far from their middle, and the tree is this far before them, in metres. */
export const [HALF, HOLDS] = [0.95, 0.62]
/** Metres from the gate: where they turn the tree, where it hits the posts, and how far they go back after that. */
export const [TURNS, HITS, YIELDS] = [4.2, HOLDS + 0.5, 2.6]
/** Metres in a second, and seconds of a turn and of the advice of the helper. */
const [PACE, TURN, TELLS] = [0.95, 2.6, 3.4]
/** The helper stands beside the gate, [x, z]. */
export const HELPER = [posts[1][0] + TREE_GATE.aside[0] * 0.95, posts[1][1] + TREE_GATE.aside[1] * 0.95]

/** The two with their tree, as numbers: `s` is their middle in metres after the gate in the direction in which they started, `turn` is how far they have turned, and `bump` is the time since the tree hit the posts. */
export class Carriers {
  constructor() {
    this.reset()
  }

  reset() {
    Object.assign(this, { stage: 'first', s: -HITS, way: 1, turn: 0, quarters: 0, clock: 0, bump: 9, moved: 0 })
  }

  #go(to, dt) {
    const left = to - this.s
    this.s += Math.sign(left) * Math.min(Math.abs(left), PACE * dt)
    return Math.abs(left) < 1e-3
  }

  #next(stage) {
    Object.assign(this, { stage, clock: 0 })
  }

  update(dt) {
    this.clock += dt
    this.bump += dt
    const { way, clock } = this
    const before = this.s
    if (this.stage === 'first') this.#hit(dt, 'back')
    else if (this.stage === 'back') { if (clock > 0.7 && this.#go(-way * YIELDS, dt)) this.#next('again') } else if (this.stage === 'again') this.#hit(dt, 'far')
    else if (this.stage === 'far') { if (clock > 0.7 && this.#go(-way * TURNS, dt)) this.#next('listens') } else if (this.stage === 'listens') { if (clock > TELLS) this.#next('turns') } else if (this.stage === 'turns') this.#rotate(dt, 'through')
    else if (this.stage === 'through') { if (this.#go(way * TURNS, dt)) this.#next('around') } else this.#rotate(dt, 'first')
    this.moved = Math.abs(this.s - before)
  }

  #hit(dt, next) {
    if (!this.#go(-this.way * HITS, dt)) return
    this.bump = 0
    this.#next(next)
  }

  /** A quarter of a circle. After two of them they look at the gate from the other side. */
  #rotate(dt, next) {
    const goal = (this.quarters + 1) * (Math.PI / 2)
    this.turn = Math.min(goal, this.turn + (Math.PI / 2 / TURN) * dt)
    if (this.turn < goal) return
    this.quarters++
    if (next === 'first') this.way *= -1
    this.#next(next)
  }

  /** A point of the group on the map: `side` to the left of their middle and `front` before it. */
  at(side, front = 0) {
    const a = AHEAD + this.turn
    const [x, z] = [mx + dx * this.s, mz + dz * this.s]
    return [x + Math.cos(a) * side + Math.sin(a) * front, z - Math.sin(a) * side + Math.cos(a) * front]
  }

  get heading() {
    return AHEAD + this.turn
  }
}

function tree() {
  const builder = new MeshBuilder()
  smallSpruce({ fabric: builder }, 0, 0, 0, LENGTH, rng(4711))
  builder.add(new THREE.CylinderGeometry(0.09, 0.12, 0.6, 9), new THREE.Matrix4().makeTranslation(0, 0.1, 0), rgb('#5a4030'))
  builder.add(new THREE.CylinderGeometry(0.121, 0.121, 0.01, 9), new THREE.Matrix4().makeTranslation(0, -0.205, 0), rgb('#c99a62'))
  return builder
}

const [hand, start, end, up] = Array.from({ length: 4 }, () => new THREE.Vector3())
const handsOf = (wearer, target) => {
  wearer.follow()
  return target.copy(wearer.grip('L')).add(hand.copy(wearer.grip('R'))).multiplyScalar(0.5)
}

/** A bear and a hedgehog carry a tree that is wider than the gate. They hit the posts twice, a helper tells them to turn it, and on the other side they forget it again. */
export const longTree = {
  at: [mx, mz],
  sight: 80,
  cast: [
    { ids: ['m12'], at: new Carriers().at(HALF), to: [mx + dx * 9, mz + dz * 9] },
    { ids: ['m6'], at: new Carriers().at(-HALF), to: [mx + dx * 9, mz + dz * 9] },
    { ids: ['c8'], child: true, at: HELPER, to: [mx - dx * 4, mz - dz * 4] },
  ],
  prepare({ scene, materials }) {
    const [mesh, balls] = [tree().mesh(materials.fabric), new Snowballs(materials.paint, { large: 0.6 })]
    mesh.matrixAutoUpdate = false
    mesh.castShadow = true
    scene.add(mesh, balls.mesh)
    const carriers = new Carriers()
    return { mesh, balls, carriers, rest: () => { mesh.visible = false; carriers.reset(); if (balls.flights.length) balls.rest() } }
  },
  play({ figures: [bear, hedgehog, helper], isAwake, dt, walk, wake, mesh, balls, carriers }) {
    if (isAwake) carriers.update(dt)
    const { stage, bump, clock, moved } = carriers
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    // The step goes on until its end less a little, and so the feet go backwards.
    const isBackwards = moved && (stage === 'back' || stage === 'far')
    for (const [p, side] of [[bear, HALF], [hedgehog, -HALF]]) {
      const [x, z] = carriers.at(side)
      const step = Math.min(0.2, Math.hypot(x - p.x, z - p.z))
      const { speed, duration } = p.character.clips.carryBall
      Object.assign(p, { x, z, y: walk(x, z, p.y + 0.5), heading: carriers.heading, speed: 0 })
      act(p, isAwake && (moved || stage === 'turns' || stage === 'around') ? 'carryBall' : 'hold', isAwake ? dt : 1e-4, isBackwards ? speed * duration * p.scale - step : step)
      p.wearer ??= new Wearer(p)
    }
    if (isAwake && bump < dt / 2) this.hits(carriers, { balls, wake, walk })
    if (isAwake) {
      const tells = stage === 'listens' || (stage === 'back' && clock < 1.5)
      const [x, z] = carriers.at(0)
      face(helper, Math.atan2(x - helper.x, z - helper.z), dt)
      helper.lift = tells && !isCalm ? 0.16 * Math.abs(Math.sin(clock * 5.5)) : 0
      act(helper, tells || stage === 'turns' ? 'talk' : 'idle', dt)
      balls.update(dt)
    }
    this.lay(mesh, bear, hedgehog, isCalm ? 9 : bump)
  },
  /** The tree lies on the arms of both. It shakes after a hit. */
  lay(mesh, bear, hedgehog, bump) {
    handsOf(bear.wearer, start)
    handsOf(hedgehog.wearer, end)
    const shake = Math.exp(-bump * 4) * Math.sin(bump * 38)
    up.copy(end).sub(start).normalize()
    const middle = start.add(end).multiplyScalar(0.5)
    middle.y += 0.16 + 0.05 * Math.abs(shake)
    middle.addScaledVector(up, -LENGTH * 0.44)
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.03 * shake, 0.1 * shake, 0.03 * shake)))
    mesh.matrix.compose(middle, turn, new THREE.Vector3(SLIM, 1, SLIM))
    mesh.visible = true
  },
  hits(carriers, { balls, wake, walk }) {
    for (const [k, [x, z]] of posts.entries()) {
      const y = walk(x, z, 50)
      wake.tell('sound', { name: 'timber', x, y: y + 1, z, gain: 0.6, rate: 1.3 + 0.2 * k })
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + k
        balls.throw({ x, y: y + 1.35, z }, { x: x + Math.cos(a) * 0.7, y: y + 0.1, z: z + Math.sin(a) * 0.7 }, (u, v) => walk(u, v, y + 0.5), () => false)
      }
    }
  },
}
