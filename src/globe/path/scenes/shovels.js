import * as THREE from 'three'
import { addShovel } from '../../../caretaker/shovel.js'
import { MeshBuilder } from '../../../geo/MeshBuilder.js'
import { HEAPS } from '../../festive/streets.js'
import { heap } from '../../magic/drifts.js'
import { Snowballs } from '../Snowballs.js'
import { act } from '../figures.js'

const [[ax, az], [bx, bz]] = HEAPS
const between = Math.hypot(bx - ax, bz - az)
/** The direction from the first heap to the second one, and the one that the first figure looks in. A shovel throws to the left. */
const [lx, lz] = [(bx - ax) / between, (bz - az) / between]
const [fx, fz] = [-lz, lx]
/** From the feet to the snow that the shovel takes, in metres, see people/moves/shovelling.js. */
const REACHES = 1.45
/** Each of the two stands before the own heap, and they look in opposite directions. */
export const STANDS = [[ax - fx * REACHES, az - fz * REACHES], [bx + fx * REACHES, bz + fz * REACHES]]
/** This many shovels move a heap, and the snow leaves the shovel at this share of a round. */
const [ROUNDS, LEAVES] = [3, 0.55]
/** Seconds until the other one sees what lies there now, and the size of what is left of a heap. */
const [NOTICES, LEAST] = [2.6, 0.12]

/** Two neighbours clear the snow from their sides, and each throws it on the side of the other one. */
export const shovels = {
  at: [(ax + bx) / 2, (az + bz) / 2],
  sight: 80,
  cast: [
    { ids: ['m6'], at: STANDS[0], to: HEAPS[0], digs: true },
    { ids: ['m8'], at: STANDS[1], to: HEAPS[1] },
  ],
  dress(outfit) {
    for (const wearer of outfit.wearers) addShovel(outfit, wearer)
  },
  prepare({ scene, materials, terrain: { ground } }) {
    const heaps = HEAPS.map(([x, z]) => {
      const builder = new MeshBuilder()
      heap(builder, [0, 0], () => 0, 0.98, 1.05)
      const mesh = builder.mesh(materials.snow)
      mesh.position.set(x, ground(x, z), z)
      return mesh
    })
    const balls = new Snowballs(materials.paint, { large: 1.7 })
    scene.add(...heaps, balls.mesh)
    const state = { turn: 0, done: 0, clock: 0, has: [1, 0], shown: [1, 0], isGone: false }
    const rest = () => {
      for (const mesh of heaps) mesh.visible = false
      if (balls.flights.length) balls.rest()
    }
    return { heaps, balls, state, ground, rest }
  },
  play({ figures, isAwake, dt, wake, heaps, balls, state, ground }) {
    if (!isAwake) Object.assign(state, { turn: 0, done: 0, clock: 0, has: [1, 0], shown: [1, 0], isGone: false })
    else {
      state.clock += dt
      const { turn } = state
      const [digger, other] = [figures[turn], figures[1 - turn]]
      act(other, 'shovelRest', dt)
      const isWaiting = state.clock < NOTICES
      const { motion, character: { clips } } = digger
      const before = motion.clip === 'shovel' ? motion.time : 0
      act(digger, isWaiting ? 'shovelRest' : 'shovel', dt)
      if (!isWaiting && motion.clip === 'shovel') {
        const share = motion.time / clips.shovel.duration
        if (!state.isGone && share > LEAVES && share < 0.8) this.throws(state, digger, { balls, ground, wake })
        if (motion.time < before) {
          state.isGone = false
          if (state.done === ROUNDS) Object.assign(state, { turn: 1 - turn, done: 0, clock: 0 })
        }
      }
      for (const at of balls.update(dt)) wake.tell('sound', { name: 'puff', ...at, gain: 0.35 })
      state.shown = state.shown.map((v, i) => v + (state.has[i] - v) * (1 - Math.exp(-dt * 3)))
    }
    heaps.forEach((mesh, i) => {
      const size = LEAST + (1 - LEAST) * state.shown[i]
      mesh.visible = true
      mesh.scale.set(0.55 + 0.45 * size, size, 0.55 + 0.45 * size)
    })
  },
  throws(state, { x, y, z, heading }, { balls, ground, wake }) {
    const { turn } = state
    const a = heading + 0.45
    const [hx, hz] = HEAPS[1 - turn]
    for (let k = 0; k < 4; k++) {
      const aside = (k - 1.5) * 0.13
      balls.throw({ x: x + Math.sin(a) * 1.45 + aside, y: y + 0.5 + 0.06 * (k % 2), z: z + Math.cos(a) * 1.45 - aside }, { x: hx + aside * 1.6, y: ground(hx, hz) + 0.3, z: hz - aside * 1.6 }, ground, () => false)
    }
    wake.tell('sound', { name: 'swish', x, y: y + 1, z, gain: 0.35 })
    state.done++
    state.isGone = true
    state.has[turn] = 1 - state.done / ROUNDS
    state.has[1 - turn] = state.done / ROUNDS
  },
}
