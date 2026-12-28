import * as THREE from 'three'
import { BALL } from '../../festive/streets.js'
import { Snowballs } from '../Snowballs.js'
import { act, face, goTo } from '../figures.js'
import { burst, mound, snowBall } from './snow.js'

const { low: [lx, lz], up: [ux, uz], out: [ox, oz], long } = BALL
/** The place `s` metres up the street and `aside` metres to the houses. */
const at = (s, aside = 0) => [lx + ux * s + ox * aside, lz + uz * s + oz * aside]
const [UP, DOWN] = [Math.atan2(ux, uz), Math.atan2(-ux, -uz)]
/** The radius of the ball at the start and at the end, in metres, and the height of the hands on it. */
const [SMALL, LARGE, HANDS] = [0.26, 0.9, 0.52]
/** The owl is this far from the middle of the ball, in metres, and so it looks out of the snow and goes around with the ball. */
const OUTSIDE = 0.95
/** Metres from the owl to its hands. */
const ARMS = 0.46
/** Metres in a second: to push, to run away, and the most of the ball on its way back. */
const [PUSHES, RUNS, ROLLS] = [1.15, 3.1, 5]
/** Seconds: to pack the first snow, to be proud at the top, to see the ball come, and to be dizzy. */
const [PACKS, RESTS, SEES, DIZZY] = [1.6, 2.4, 0.5, 4.2]
/** The heap that stops the ball, and where the ball breaks, in metres on the way. */
const [HEAP, BREAKS] = [-2.4, -1.5]
export const WATCHER = at(3.4, 2.1)

const sizeAt = (s) => SMALL + (LARGE - SMALL) * Math.min(1, Math.max(0, s / long))
/** The middle of a ball in front of the hands that push it. */
const before = (r) => ARMS + Math.sqrt(Math.max(0.01, r * r - (HANDS - r) ** 2))

const STAGES = {
  packs({ owl, state, dt, clock }) {
    face(owl, UP, dt)
    act(owl, 'packSmall', dt)
    Object.assign(state, { r: SMALL * Math.min(1, 0.3 + clock / PACKS), ball: before(SMALL) })
    return clock > PACKS && 'pushes'
  },
  pushes({ owl, state, dt, stand }) {
    state.s = Math.min(long, state.s + PUSHES * dt)
    state.r = sizeAt(state.s)
    state.ball = state.s + before(state.r)
    stand(state.s, UP, dt)
    act(owl, 'rollLarge', dt, PUSHES * dt)
    return state.s === long && 'rests'
  },
  /** It turns its back to the ball and shows how proud it is. The ball begins to shake. */
  rests({ owl, child, state, dt, clock, tell }) {
    face(owl, Math.atan2(child.x - owl.x, child.z - owl.z), dt)
    act(owl, 'pose-wave', dt)
    state.shake = clock > RESTS * 0.45 ? 0.05 * Math.sin(clock * 26) : 0
    if (clock - dt < RESTS * 0.45 && clock >= RESTS * 0.45) tell('timber', owl, 0.6)
    return clock > RESTS && 'rolls'
  },
  /** The ball rolls back. The owl runs, and the ball is faster and takes it along. */
  rolls({ owl, state, dt, clock, stand, tell }) {
    if (clock === dt) { Object.assign(state, { v: 0, shake: 0, spin: 0 }); tell('hoot', owl, 0.9) }
    state.v = Math.min(ROLLS, state.v + 3.2 * dt)
    state.ball -= state.v * dt
    if (!state.isIn) {
      const runs = clock > SEES ? RUNS * dt : 0
      state.s = Math.max(BREAKS, state.s - runs)
      stand(state.s, DOWN, dt)
      act(owl, runs ? 'walk_fast' : 'idle', dt, runs)
      if (state.ball - state.s < 0.35) { state.isIn = true; tell('hoot', owl, 0.9) }
    }
    if (state.isIn) {
      state.spin += (state.v * dt) / state.r
      act(owl, 'idle', dt)
    }
    return state.ball < BREAKS && 'lands'
  },
  lands({ owl, state, dt, clock, stand, tell, balls, ground }) {
    if (clock === dt) {
      const [x, z] = at(BREAKS)
      Object.assign(state, { r: 0, isIn: false, s: BREAKS })
      burst(balls, { x, y: ground(x, z) + 0.9, z }, ground, 13, 2.6)
      tell('puff', owl, 1)
    }
    stand(state.s, DOWN, dt)
    // It sways, because all of the street still turns around it.
    owl.roll = 0.2 * Math.max(0, 1 - clock / DIZZY) * Math.sin(clock * 4)
    act(owl, 'idle', dt)
    return clock > DIZZY && 'returns'
  },
  returns({ owl, state, dt, walk }) {
    Object.assign(owl, { roll: 0 })
    if (!goTo(owl, at(0), 1.2, dt, walk)) return false
    state.s = 0
    return 'packs'
  },
}

