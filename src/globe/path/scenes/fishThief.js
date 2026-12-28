import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../../geo/MeshBuilder.js'
import { FeltPuppet } from '../../felt/heroes/FeltPuppet.js'
import { sender } from '../../felt/heroes/sender.js'
import { ICE_HOLE } from '../../festive/streets.js'
import { FISH_REST } from '../fishKinds.js'
import { act, face, goTo } from '../figures.js'
import { LOWER } from '../../../iceFishing/Fishers.js'
import { Wearer } from '../../../scenes/wear/Wearer.js'
import { Shine } from '../../places/Shine.js'
import { mound } from './snow.js'

const { at: [bx, bz], ahead: [ax, az], heap: HEAP } = ICE_HOLE
const from = (ahead, left) => [bx + ax * ahead + az * left, bz + az * ahead - ax * left]
/** The top of the ice above the level of the river. */
const ICE = 0.03
/** The hole, the bucket, and where the bear stands to look into the bucket. */
const [HOLE, BUCKET, LOOKS_AT] = [from(1.05, 0), from(-0.15, -1.25), from(0.62, -1.05)]
/** The otter stands behind the heap, and at the bucket. */
const [HIDES, TAKES] = [[HEAP[0] - 0.73, HEAP[1] + 1.13], from(-0.95, -1.35)]
/** The way between the two goes around the heap. */
const ROUND = [HEAP[0] + 1.6, HEAP[1] + 1.02]
const [SNEAKS, FLEES] = [1.5, 3.4]
const AHEAD = Math.atan2(ax, az)
/** Seconds: to fish, until a fish is in the bucket, to take it, to look for it, and to eat. */
const [WAITS, JUMPS, GRABS, LOOKS, EATS] = [3.4, 1.1, 0.5, 3.6, 2.2]
/** The fish is a large toy, because a small one cannot be seen from the bank. */
const FISH = 0.85
const [WOOD, RED, STEEL, DARK, WATER, ROD, LINE] = ['#9a6a3c', '#c8323a', '#aeb8c2', '#2a2b2e', '#0c2a38', '#a8432f', '#dfe6ea'].map(rgb)

function things(level) {
  const builder = new MeshBuilder()
  const put = (geometry, [x, z], y, colour) => builder.add(geometry, new THREE.Matrix4().makeRotationY(AHEAD).setPosition(x, level + ICE + y, z), colour)
  put(new THREE.BoxGeometry(0.62, 0.36, 0.46), from(-0.08, 0), 0.02, WOOD)
  put(new THREE.BoxGeometry(0.66, 0.05, 0.5), from(-0.08, 0), 0.2, RED)
  put(new THREE.CylinderGeometry(0.3, 0.22, 0.44, 18, 1, true), BUCKET, 0.22, STEEL)
  put(new THREE.CylinderGeometry(0.28, 0.2, 0.43, 18, 1, true).scale(-1, 1, 1), BUCKET, 0.225, DARK)
  put(new THREE.CylinderGeometry(0.27, 0.27, 0.01, 18), BUCKET, 0.32, WATER)
  put(new THREE.TorusGeometry(0.3, 0.02, 5, 20).rotateX(Math.PI / 2), BUCKET, 0.44, RED)
  put(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 20), HOLE, 0.012, WATER)
  return builder
}