/** An owl rolls a ball of snow up Munga street until it is as large as the owl. Then the ball rolls back and takes the owl along. */
export const snowball = {
  at: at(long / 2, 1),
  sight: 85,
  cast: [
    { ids: ['m2'], at: at(long * 0.6), to: at(long) },
    { ids: ['c4'], child: true, at: WATCHER, to: at(long / 2) },
  ],
  prepare({ scene, materials, terrain: { ground } }) {
    const ball = snowBall().mesh(materials.snow)
    ball.castShadow = true
    const pile = mound(1.5, 0.95).mesh(materials.snow)
    const [px, pz] = at(HEAP)
    pile.position.set(px, ground(px, pz), pz)
    const balls = new Snowballs(materials.paint, { large: 2.6 })
    scene.add(ball, pile, balls.mesh)
    const state = { stage: 'pushes', clock: 0 }
    const start = () => Object.assign(state, { stage: 'pushes', clock: 0, s: long * 0.6, r: sizeAt(long * 0.6), ball: long * 0.6 + before(sizeAt(long * 0.6)), v: 0, spin: 0, shake: 0, isIn: false })
    start()
    const rest = () => {
      ball.visible = pile.visible = false
      if (balls.flights.length) balls.rest()
      start()
    }
    return { ball, pile, balls, state, ground, rest }
  },
  play({ figures: [owl, child], isAwake, dt, walk, wake, ball, pile, balls, state, ground }) {
    pile.visible = true
    if (isAwake) {
      state.clock += dt
      const tell = (name, { x, y, z }, gain) => wake.tell('sound', { name, x, y: y + 1, z, gain })
      const stand = (s, heading, step) => {
        const [x, z] = at(s)
        Object.assign(owl, { x, z, y: walk(x, z, 50), pitch: 0, speed: 0 })
        face(owl, heading, step)
      }
      const next = STAGES[state.stage]({ owl, child, state, dt, walk, ground, balls, stand, tell, clock: state.clock })
      if (next) Object.assign(state, { stage: next, clock: 0 })
      const [bx, bz] = at(state.ball)
      face(child, Math.atan2(bx - child.x, bz - child.z), dt)
      const isFun = state.stage === 'lands' && state.clock > 0.5
      if (isFun && state.clock - dt <= 0.5) tell('giggle', child, 0.9)
      child.lift = isFun && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.16 * Math.abs(Math.sin(state.clock * 5.5)) : 0
      act(child, isFun || state.stage === 'rests' ? 'talk' : 'idle', dt)
      balls.update(dt)
    }
    this.lay(ball, owl, state, ground)
  },
  lay(ball, owl, state, ground) {
    const { r, isIn, spin, shake } = state
    const [x, z] = at(state.ball + shake)
    const y = ground(x, z) + r * 0.94
    ball.visible = r > 0
    ball.position.set(x, y, z)
    ball.scale.setScalar(Math.max(r, 0.01))
    // It turns around the line across the street, by its way through its radius.
    ball.quaternion.setFromAxisAngle(AXIS, state.ball / LARGE)
    if (!isIn) return
    // The place of a figure is at its feet.
    const half = (owl.character.height * owl.scale) / 2 - OUTSIDE
    const [ahead, high] = [Math.sin(spin) * half, Math.cos(spin) * half]
    Object.assign(owl, { x: x + ux * ahead, z: z + uz * ahead, y: y - high, pitch: spin, heading: DOWN })
  },
}
/** A turn around it moves the top of the ball up the street. */
const AXIS = new THREE.Vector3(uz, 0, -ux)