/** One metre along z, for the rod and the line. */
const stick = (radius, colour) => {
  const builder = new MeshBuilder()
  builder.add(new THREE.CylinderGeometry(radius * 0.5, radius, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.Matrix4(), colour)
  return builder
}

const STAGES = {
  /** The bear looks at the hole, and the otter waits for its fish. */
  fishes({ otter, state, dt, clock, sits }) {
    sits()
    face(otter, Math.atan2(BUCKET[0] - otter.x, BUCKET[1] - otter.z), dt)
    act(otter, 'idle', dt)
    state.pull = clock > WAITS * 0.7 ? 0.06 * Math.sin(clock * 22) : 0
    return clock > WAITS && 'jumps'
  },
  /** The fish flies out of the hole and into the bucket. */
  jumps({ state, dt, clock, otter, sits, tell, level }) {
    if (clock === dt) tell('swish', otter, 0.5)
    sits()
    act(otter, 'idle', dt)
    const t = Math.min(1, clock / JUMPS)
    const [x, z] = [0, 1].map((k) => HOLE[k] + (BUCKET[k] - HOLE[k]) * t)
    state.fish = { x, y: level + 0.35 * t + 1.7 * Math.sin(Math.PI * t), z, heading: AHEAD, pitch: 1.2 * Math.cos(Math.PI * t) - 1.2 * t, size: 1 }
    return t === 1 && 'steals'
  },
  steals({ state, dt, otter, sits, walk, level }) {
    state.fish = { x: BUCKET[0], y: level + 0.62, z: BUCKET[1], heading: AHEAD, pitch: -1.35 + 0.12 * Math.sin(state.clock * 14), size: 1 }
    sits()
    if (!state.isRound) { state.isRound = goTo(otter, ROUND, SNEAKS, dt, walk); return false }
    if (!goTo(otter, TAKES, SNEAKS, dt, walk)) return false
    face(otter, Math.atan2(BUCKET[0] - otter.x, BUCKET[1] - otter.z), dt)
    act(otter, 'scoop', dt)
    state.grabs += dt
    return state.grabs > GRABS && 'flees'
  },
  flees({ state, dt, clock, otter, sits, walk, tell, mouth }) {
    if (clock === dt) tell('giggle', otter, 0.9)
    sits()
    if (state.isRound) state.isRound = !goTo(otter, ROUND, FLEES, dt, walk)
    const isThere = !state.isRound && goTo(otter, HIDES, FLEES, dt, walk)
    state.fish = mouth()
    return isThere && 'looks'
  },
  /** The bear stands up, walks to the bucket, and does not understand where its fish is. */
  looks({ bear, state, dt, clock, otter, walk, tell, mouth, isCalm }) {
    bear.y = walk(bear.x, bear.z, bear.y + 1)
    const isThere = goTo(bear, LOOKS_AT, 1, dt, walk)
    if (isThere) {
      face(bear, Math.atan2(BUCKET[0] - bear.x, BUCKET[1] - bear.z) + (clock > 2.4 ? 0.9 * Math.sin(clock * 3) : 0), dt)
      act(bear, clock > 1.4 ? 'talk' : 'idle', dt)
      bear.pitch = clock < 2.2 ? 0.22 : 0
    }
    face(otter, Math.atan2(bear.x - otter.x, bear.z - otter.z), dt)
    act(otter, 'idle', dt)
    otter.lift = isCalm ? 0 : 0.12 * Math.abs(Math.sin(clock * 6))
    state.fish = { ...mouth(), size: Math.max(0, 1 - Math.max(0, clock - LOOKS + EATS) / EATS) }
    if (clock - dt < 1.5 && clock >= 1.5) tell('yawn', bear, 0.6)
    if (clock < LOOKS) return false
    Object.assign(bear, { pitch: 0 })
    otter.lift = 0
    state.fish = null
    return 'sits'
  },
  sits({ bear, otter, dt, walk }) {
    act(otter, 'idle', dt)
    return goTo(bear, from(0.55, 0), 1, dt, walk) && 'fishes'
  },
}

/** A bear fishes on the ice. Each fish lands in the bucket behind its back, and an otter child runs out from behind a heap of snow and steals it. */
export const fishThief = {
  at: [bx, bz],
  sight: 120,
  cast: [
    { ids: ['m3'], at: [bx, bz], to: HOLE },
    { ids: ['c2'], child: true, at: HIDES, to: BUCKET },
  ],
  prepare(world) {
    const { scene, materials, field, terrain: { level } } = world
    const puppet = new FeltPuppet(field, FISH_REST, { fish: Object.keys(FISH_REST) }, { ball: [0, 1.2], spots: 0, prepare: sender(world) })
    const still = things(level).mesh(materials.paint)
    const pile = mound(1.25, 1.15).mesh(materials.snow)
    pile.position.set(HEAP[0], level + ICE - 0.02, HEAP[1])
    const [rod, line] = [stick(0.03, ROD), stick(0.008, LINE)].map((builder) => builder.mesh(materials.paint))
    const lamp = new Shine([1, 0.62, 0.28], 1.5)
    lamp.put({ x: BUCKET[0], y: level + 0.55, z: BUCKET[1] }, level + ICE, 0)
    scene.add(lamp.mesh, puppet.group, still, pile, rod, line)
    const all = [lamp.mesh, puppet.group, still, pile, rod, line]
    const state = {}
    const start = () => Object.assign(state, { stage: 'fishes', clock: 0, grabs: 0, isRound: false, fish: null, pull: 0 })
    start()
    return { ready: puppet.ready, lamp, puppet, rod, line, all, state, level, start, rest: () => { for (const o of all) o.visible = false; start() } }
  },
  play({ figures: [bear, otter], isAwake, dt, walk, wake, lamp, puppet, rod, line, all, state, level, start }) {
    for (const o of all) o.visible = true
    lamp.uniforms.strength.value = isAwake ? 0.34 : 0
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const sits = () => {
      Object.assign(bear, { x: bx, z: bz, y: level + ICE - LOWER + 0.1, pitch: 0, speed: 0 })
      face(bear, AHEAD, isAwake ? dt : 1)
      act(bear, 'fish', isAwake ? dt : 1e-4)
    }
    otter.wearer ??= new Wearer(otter)
    const mouth = () => {
      otter.wearer.follow()
      const { x, y, z } = otter.wearer.joint('Head').applyMatrix4(otter.wearer.place)
      const { heading } = otter
      return { x: x + Math.sin(heading) * 0.36, y: y + 0.02, z: z + Math.cos(heading) * 0.36, heading: heading + Math.PI / 2, pitch: 0, size: 1 }
    }
    if (!isAwake) { start(); sits() }
    else {
      state.clock += dt
      const tell = (name, { x, y, z }, gain) => wake.tell('sound', { name, x, y: y + 1, z, gain })
      const next = STAGES[state.stage]({ bear, otter, state, dt, clock: state.clock, walk, sits, tell, mouth, level, isCalm })
      if (next) Object.assign(state, { stage: next, clock: 0, ...(next === 'steals' && { isRound: false, grabs: 0 }), ...(next === 'flees' && { isRound: true }) })
    }
    this.lays(bear, { puppet, rod, line, state, level })
  },
  lays(bear, { puppet, rod, line, state, level }) {
    const { fish, stage, pull } = state
    puppet.group.visible = Boolean(fish) && fish.size > 0
    if (puppet.group.visible) {
      puppet.show(0)
      const { x, y, z, heading, pitch, size } = fish
      puppet.group.position.set(x, y, z)
      for (const name of Object.keys(FISH_REST)) puppet.set(name, name === 'Perch' ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, heading, 0, 'YXZ')).scale(new THREE.Vector3().setScalar(FISH * size)) : new THREE.Matrix4().makeScale(0, 0, 0))
    }
    const isFishing = stage !== 'looks' && stage !== 'sits'
    rod.visible = line.visible = isFishing
    if (!isFishing) return
    bear.wearer ??= new Wearer(bear)
    bear.wearer.follow()
    const hand = bear.wearer.grip('R')
    const tip = new THREE.Vector3(HOLE[0], hand.y + 0.55 + pull, HOLE[1])
    for (const [mesh, a, b] of [[rod, hand, tip], [line, tip, new THREE.Vector3(HOLE[0], level + ICE, HOLE[1])]]) {
      mesh.position.copy(a)
      mesh.lookAt(b)
      mesh.scale.set(1, 1, a.distanceTo(b))
    }
  },
}
